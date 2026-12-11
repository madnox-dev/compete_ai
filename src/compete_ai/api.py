import asyncio
from collections import defaultdict, deque
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from datetime import datetime, timezone
import ipaddress
import json
import logging
import os
import re
import secrets
import threading
import time
from typing import Literal
from urllib.parse import urlparse
import uuid

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, Query as FastAPIQuery, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, ConfigDict, Field, field_validator
import requests

from compete_ai.db import Database, resolve_db_path
from compete_ai.llm import GeminiDailyLimitError
from compete_ai.oxylabs_client import (
    ALLOWED_DOMAINS,
    ASIN_PATTERN,
    GEO_PATTERN,
    validate_asin,
    validate_domain,
)
from compete_ai.services import (
    RefreshCooldownError,
    compute_market_metrics,
    run_full_analysis,
)

load_dotenv()

DomainLiteral = Literal[
    "com",
    "in",
    "ae",
    "co.uk",
    "ca",
    "de",
    "fr",
    "it",
    "es",
    "com.au",
    "co.jp",
]

AMAZON_URL_HOST_RE = re.compile(
    r"^(?:www\.|smile\.)?amazon\.(?:com|in|ae|co\.uk|ca|de|fr|it|es|com\.au|co\.jp)$",
    re.IGNORECASE,
)
AMAZON_ASIN_IN_PATH_RE = re.compile(r"/(?:dp|gp/product|gp/aw/d)/([A-Z0-9]{10})(?:[/?#]|$)", re.IGNORECASE)
JOB_ID_RE = re.compile(r"^[a-f0-9]{32}$")

JOB_TTL_SECONDS = 900
MAX_JOBS_IN_MEMORY = 100
MAX_CONCURRENT_JOBS = 3
MAX_BODY_BYTES = 4096
RATE_LIMIT_PER_MIN = int(os.getenv("RATE_LIMIT_PER_MIN", "5"))
RATE_LIMIT_PER_HOUR = int(os.getenv("RATE_LIMIT_PER_HOUR", "30"))
DAILY_ANALYSIS_LIMIT = int(os.getenv("DAILY_ANALYSIS_LIMIT", "100"))


def _is_ip_or_local_host(host: str) -> bool:
    h = (host or "").strip().lower().rstrip(".")
    if not h or h == "localhost" or h.endswith(".localhost") or h.endswith(".local"):
        return True
    try:
        ipaddress.ip_address(h.strip("[]"))
        return True
    except ValueError:
        return False


def extract_asin_input(raw_value: str) -> tuple[str, str | None]:
    """Accept a 10-char ASIN or an official https:// Amazon product URL; reject all other URLs."""
    text = (raw_value or "").strip()
    if not text or len(text) > 500:
        raise ValueError("Invalid ASIN or Amazon URL.")

    if ":" in text or "/" in text or "." in text:
        if not text.lower().startswith("https://"):
            raise ValueError("Only https Amazon product URLs or 10-character ASINs are allowed.")
        parsed = urlparse(text)
        if parsed.scheme.lower() != "https":
            raise ValueError("Only https Amazon product URLs are allowed.")
        if parsed.username is not None or parsed.password is not None or "@" in (parsed.netloc or ""):
            raise ValueError("Invalid URL format.")
        try:
            if parsed.port is not None:
                raise ValueError("Non-standard ports are not allowed.")
        except ValueError as exc:
            raise ValueError("Invalid URL port.") from exc

        host = (parsed.hostname or "").lower().rstrip(".")
        if _is_ip_or_local_host(host) or not AMAZON_URL_HOST_RE.match(host):
            raise ValueError("Only official Amazon product URLs are allowed.")

        match = AMAZON_ASIN_IN_PATH_RE.search(parsed.path)
        if not match:
            raise ValueError("Could not find a valid ASIN in that Amazon URL.")
        extracted_domain = host.split("amazon.", 1)[1]
        return match.group(1).upper(), extracted_domain

    return validate_asin(text), None


class AnalyzeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    asin: str = Field(min_length=10, max_length=500)
    domain: DomainLiteral = "com"
    geo_location: str = Field(default="", max_length=12)
    max_competitors: int = Field(default=5, ge=1, le=8)
    force_refresh: bool = False

    @field_validator("asin")
    @classmethod
    def _validate_asin_field(cls, value: str) -> str:
        asin, _ = extract_asin_input(value)
        return asin

    @field_validator("geo_location")
    @classmethod
    def _validate_geo_field(cls, value: str) -> str:
        cleaned = (value or "").strip()
        if cleaned and not GEO_PATTERN.match(cleaned):
            raise ValueError("Invalid Zip/Postal Code format.")
        return cleaned


