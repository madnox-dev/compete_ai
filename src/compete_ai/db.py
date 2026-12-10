from datetime import datetime, timezone
import os
import threading
from tinydb import TinyDB, Query

_DB_REGISTRY: dict[str, tuple[threading.RLock, TinyDB]] = {}
_REGISTRY_LOCK = threading.Lock()


def _get_lock_and_db(db_path: str) -> tuple[threading.RLock, TinyDB]:
    resolved = os.path.abspath(db_path)
    with _REGISTRY_LOCK:
        entry = _DB_REGISTRY.get(resolved)
        if entry is None:
            lock = threading.RLock()
            db = TinyDB(resolved)
            entry = (lock, db)
            _DB_REGISTRY[resolved] = entry
        return entry


def _parse_iso(ts: str | None) -> datetime | None:
    if not ts or not isinstance(ts, str):
        return None
    try:
        dt = datetime.fromisoformat(ts)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError:
        return None


def resolve_db_path(db_path: str | None = None) -> str:
    if db_path:
        return db_path
    env_path = os.getenv("DB_PATH") or os.getenv("COMPETE_AI_DB_PATH")
    if env_path:
        return env_path
    if os.getenv("VERCEL"):
        return "/tmp/data.json"
    return "data.json"


class Database:
    """Thread-safe TinyDB wrapper for scraped Amazon products and LLM analyses."""

    def __init__(self, db_path: str | None = None):
        resolved_input = resolve_db_path(db_path)
        dirname = os.path.dirname(resolved_input)
        if dirname:
            os.makedirs(dirname, exist_ok=True)
        self.db_path = os.path.abspath(resolved_input)
        self._lock, self.db = _get_lock_and_db(self.db_path)
        with self._lock:
            self.products = self.db.table("products")
            self.analyses = self.db.table("analyses")

    def close(self) -> None:
        with _REGISTRY_LOCK:
            entry = _DB_REGISTRY.pop(self.db_path, None)
        if entry is not None:
            lock, db = entry
            with lock:
                db.close()

    def insert_product(self, product_data: dict):
        return self.upsert_product(product_data)

    def upsert_product(self, product_data: dict):
        record = dict(product_data)
        now = datetime.now(timezone.utc).isoformat()
        asin = record.get("asin")
        domain = record.get("amazon_domain") or "com"
        parent_asin = record.get("parent_asin")

        record["amazon_domain"] = domain
        record["updated_at"] = now

        q = Query()
        with self._lock:
            if parent_asin:
                cond = (
                    (q.asin == asin)
                    & (q.amazon_domain == domain)
                    & (q.parent_asin == parent_asin)
                )
            else:
                cond = (
                    (q.asin == asin)
                    & (q.amazon_domain == domain)
                    & ((~q.parent_asin.exists()) | (q.parent_asin == None))  # noqa: E711
                )

            existing = self.products.get(cond) if asin else None
            if existing:
                record.setdefault("created_at", existing.get("created_at", now))
                self.products.update(record, doc_ids=[existing.doc_id])
                return existing.doc_id

            record.setdefault("created_at", now)
            return self.products.insert(record)

    def get_product(self, asin: str, domain: str | None = None):
        q = Query()
        with self._lock:
            cond = (q.asin == asin) & ((~q.parent_asin.exists()) | (q.parent_asin == None))  # noqa: E711
            if domain:
                cond &= q.amazon_domain == domain
            target = self.products.get(cond)
            if target:
                return target
            fallback_cond = q.asin == asin
            if domain:
                fallback_cond &= q.amazon_domain == domain
            return self.products.get(fallback_cond)

    def get_competitors(self, parent_asin: str, domain: str | None = None) -> list[dict]:
        q = Query()
        with self._lock:
            cond = q.parent_asin == parent_asin
            if domain:
                cond &= q.amazon_domain == domain
            return self.products.search(cond)

    def get_all_products(self) -> list[dict]:
        with self._lock:
            return self.products.all()

    def list_target_products(self) -> list[dict]:
        q = Query()
        with self._lock:
            targets = self.products.search((~q.parent_asin.exists()) | (q.parent_asin == None))  # noqa: E711
        targets.sort(key=lambda item: item.get("updated_at") or item.get("created_at") or "", reverse=True)
        return targets

    def search_products(self, search_criteria: dict) -> list[dict]:
        if not search_criteria:
            return []
        q = Query()
        query = None
        for key, value in search_criteria.items():
            clause = q[key] == value
            query = clause if query is None else (query & clause)

        with self._lock:
            return self.products.search(query) if query is not None else []

    def save_analysis(self, asin: str, domain: str, analysis_data: dict):
        now = datetime.now(timezone.utc).isoformat()
        payload = {
            "asin": asin,
            "amazon_domain": domain or "com",
            "analysis": analysis_data,
            "updated_at": now,
        }
        q = Query()
        with self._lock:
            cond = (q.asin == asin) & (q.amazon_domain == payload["amazon_domain"])
            existing = self.analyses.get(cond)
            if existing:
                payload["created_at"] = existing.get("created_at", now)
                self.analyses.update(payload, doc_ids=[existing.doc_id])
                return existing.doc_id
            payload["created_at"] = now
            return self.analyses.insert(payload)

    def get_analysis(self, asin: str, domain: str | None = None) -> dict | None:
        q = Query()
        with self._lock:
            cond = q.asin == asin
            if domain:
                cond &= q.amazon_domain == domain
            return self.analyses.get(cond)

    @staticmethod
    def is_fresh(record: dict | None, ttl_seconds: int = 21600) -> bool:
        if not record:
            return False
        dt = _parse_iso(record.get("updated_at") or record.get("created_at"))
        if not dt:
            return False
        age = (datetime.now(timezone.utc) - dt).total_seconds()
        return age <= ttl_seconds
