![Compete AI — Analyze, Compare, Outperform](assets/cover.png)

<div align="center">

# Compete AI

**Full-Stack Amazon Competitor Intelligence Platform**

Live Amazon ASIN scraping, automated competitor discovery, market positioning analytics, and grounded Gemini AI strategy playbooks — powered by **FastAPI**, **Oxylabs Web API**, **Google Gemini**, and an interactive **ReactJS + Tailwind + React Bits** dashboard.

[![Live Demo](https://img.shields.io/badge/Live_Demo-Vercel-0EA5E9?style=for-the-badge&logo=vercel&logoColor=white)](https://frontend-eta-ecru-54.vercel.app)
![Python](https://img.shields.io/badge/Python-3.13%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Google Gemini](https://img.shields.io/badge/Gemini-3.5_Flash_Lite-4285F4?style=for-the-badge&logo=google&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-10B981?style=for-the-badge)

**Live App:** https://frontend-eta-ecru-54.vercel.app

</div>

---

## Key Capabilities

- **ASIN & Amazon URL Intelligence:** Enter any 10-character ASIN (e.g., `B0HJ255RGS`) or paste an official Amazon product URL across **11 marketplaces** (`com`, `in`, `ae`, `co.uk`, `ca`, `de`, `fr`, `it`, `es`, `com.au`, `co.jp`) with optional zip/postal geo-targeting.
- **Automated Competitor Discovery:** Searches Amazon via Oxylabs Web API (`amazon/search`) across multiple sort strategies (`featured`, `avg_rating`), deduplicates ASINs, excludes the target product, and scrapes full competitor metadata (`price`, `rating`, `stock`, `images`, `buybox`, `reviews_count`).
- **Real-Time SSE Progress Pipeline:** Streams live stage updates (`scraping_product` → `searching_competitors` → `scraping_competitors` → `analyzing` → `completed`) to an animated 4-stage stepper in the UI (with automatic polling fallback).
- **Grounded Gemini Strategy Playbook:** Uses LangChain + `gemini-3.5-flash-lite` with structured Pydantic output (`AnalysisOutput`) to produce a concise positioning verdict badge, executive summary, per-competitor takeaways, and actionable recommendations.
- **Interactive Analytics Dashboard:**
  - **Custom Cursor & Hero Motion:** Full-viewport interactive start hero (`Squares` grid, `TargetCursor` bracket lock-on, `ClickSpark`, `Aurora`, `BlurText`, `GradientText`) that morphs cleanly into the dashboard on submit.
  - **Bento KPIs & Charts:** Mouse-tracking `SpotlightCard` KPIs with `CountUp`, a **Price vs. Rating** quadrant scatter plot (`Recharts`), price spread benchmark bar (`Min / Median / Avg / Max`), card/table competitor toggle, 1-click competitor pivoting, history drawer, and **Markdown / JSON** report export.
- **Dual UI Support:** Primary **ReactJS + Vite** frontend plus a lightweight **Streamlit** fallback (`main.py`).

---

## System Architecture

```mermaid
flowchart LR
    UI["ReactJS Frontend<br/>(Vite + Tailwind v4 + Motion + Recharts)"]
    API["FastAPI Backend<br/>(api.py • REST + SSE + Rate Limiter)"]
    SVC["Service Orchestrator<br/>(services.py • Cache TTL + Metrics)"]
    SCR["Oxylabs Web API Client<br/>(oxylabs_client.py • Bearer Auth)"]
    DB["Thread-Safe TinyDB<br/>(db.py • RLock + data.json)"]
    LLM["Gemini Strategy Analyzer<br/>(llm.py • Grounded Pydantic Output)"]

    UI <-->|"REST + EventSource SSE"| API
    API --> SVC
    SVC --> SCR
    SVC --> DB
    SVC --> LLM
    LLM --> DB
```

---

## Security, Cost & Reliability Guardrails

See [docs/GUARDRAILS.md](docs/GUARDRAILS.md) for the complete verification matrix.

| Threat / Failure Mode | Guardrail Enforced | Module |
| :--- | :--- | :--- |
| **Invalid ASIN, SSRF URLs, or bad payloads** | `^[A-Z0-9]{10}$` validation, `https://`-only official `amazon.<domain>` allowlist (blocking IPs, `localhost`, userinfo, ports, lookalikes), strict `DomainLiteral` / `sort_by` / `category_id` / `job_id` validation, `extra="forbid"` Pydantic models, generic `422`. | `api.py`, `oxylabs_client.py`, `validators.js` |
| **Access control, rate limits & credit caps** | `ENV=production` requires `APP_ACCESS_TOKEN` (`X-API-Key` via `secrets.compare_digest`, injected server-side by `frontend/api/[...path].js`) and Upstash Redis REST rate limiting (failing closed with `503`); per-IP `5/min`, `30/hr` (`429` + `Retry-After`); `DAILY_ANALYSIS_LIMIT` & `GEMINI_DAILY_LIMIT`; `4 KB` body limit (`413`); `60s` refresh cooldown + 6h cache TTL. | `api.py`, `llm.py`, `services.py`, `frontend/api/[...path].js` |
| **Prompt injection & LLM hallucinations** | Strips control, zero-width, bidi, `<scraped_data>` tags, role markers (`system:`/`assistant:`), and injection phrases (logged without raw content); schema retry + safe fallback; `_ground_output` drops hallucinated ASINs and strips HTML/bad links. | `llm.py` |
| **Database safety & concurrency** | Shared per-path `threading.RLock()` + `TinyDB` registry, `/tmp/data.json` on Vercel (`DB_PATH` configurable), corrupt/empty JSON recovery, record validation, and `MAX_DB_RECORDS` pruning. | `db.py` |
| **Headers, error hygiene & XSS** | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`, frontend `Content-Security-Policy`, disabled `/docs`/`/redoc`/`/openapi.json` in production, secret-redacting log filter, generic `500` handler with `request_id`, and `ErrorBoundary`. | `api.py`, `frontend/vercel.json`, `frontend/` |

---

## Project Structure

```text
compete_ai/
├── app.py                               # Vercel serverless FastAPI entrypoint (adds src/ to sys.path)
├── vercel.json                          # Backend Vercel function config (maxDuration: 300)
├── .vercelignore                        # Excludes frontend/, tests/, .venv/, data.json, .env*
├── main.py                              # Lightweight Streamlit fallback UI
├── pyproject.toml                       # Python 3.13+ dependencies (streamlit in optional [ui])
├── .env.example                         # Environment variable template
├── docs/
│   └── GUARDRAILS.md                    # Guardrail verification matrix
├── tests/
│   └── test_backend.py                  # Unit & guardrail tests (14 mocked tests)
├── src/compete_ai/
│   ├── api.py                           # FastAPI REST/SSE + Upstash/in-memory rate limits + security headers
│   ├── services.py                      # Pipeline orchestration, cache TTL, market metrics
│   ├── oxylabs_client.py                # Oxylabs Web API client (amazon/product & amazon/search)
│   ├── llm.py                           # Gemini structured analysis + prompt/grounding guards
│   └── db.py                            # Thread-safe TinyDB cache, recovery & pruning
└── frontend/
    ├── api/[...path].js                 # Vercel serverless proxy injecting X-API-Key server-side
    ├── vercel.json                      # Frontend CSP, security headers & function timeout
    ├── package.json                     # React 19, Vite 6, Tailwind v4, Motion, Recharts, Lucide
    ├── vite.config.js                   # Dev server & /api proxy configuration
    └── src/
        ├── App.jsx                      # Hero-to-dashboard morph, ScrollWalkthrough & SSE orchestration
        ├── api/client.js                # API, SSE/polling & 401/422/429/503 error formatting
        ├── utils/validators.js          # Client ASIN/URL extraction, currency, Markdown/JSON export
        └── components/
            ├── CommandBar.jsx           # ASIN/URL bar, marketplace selector, sample chips
            ├── ScrollWalkthrough.jsx    # Scroll-driven gliding 4-step product preview
            ├── TargetProductCard.jsx    # Spotlight target card with TiltedCard image frame
            ├── KpiBentoGrid.jsx         # Animated CountUp KPI Bento grid
            ├── MarketCharts.jsx         # Recharts Price vs. Rating scatter & price spread bar
            ├── CompetitorSection.jsx    # Ranked Recommended / sortable Cards & Table view
            ├── AiPlaybook.jsx           # Scannable 3-line Gemini summary, takeaways, exports
            ├── HistoryDrawer.jsx        # Cached TinyDB analyses drawer
            ├── ErrorBoundary.jsx        # Section-level UI resilience
            └── reactbits/               # Aurora, BlurText, ClickSpark, CountUp, GradientText,
                                         # ShinyText, SpotlightCard, Squares, StarBorder, Stepper,
                                         # TargetCursor, TiltedCard, AnimatedList
```

---

## Getting Started

### 1. Prerequisites
- **Python 3.13+** and [`uv`](https://docs.astral.sh/uv/)
- **Node.js 20+** and `npm`
- **Oxylabs Web API** key (`https://webapi.oxylabs.io`)
- **Google Gemini** API key

### 2. Environment Configuration

Copy `.env.example` to `.env` in the project root and populate your keys:

```env
OXYLABS_API_KEY="your_oxylabs_web_api_key"
GEMINI_API_KEY="your_google_gemini_api_key"
```

<details>
<summary>Optional environment variables</summary>

| Variable | Default | Description |
| :--- | :--- | :--- |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Override Gemini model name |
| `ENV` | `development` | Set `production` on Vercel to enforce `APP_ACCESS_TOKEN`, Redis rate limiting, and disabled `/docs` |
| `APP_ACCESS_TOKEN` | *(unset)* | Shared secret required in `X-API-Key` (injected server-side by `frontend/api/[...path].js`) |
| `FRONTEND_ORIGIN` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated CORS allowlist |
| `DB_PATH` | `data.json` (`/tmp/data.json` on Vercel) | Path to TinyDB storage file |
| `DAILY_ANALYSIS_LIMIT` | `100` | Global daily `/api/analyze` cap |
| `GEMINI_DAILY_LIMIT` | `100` | Daily Gemini API call cap |
| `UPSTASH_REDIS_REST_URL` | *(unset)* | Upstash Redis REST endpoint (required in `ENV=production`) |
| `UPSTASH_REDIS_REST_TOKEN` | *(unset)* | Upstash Redis REST token (required in `ENV=production`) |
| `RATE_LIMIT_PER_MIN` | `5` | Max live scrapes per IP per minute |
| `RATE_LIMIT_PER_HOUR` | `30` | Max live scrapes per IP per hour |
| `VITE_API_TARGET` | `http://127.0.0.1:8000` | Target URL for Vite `/api` dev proxy |

</details>

### 3. Install Dependencies

```powershell
# Backend (creates/updates .venv)
uv sync

# Frontend
cd frontend
npm install
cd ..
```

### 4. Run the Application

**Terminal 1 — FastAPI Backend:**
```powershell
.venv\Scripts\uvicorn.exe compete_ai.api:app --reload --port 8000
```

**Terminal 2 — ReactJS Frontend:**
```powershell
cd frontend
npm run dev
```

Open **http://localhost:5173** in your browser (Swagger API docs: **http://localhost:8000/docs**).

*(Optional) Install Streamlit extra & run the fallback UI instead:*
```powershell
uv sync --extra ui
.venv\Scripts\streamlit.exe run main.py
```

---

## API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service readiness, API key presence, and allowed Amazon domains |
| `POST` | `/api/analyze` | Returns fresh cached bundle or queues a background scrape + Gemini job |
| `GET` | `/api/jobs/{job_id}` | Polls current job status, progress, result, or sanitized error |
| `GET` | `/api/jobs/{job_id}/events` | Server-Sent Events (SSE) stream for live pipeline stage updates |
| `GET` | `/api/products` | Lists recently analyzed target products from TinyDB |
| `GET` | `/api/products/{asin}` | Returns cached target product, competitors, metrics, and AI analysis |

---

## Vercel Production Deployment

Compete AI is deployed as two separate Vercel projects:
- **Frontend (React + Vite + Server-Side Proxy):** https://frontend-eta-ecru-54.vercel.app
- **Backend (FastAPI Serverless):** https://competeai-one.vercel.app

On Vercel (`VERCEL=1`), `POST /api/analyze` runs `run_full_analysis` inline (returning `{"status": "cached", "result": ...}`) and TinyDB uses `/tmp/data.json`. See [docs/GUARDRAILS.md](docs/GUARDRAILS.md) for production environment variables and security controls.

---

## Testing & Verification

```powershell
# Run backend unit & guardrail tests
.venv\Scripts\pytest.exe -v

# Verify frontend production bundle
cd frontend
npm run build
```

---

## License

MIT License — Copyright (c) 2026 Hari Manoj. See [LICENSE](LICENSE) for details.