@dataclass
class JobState:
    job_id: str
    key: tuple[str, str, str]
    status: str = "queued"
    step: str = "queued"
    message: str = "Queued for scraping..."
    progress: float = 0.0
    result: dict | None = None
    error: str | None = None
    created_at: float = field(default_factory=time.time)
    updated_at: float = field(default_factory=time.time)
    events: list[dict] = field(default_factory=list)


class JobManager:
    def __init__(self):
        self._lock = threading.RLock()
        self._jobs: dict[str, JobState] = {}
        self._inflight_by_key: dict[tuple[str, str, str], str] = {}
        self._executor = ThreadPoolExecutor(max_workers=MAX_CONCURRENT_JOBS)

    def _prune_locked(self) -> None:
        now = time.time()
        expired = [
            jid
            for jid, j in self._jobs.items()
            if j.status in ("completed", "failed") and (now - j.updated_at) > JOB_TTL_SECONDS
        ]
        for jid in expired:
            self._jobs.pop(jid, None)

        if len(self._jobs) > MAX_JOBS_IN_MEMORY:
            finished = sorted(
                (j for j in self._jobs.values() if j.status in ("completed", "failed")),
                key=lambda item: item.updated_at,
            )
            for j in finished[: len(self._jobs) - MAX_JOBS_IN_MEMORY]:
                self._jobs.pop(j.job_id, None)

    def active_count(self) -> int:
        with self._lock:
            return sum(1 for j in self._jobs.values() if j.status in ("queued", "running"))

    def get_job(self, job_id: str) -> JobState | None:
        with self._lock:
            self._prune_locked()
            return self._jobs.get(job_id)

    def submit_or_reuse(
        self,
        req: AnalyzeRequest,
        db_path: str,
    ) -> tuple[JobState, bool]:
        key = (req.asin, req.domain, req.geo_location)
        with self._lock:
            self._prune_locked()
            existing_id = self._inflight_by_key.get(key)
            if existing_id and existing_id in self._jobs:
                existing = self._jobs[existing_id]
                if existing.status in ("queued", "running"):
                    return existing, True

            if self.active_count() >= MAX_CONCURRENT_JOBS:
                raise HTTPException(
                    status_code=429,
                    detail="Too many concurrent scraping jobs running. Please try again in a moment.",
                )

            job_id = uuid.uuid4().hex
            job = JobState(job_id=job_id, key=key)
            job.events.append({"step": "queued", "message": job.message, "progress": 0.0})
            self._jobs[job_id] = job
            self._inflight_by_key[key] = job_id

        self._executor.submit(self._run_job, job_id, req, db_path)
        return job, False

    def _run_job(self, job_id: str, req: AnalyzeRequest, db_path: str) -> None:
        def on_progress(step: str, message: str, progress: float) -> None:
            with self._lock:
                job = self._jobs.get(job_id)
                if not job:
                    return
                job.status = "running"
                job.step = step
                job.message = message
                job.progress = progress
                job.updated_at = time.time()
                job.events.append({"step": step, "message": message, "progress": progress})

        try:
            on_progress("scraping_product", f"Starting analysis for {req.asin}...", 0.05)
            db = Database(db_path=db_path)
            result = run_full_analysis(
                asin=req.asin,
                domain=req.domain,
                geo_location=req.geo_location,
                max_competitors=req.max_competitors,
                force_refresh=req.force_refresh,
                db=db,
                on_progress=on_progress,
            )
            with self._lock:
                job = self._jobs.get(job_id)
                if job:
                    job.status = "completed"
                    job.step = "completed"
                    job.progress = 1.0
                    job.message = "Analysis complete."
                    job.result = result
                    job.updated_at = time.time()
                    job.events.append({"step": "completed", "message": "Analysis complete.", "progress": 1.0})
        except RefreshCooldownError as exc:
            self._fail_job(job_id, str(exc))
        except ValueError as exc:
            self._fail_job(job_id, str(exc))
        except Exception as exc:
            _, safe_msg = _map_upstream_error(exc)
            self._fail_job(job_id, safe_msg)
        finally:
            with self._lock:
                job = self._jobs.get(job_id)
                if job and self._inflight_by_key.get(job.key) == job_id:
                    self._inflight_by_key.pop(job.key, None)

    def _fail_job(self, job_id: str, message: str) -> None:
        with self._lock:
            job = self._jobs.get(job_id)
            if not job:
                return
            job.status = "failed"
            job.step = "failed"
            job.error = message
            job.message = message
            job.updated_at = time.time()
            job.events.append({"step": "failed", "message": message, "progress": job.progress})


