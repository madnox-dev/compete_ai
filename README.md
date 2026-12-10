<div align="center">

<img src="assets/cover.png" alt="Compete AI — Analyze, Compare, Outperform" width="100%" />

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

| Threat / Failure Mode | Guardrail Enforced | Module |
| :--- | :--- | :--- |
| **Invalid ASIN, SSRF URLs, or bad payloads** | Regex validation (`^[A-Z0-9]{10}$`), official `amazon.<domain>` host allowlist for URL extraction, strict `DomainLiteral` enum, `extra="forbid"` Pydantic models. | `api.py`, `oxylabs_client.py` |
| **API credit drain & request spam** | Hard caps (`max_competitors` `1..8`, `pages` `1..2`), sliding-window per-IP rate limiter (`5/min`, `25/hr`), max 3 concurrent jobs, in-flight job deduplication, `60s` live-refresh cooldown, and 6h TinyDB cache TTL. | `api.py`, `services.py` |
| **Prompt injection & LLM hallucinations** | Control-char stripping, field truncation, `<scraped_data>` delimiter isolation, Pydantic bounds (`0 <= rating <= 5`, `price >= 0`), and ASIN/price grounding against real scraped records. | `llm.py` |
| **Concurrent file corruption & memory leaks** | Shared per-path `threading.RLock()` + `TinyDB` registry; TTL eviction and bounded capacity (`100` jobs) on the in-memory job store. | `db.py`, `api.py` |
| **Secret leakage & XSS** | Explicit CORS origins (no `*`), optional `APP_ACCESS_TOKEN` (`X-API-Key`), sanitized upstream HTTP error mapping (`401`/`402`/`404`/`429`), no `dangerouslySetInnerHTML`, `https://`-only external links, and React `ErrorBoundary` isolation. | `api.py`, `frontend/` |

---

## Project Structure

```text
compete_ai/
├── main.py                              # Lightweight Streamlit fallback UI
├── pyproject.toml                       # Python 3.13+ dependencies & uv build config
├── .env.example                         # Environment variable template
├── tests/
│   └── test_backend.py                  # Unit & guardrail tests (DB, Oxylabs, LLM, API)
├── src/compete_ai/
│   ├── api.py                           # FastAPI REST + SSE server, rate limiter, job manager
│   ├── services.py                      # Pipeline orchestration, cache TTL, market metrics
│   ├── oxylabs_client.py                # Oxylabs Web API client (amazon/product & amazon/search)
│   ├── llm.py                           # Gemini structured analysis + prompt/grounding guards
│   └── db.py                            # Thread-safe TinyDB cache & history persistence
└── frontend/
    ├── package.json                     # React 19, Vite 6, Tailwind v4, Motion, Recharts, Lucide
    ├── vite.config.js                   # Dev server & /api proxy configuration
    └── src/
        ├── App.jsx                      # Hero-to-dashboard morph & SSE orchestration
        ├── api/client.js                # API & SSE/polling client
        ├── utils/validators.js          # Client ASIN/URL extraction, currency, Markdown/JSON export
        └── components/
            ├── CommandBar.jsx           # ASIN/URL bar, marketplace selector, sample chips
            ├── TargetProductCard.jsx    # Spotlight target card with TiltedCard image frame
            ├── KpiBentoGrid.jsx         # Animated CountUp KPI Bento grid
            ├── MarketCharts.jsx         # Recharts Price vs. Rating scatter & price spread bar
            ├── CompetitorSection.jsx    # Sortable Cards/Table view + competitor pivoting
            ├── AiPlaybook.jsx           # Gemini summary, takeaways, recommendations, exports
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
| `COMPETE_AI_DB_PATH` | `data.json` | Path to TinyDB storage file |
| `FRONTEND_ORIGIN` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated CORS allowlist |
| `APP_ACCESS_TOKEN` | *(unset)* | Require `X-API-Key` header on API requests |
| `RATE_LIMIT_PER_MIN` | `5` | Max live scrapes per IP per minute |
| `RATE_LIMIT_PER_HOUR` | `25` | Max live scrapes per IP per hour |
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

*(Optional) Run the Streamlit fallback UI instead:*
```powershell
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
