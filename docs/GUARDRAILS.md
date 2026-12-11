# Compete AI — Security & Reliability Guardrails

| Guardrail | File | Test | Status |
| :--- | :--- | :--- | :--- |
| Strict ASIN format (`^[A-Z0-9]{10}$`) | `src/compete_ai/oxylabs_client.py`, `frontend/src/utils/validators.js` | `test_phase1_input_validation_and_ssrf_protections` | Verified |
| `https://`-only official Amazon URLs & SSRF blocklist (IPs, `localhost`, userinfo, ports, lookalikes) | `src/compete_ai/api.py`, `frontend/src/utils/validators.js` | `test_phase1_input_validation_and_ssrf_protections`, live `POST /api/analyze` | Verified |
| Pydantic `extra="forbid"`, max lengths, `domain`/`geo`/`sort_by`/`category_id`/`job_id` validation, generic `422` | `src/compete_ai/api.py`, `src/compete_ai/oxylabs_client.py` | `test_phase1_input_validation_and_ssrf_protections`, `test_api_guardrails_and_routes` | Verified |
| Production `X-API-Key` (`APP_ACCESS_TOKEN` via `secrets.compare_digest`), fail-closed `503` if unset | `src/compete_ai/api.py`, `frontend/api/[...path].js` | `test_phase2_access_control_rate_limits_and_cost_caps`, live backend `401` | Verified |
| Explicit CORS origins (`FRONTEND_ORIGIN`, no `*`, `GET`/`POST`/`OPTIONS`) | `src/compete_ai/api.py` | `test_phase2_access_control_rate_limits_and_cost_caps` | Verified |
| Pluggable per-IP rate limiter (`InMemory` / Upstash Redis REST, `429` + `Retry-After`, fail-closed `503` in prod) | `src/compete_ai/api.py` | `test_phase2_access_control_rate_limits_and_cost_caps`, live `429` check | Verified |
| Global daily caps (`DAILY_ANALYSIS_LIMIT`, `GEMINI_DAILY_LIMIT`) & `4 KB` request body limit (`413`) | `src/compete_ai/api.py`, `src/compete_ai/llm.py` | `test_phase2_access_control_rate_limits_and_cost_caps` | Verified |
| Oxylabs & Gemini bounds (`timeout`, `MAX_RETRIES`, `max_output_tokens`, `pages <= 2`, `max_items <= 8`, cache TTL + `60s` cooldown) | `src/compete_ai/oxylabs_client.py`, `src/compete_ai/llm.py`, `src/compete_ai/services.py` | `test_post_query_timeout_and_no_retry_on_401`, `test_services_cache_cooldown_and_metrics` | Verified |
| Prompt-injection sanitization (control/zero-width/bidi/tags/role markers/phrases), `<scraped_data>` delimiters, schema retry + fallback, `_ground_output` | `src/compete_ai/llm.py` | `test_phase3_llm_and_database_safety`, `test_llm_prompt_injection_and_grounding_guardrails` | Verified |
| Thread-safe TinyDB (`RLock`), `/tmp/data.json` on Vercel, corrupt DB recovery, record validation & pruning | `src/compete_ai/db.py` | `test_db_upsert_and_concurrency`, `test_phase3_llm_and_database_safety`, `test_vercel_serverless_db_path_and_inline_analyze` | Verified |
| Frontend XSS/URL safety (`safeExternalUrl`, plain-text rendering, `ErrorBoundary`, `401`/`422`/`429`/`503` handling) | `frontend/src/api/client.js`, `frontend/src/utils/validators.js`, `frontend/src/components/ErrorBoundary.jsx` | `npm run build` + `validators.js` / `client.js` review | Verified |
| Security headers (`nosniff`, `DENY`, `no-referrer`, `no-store`, `CSP`), secret-redacting log filter, prod `/docs` disabled, generic `500` handler | `src/compete_ai/api.py`, `frontend/vercel.json` | `test_phase4_security_headers_error_hygiene_and_prod_docs` | Verified |