class SlidingWindowRateLimiter:
    def __init__(self, per_minute: int = 5, per_hour: int = 30):
        self.per_minute = per_minute
        self.per_hour = per_hour
        self._lock = threading.Lock()
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str) -> None:
        now = time.time()
        with self._lock:
            q = self._hits[key]
            while q and (now - q[0]) > 3600:
                q.popleft()
            minute_hits = sum(1 for t in q if (now - t) <= 60)
            if minute_hits >= self.per_minute:
                oldest_min = next((t for t in q if (now - t) <= 60), now)
                retry_after = max(1, int(60 - (now - oldest_min)))
                raise HTTPException(
                    status_code=429,
                    detail="Rate limit exceeded for live scrapes. Please wait before starting another analysis.",
                    headers={"Retry-After": str(retry_after)},
                )
            if len(q) >= self.per_hour:
                retry_after = max(1, int(3600 - (now - q[0])))
                raise HTTPException(
                    status_code=429,
                    detail="Hourly rate limit exceeded for live scrapes. Please wait before starting another analysis.",
                    headers={"Retry-After": str(retry_after)},
                )
            q.append(now)


class UpstashRateLimiter:
    def __init__(self, rest_url: str, rest_token: str, per_minute: int = 5, per_hour: int = 30):
        self.rest_url = rest_url.rstrip("/")
        self.rest_token = rest_token
        self.per_minute = per_minute
        self.per_hour = per_hour

    def _incr_key(self, key: str, ttl: int) -> int:
        resp = requests.post(
            f"{self.rest_url}/pipeline",
            headers={"Authorization": f"Bearer {self.rest_token}"},
            json=[["INCR", key], ["TTL", key]],
            timeout=5,
        )
        resp.raise_for_status()
        data = resp.json()
        count = int(data[0]["result"])
        current_ttl = int(data[1]["result"])
        if count == 1 or current_ttl < 0:
            requests.post(
                f"{self.rest_url}/pipeline",
                headers={"Authorization": f"Bearer {self.rest_token}"},
                json=[["EXPIRE", key, ttl]],
                timeout=5,
            )
        return count

    def check(self, key: str) -> None:
        try:
            min_count = self._incr_key(f"rl:min:{key}", 60)
            if min_count > self.per_minute:
                raise HTTPException(
                    status_code=429,
                    detail="Rate limit exceeded for live scrapes.",
                    headers={"Retry-After": "60"},
                )
            hr_count = self._incr_key(f"rl:hr:{key}", 3600)
            if hr_count > self.per_hour:
                raise HTTPException(
                    status_code=429,
                    detail="Hourly rate limit exceeded for live scrapes.",
                    headers={"Retry-After": "3600"},
                )
        except HTTPException:
            raise
        except Exception as exc:
            raise HTTPException(status_code=503, detail="Rate limiter unavailable.") from exc


class DailyAnalysisCap:
    def __init__(self, limit: int = 100, rest_url: str = "", rest_token: str = ""):
        self.limit = limit
        self.rest_url = rest_url.rstrip("/")
        self.rest_token = rest_token
        self._lock = threading.Lock()
        self._counts: dict[str, int] = {}

    def check_and_increment(self) -> None:
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        if self.rest_url and self.rest_token:
            try:
                resp = requests.post(
                    f"{self.rest_url}/pipeline",
                    headers={"Authorization": f"Bearer {self.rest_token}"},
                    json=[["INCR", f"daily:analysis:{today}"], ["TTL", f"daily:analysis:{today}"]],
                    timeout=5,
                )
                resp.raise_for_status()
                data = resp.json()
                count = int(data[0]["result"])
                if count == 1 or int(data[1]["result"]) < 0:
                    requests.post(
                        f"{self.rest_url}/pipeline",
                        headers={"Authorization": f"Bearer {self.rest_token}"},
                        json=[["EXPIRE", f"daily:analysis:{today}", 86400]],
                        timeout=5,
                    )
                if count > self.limit:
                    raise HTTPException(status_code=503, detail="Daily analysis capacity reached.")
                return
            except HTTPException:
                raise
            except Exception as exc:
                raise HTTPException(status_code=503, detail="Daily quota service unavailable.") from exc

        with self._lock:
            count = self._counts.get(today, 0)
            if count >= self.limit:
                raise HTTPException(status_code=503, detail="Daily analysis capacity reached.")
            self._counts[today] = count + 1


def _get_client_ip(request: Request) -> str:
    xff = request.headers.get("x-forwarded-for", "")
    if xff:
        first_hop = xff.split(",")[0].strip()
        try:
            return str(ipaddress.ip_address(first_hop.strip("[]")))
        except ValueError:
            pass
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def _is_production() -> bool:
    return os.getenv("ENV", "").strip().lower() == "production"


def _get_allowed_origins() -> list[str]:
    raw = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173,http://127.0.0.1:5173")
    origins = [o.strip() for o in raw.split(",") if o.strip() and o.strip() != "*"]
    return origins or ["http://localhost:5173"]


def _verify_app_token(x_api_key: str | None = Header(default=None)) -> None:
    expected = os.getenv("APP_ACCESS_TOKEN", "").strip()
    if _is_production() and not expected:
        raise HTTPException(status_code=503, detail="Service access control is not configured.")
    if not expected:
        return
    if not x_api_key or not secrets.compare_digest(x_api_key, expected):
        raise HTTPException(status_code=401, detail="Invalid or missing access token.")


def _is_vercel() -> bool:
    return bool(os.getenv("VERCEL"))


def _map_upstream_error(exc: Exception) -> tuple[int, str]:
    if isinstance(exc, GeminiDailyLimitError):
        return 503, "Daily AI analysis limit reached. Please try again tomorrow."
    msg = str(exc)
    if "401" in msg or "Unauthorized" in msg or "API_KEY_INVALID" in msg:
        return 401, "API authentication failed (401). Check OXYLABS_API_KEY and GEMINI_API_KEY in .env."
    if "402" in msg or "Quota" in msg or "RESOURCE_EXHAUSTED" in msg or "429" in msg:
        return 429, "Upstream API quota or rate limit exceeded. Please wait or check your Oxylabs/Gemini balance."
    if "NOT_FOUND" in msg or "404" in msg:
        return 404, "Requested resource or Gemini model was not found (404). Check GEMINI_MODEL or ASIN/domain."
    if "503" in msg or "ServiceUnavailable" in msg or "UNAVAILABLE" in msg:
        return 503, "Upstream AI service is temporarily unavailable (503). Please try again shortly."
    if isinstance(exc, TimeoutError) or "timed out" in msg.lower():
        return 504, "Upstream scraping or AI request timed out. Please try again."
    return 502, "Failed to complete scraping or AI analysis. Please try again."


logger = logging.getLogger(__name__)


class _SecretRedactingFilter(logging.Filter):
    _BEARER_RE = re.compile(r"(Bearer\s+)[A-Za-z0-9._\-]+", re.IGNORECASE)

    def filter(self, record: logging.LogRecord) -> bool:
        msg = record.getMessage()
        msg = self._BEARER_RE.sub(r"\1[REDACTED]", msg)
        for env_key in (
            "OXYLABS_API_KEY",
            "GEMINI_API_KEY",
            "APP_ACCESS_TOKEN",
            "UPSTASH_REDIS_REST_TOKEN",
        ):
            val = os.getenv(env_key, "")
            if val and len(val) >= 6 and val in msg:
                msg = msg.replace(val, "[REDACTED]")
        record.msg = msg
        record.args = ()
        return True


if not any(isinstance(f, _SecretRedactingFilter) for f in logger.filters):
    logger.addFilter(_SecretRedactingFilter())


def create_app(db_path: str | None = None) -> FastAPI:
    resolved_db_path = resolve_db_path(db_path)
    is_prod = _is_production()
    app = FastAPI(
        title="Compete AI API",
        version="0.1.0",
        docs_url=None if is_prod else "/docs",
        redoc_url=None if is_prod else "/redoc",
        openapi_url=None if is_prod else "/openapi.json",
    )
    upstash_url = os.getenv("UPSTASH_REDIS_REST_URL", "").strip().strip('"').strip("'")
    upstash_token = os.getenv("UPSTASH_REDIS_REST_TOKEN", "").strip().strip('"').strip("'")
    if upstash_token.lower().startswith("bearer "):
        upstash_token = upstash_token[7:].strip()
    per_min = int(os.getenv("RATE_LIMIT_PER_MIN", str(RATE_LIMIT_PER_MIN)))
    per_hr = int(os.getenv("RATE_LIMIT_PER_HOUR", str(RATE_LIMIT_PER_HOUR)))
    daily_limit = int(os.getenv("DAILY_ANALYSIS_LIMIT", str(DAILY_ANALYSIS_LIMIT)))

    app.state.db_path = resolved_db_path
    app.state.jobs = JobManager()
    app.state.uses_redis = bool(upstash_url and upstash_token)
    app.state.rate_limiter = (
        UpstashRateLimiter(upstash_url, upstash_token, per_minute=per_min, per_hour=per_hr)
        if app.state.uses_redis
        else SlidingWindowRateLimiter(per_minute=per_min, per_hour=per_hr)
    )
    app.state.daily_cap = DailyAnalysisCap(
        limit=daily_limit,
        rest_url=upstash_url if app.state.uses_redis else "",
        rest_token=upstash_token if app.state.uses_redis else "",
    )

    @app.middleware("http")
    async def enforce_body_size_limit(request: Request, call_next):
        if request.method in ("POST", "PUT", "PATCH"):
            content_length = request.headers.get("content-length")
            if content_length:
                try:
                    if int(content_length) > MAX_BODY_BYTES:
                        return JSONResponse(status_code=413, content={"detail": "Request body too large."})
                except ValueError:
                    return JSONResponse(status_code=400, content={"detail": "Invalid Content-Length header."})
            body = await request.body()
            if len(body) > MAX_BODY_BYTES:
                return JSONResponse(status_code=413, content={"detail": "Request body too large."})
        return await call_next(request)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=_get_allowed_origins(),
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "X-API-Key"],
    )

    @app.middleware("http")
    async def add_security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        if request.url.path.startswith("/api"):
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(_request: Request, _exc: RequestValidationError):
        return JSONResponse(status_code=422, content={"detail": "Invalid request parameters."})

    @app.exception_handler(Exception)
    async def global_exception_handler(_request: Request, exc: Exception):
        request_id = uuid.uuid4().hex[:12]
        logger.error("Unhandled request error request_id=%s type=%s", request_id, type(exc).__name__)
        return JSONResponse(
            status_code=500,
            content={"detail": f"Internal server error (ref: {request_id})."},
        )

    @app.get("/api/health")
    def health():
        return {
            "status": "ok",
            "oxylabs_configured": bool(os.getenv("OXYLABS_API_KEY")),
            "gemini_configured": bool(os.getenv("GEMINI_API_KEY")),
            "allowed_domains": list(ALLOWED_DOMAINS),
        }

    @app.post("/api/analyze", dependencies=[Depends(_verify_app_token)])
    def start_analysis(payload: AnalyzeRequest, request: Request):
        db = Database(db_path=app.state.db_path)

        if not payload.force_refresh:
            cached_product = db.get_product(payload.asin, payload.domain)
            cached_analysis = db.get_analysis(payload.asin, payload.domain)
            if (
                cached_product
                and db.is_fresh(cached_product)
                and cached_analysis
                and db.is_fresh(cached_analysis)
            ):
                competitors = db.get_competitors(payload.asin, payload.domain)
                return {
                    "status": "cached",
                    "result": {
                        "product": cached_product,
                        "competitors": competitors,
                        "metrics": compute_market_metrics(cached_product, competitors),
                        "analysis": cached_analysis.get("analysis"),
                        "cached": True,
                    },
                }
        else:
            cached_product = db.get_product(payload.asin, payload.domain)
            if cached_product and db.is_fresh(cached_product, ttl_seconds=60):
                raise HTTPException(
                    status_code=429,
                    detail="Please wait 60s before forcing a live refresh for this ASIN.",
                )

        if _is_production() and not app.state.uses_redis:
            raise HTTPException(
                status_code=503,
                detail="Distributed rate limiter is required in production.",
            )

        client_ip = _get_client_ip(request)
        app.state.rate_limiter.check(client_ip)
        app.state.daily_cap.check_and_increment()

        if _is_vercel():
            try:
                result = run_full_analysis(
                    asin=payload.asin,
                    domain=payload.domain,
                    geo_location=payload.geo_location,
                    max_competitors=payload.max_competitors,
                    force_refresh=payload.force_refresh,
                    db=db,
                )
                return {"status": "cached", "result": result}
            except RefreshCooldownError as exc:
                raise HTTPException(status_code=429, detail=str(exc)) from exc
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc)) from exc
            except Exception as exc:
                status_code, safe_msg = _map_upstream_error(exc)
                logger.error("Analysis failed (%s): %s", status_code, type(exc).__name__)
                raise HTTPException(status_code=status_code, detail=safe_msg) from exc

        job, deduplicated = app.state.jobs.submit_or_reuse(payload, app.state.db_path)
        return {
            "status": job.status,
            "job_id": job.job_id,
            "deduplicated": deduplicated,
        }

    @app.get("/api/jobs/{job_id}", dependencies=[Depends(_verify_app_token)])
    def get_job_status(job_id: str):
        if not JOB_ID_RE.match(job_id):
            raise HTTPException(status_code=422, detail="Invalid job ID.")
        job = app.state.jobs.get_job(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="Job not found.")
        return {
            "job_id": job.job_id,
            "status": job.status,
            "step": job.step,
            "message": job.message,
            "progress": job.progress,
            "result": job.result if job.status == "completed" else None,
            "error": job.error if job.status == "failed" else None,
        }

    @app.get("/api/jobs/{job_id}/events", dependencies=[Depends(_verify_app_token)])
    async def stream_job_events(job_id: str, request: Request):
        if not JOB_ID_RE.match(job_id):
            raise HTTPException(status_code=422, detail="Invalid job ID.")
        if not app.state.jobs.get_job(job_id):
            raise HTTPException(status_code=404, detail="Job not found.")

        async def event_generator():
            sent_index = 0
            start_time = time.time()
            while True:
                if await request.is_disconnected():
                    break
                job = app.state.jobs.get_job(job_id)
                if not job:
                    yield f"event: error\ndata: {json.dumps({'message': 'Job expired'})}\n\n"
                    break

                with app.state.jobs._lock:
                    pending = list(job.events[sent_index:])
                    sent_index += len(pending)
                    status = job.status
                    result = job.result
                    error = job.error

                for ev in pending:
                    yield f"event: progress\ndata: {json.dumps(ev)}\n\n"

                if status == "completed":
                    yield f"event: completed\ndata: {json.dumps({'result': result})}\n\n"
                    break
                if status == "failed":
                    yield f"event: error\ndata: {json.dumps({'message': error or 'Analysis failed'})}\n\n"
                    break
                if (time.time() - start_time) > 180:
                    yield f"event: error\ndata: {json.dumps({'message': 'Stream timed out'})}\n\n"
                    break

                await asyncio.sleep(0.4)

        return StreamingResponse(
            event_generator(),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    @app.get("/api/products", dependencies=[Depends(_verify_app_token)])
    def list_products():
        db = Database(db_path=app.state.db_path)
        targets = db.list_target_products()
        return {"items": targets[:50]}

    @app.get("/api/products/{asin}", dependencies=[Depends(_verify_app_token)])
    def get_product_bundle(
        asin: str,
        domain: str | None = FastAPIQuery(default=None, max_length=10),
    ):
        try:
            valid_asin = validate_asin(asin)
            valid_domain = validate_domain(domain) if domain else None
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Invalid ASIN or domain.") from exc

        db = Database(db_path=app.state.db_path)
        product = db.get_product(valid_asin, domain=valid_domain)
        if not product:
            raise HTTPException(status_code=404, detail="Product not found in cache.")

        effective_domain = product.get("amazon_domain") or valid_domain or "com"
        competitors = db.get_competitors(valid_asin, domain=effective_domain)
        analysis_record = db.get_analysis(valid_asin, domain=effective_domain)

        return {
            "product": product,
            "competitors": competitors,
            "metrics": compute_market_metrics(product, competitors),
            "analysis": analysis_record.get("analysis") if analysis_record else None,
            "cached": True,
        }

    return app


app = create_app()
