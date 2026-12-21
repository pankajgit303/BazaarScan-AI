# BazaarScan AI — Full System Architecture

> **WhatsApp-First AI Profit & Reselling Assistant** for Indian shopkeepers, boutique owners, and local resellers.

---

## 1. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Clients["Client Channels"]
        WA["WhatsApp User<br/>(Photo + 'Cost: 450')"]
        PWA["Mobile-First PWA Scanner<br/>(Live Camera + Cost Input)"]
        SIM["Built-in WhatsApp Simulator<br/>(Instant Demo UI)"]
        DASH["Profit Dashboard<br/>(KPIs, 7-Day Trend, History)"]
    end

    META["Meta WhatsApp Cloud API<br/>(Graph API v21.0)"]

    subgraph Edge["Edge / Reverse Proxy"]
        NGINX["Nginx (:80 / :443 TLS)<br/>Rate Limiting · Security Headers · Gzip"]
    end

    subgraph App["Application Tier"]
        FE["Next.js 14 Frontend (:3000)<br/>App Router · Tailwind · Service Worker"]
        API["Express + TypeScript API (:4000)<br/>Webhooks · REST · Helmet · Pino Logs"]
        WORKER["BullMQ Worker Process<br/>Inbound · Vision Analysis · Daily Cron"]
    end

    subgraph Data["Data & Queue Tier"]
        PG[("PostgreSQL 16<br/>Prisma ORM")]
        REDIS[("Redis 7<br/>BullMQ Queues & Scheduler")]
        VOL[("Shared Uploads Volume<br/>/app/uploads")]
    end

    GEMINI["Google Gemini Vision API<br/>(@google/genai · Structured JSON)"]

    WA <--> META
    META -->|GET/POST /webhook| NGINX
    PWA & SIM & DASH --> NGINX

    NGINX -->|"/"| FE
    NGINX -->|"/api/*, /webhook, /health"| API
    FE -.->|"dev fallback proxy"| API

    API --> PG
    API -->|"enqueue jobs"| REDIS
    API --> VOL

    REDIS -->|"consume + cron"| WORKER
    WORKER --> VOL
    WORKER -->|"multimodal JSON"| GEMINI
    WORKER -->|"persist results"| PG
    WORKER -->|"send reply / template"| META
```

---

## 2. Complete Repository & Folder Structure

```text
BazaarScan-AI/
├── .env.example                                # All environment variables & defaults
├── .gitignore                                  # Excludes .env, node_modules, build artifacts, uploads
├── docker-compose.yml                          # Full stack: postgres, redis, backend, worker, frontend, nginx
├── ARCHITECTURE.md                             # This file
├── README.md                                   # Quick start, demo flow, and Meta Cloud API setup guide
│
├── .github/
│   └── workflows/
│       └── ci-cd.yml                           # GitHub Actions: lint, typecheck, test, build & Docker verify
│
├── nginx/
│   └── nginx.conf                              # Reverse proxy, rate limits, raw-body webhook passthrough, TLS block
│
├── backend/                                    # Node.js 22 + Express + TypeScript
│   ├── Dockerfile                              # Multi-stage: deps -> build -> prod-deps -> slim non-root runtime
│   ├── .dockerignore
│   ├── docker-entrypoint.sh                    # Runs `prisma migrate deploy` before starting API
│   ├── eslint.config.mjs                       # ESLint 9 flat config
│   ├── package.json
│   ├── tsconfig.json / tsconfig.build.json
│   ├── vitest.config.ts
│   ├── prisma/
│   │   ├── schema.prisma                       # User, Scan, Message, DailyReport models
│   │   └── migrations/
│   │       ├── migration_lock.toml
│   │       └── 20261222000000_init/migration.sql
│   ├── src/
│   │   ├── server.ts                           # API entrypoint (graceful SIGTERM/SIGINT shutdown)
│   │   ├── worker.ts                           # Standalone BullMQ worker entrypoint (horizontally scalable)
│   │   ├── app.ts                              # Express app factory (helmet, cors, rate-limit, pino-http, rawBody)
│   │   ├── config/
│   │   │   └── env.ts                          # Zod-validated env + feature flags (geminiEnabled, whatsappEnabled)
│   │   ├── lib/
│   │   │   ├── http.ts                         # HttpError, asyncHandler, 404 & error middleware
│   │   │   ├── logger.ts                       # Pino structured JSON logger with secret redaction
│   │   │   ├── money.ts                        # INR formatting (₹1,23,456), Decimal conversions
│   │   │   ├── prisma.ts                       # PrismaClient singleton
│   │   │   ├── redis.ts                        # IORedis connection factory (BullMQ compatible)
│   │   │   └── storage.ts                      # Multer disk upload + shared volume image helpers
│   │   ├── queue/
│   │   │   ├── queues.ts                       # Lazy BullMQ queues + daily report job scheduler
│   │   │   ├── processors.ts                   # processInbound, processAnalysis, processReports
│   │   │   └── workers.ts                      # Worker bootstrapper with global Gemini RPM rate limiter
│   │   ├── routes/
│   │   │   ├── health.routes.ts                # GET /health (deep DB/Redis/queue check) & GET /health/live
│   │   │   ├── webhook.routes.ts               # GET/POST /webhook (Meta verification + HMAC + enqueue)
│   │   │   ├── simulator.routes.ts             # GET/POST/DELETE /api/simulator/messages
│   │   │   ├── scans.routes.ts                 # POST/GET /api/scans, GET /api/scans/:id, POST /:id/sold
│   │   │   ├── dashboard.routes.ts             # GET /api/dashboard/:phone
│   │   │   └── reports.routes.ts               # GET/POST /api/reports/daily/:phone & POST /daily/run
│   │   ├── services/
│   │   │   ├── gemini.service.ts               # @google/genai multimodal vision + deterministic mock fallback
│   │   │   ├── profit.engine.ts                # Deterministic charm pricing, profit, margin & Buy/Skip logic
│   │   │   ├── whatsapp.service.ts             # Graph API text/template send, media download, HMAC verify
│   │   │   ├── delivery.service.ts             # Persists outbound replies + sends via WhatsApp when eligible
│   │   │   ├── message.service.ts              # Inbound router (photo+cost, REPORT, SOLD <price>, HELP)
│   │   │   ├── scan.service.ts                 # User upsert (phone = ID), scan creation, API serializers
│   │   │   ├── report.service.ts               # Daily hisaab aggregation + 24h window/template handling
│   │   │   └── formatter.ts                    # WhatsApp markdown reply templates (*bold*, _italic_, ₹)
│   │   └── utils/
│   │       ├── parseCost.ts                    # Regex parser for "Cost: 450", "CP ₹450", "lagat 300", etc.
│   │       ├── phone.ts                        # E.164 phone normalization (+91 default for 10-digit numbers)
│   │       └── dates.ts                        # IST (+05:30) business-day boundaries & 7-day windows
│   └── tests/
│       ├── parseCost.test.ts                   # 17 cost-caption parsing tests
│       ├── profit.test.ts                      # 10 profit engine, mock AI, INR & IST date tests
│       └── webhook.test.ts                     # 8 Meta webhook verification, HMAC & routing tests
│
└── frontend/                                   # Next.js 14 App Router + Tailwind CSS (PWA)
    ├── Dockerfile                              # Multi-stage -> standalone Next.js server, non-root
    ├── .dockerignore
    ├── .eslintrc.json
    ├── next.config.mjs                         # `output: 'standalone'`, security & SW headers
    ├── tailwind.config.ts                      # Brand emerald, saffron & WhatsApp palette
    ├── package.json
    ├── public/
    │   ├── icon.svg / icon-maskable.svg        # PWA vector icons
    │   └── sw.js                               # Stale-while-revalidate shell caching, network-only API
    └── src/
        ├── app/
        │   ├── layout.tsx                      # Root layout, PhoneProvider, AppShell, SW registration
        │   ├── globals.css                     # Tailwind + WhatsApp doodle wallpaper + safe areas
        │   ├── manifest.ts                     # Dynamic Web App Manifest (/manifest.webmanifest)
        │   ├── page.tsx                        # Landing page & 3-step overview
        │   ├── scan/page.tsx                   # Mobile-first live camera scanner + result polling
        │   ├── simulator/page.tsx              # WhatsApp Chat Simulator (photo upload, quick commands, live replies)
        │   ├── dashboard/page.tsx              # Profit Dashboard (KPIs, 7-day chart, categories, mark-sold)
        │   └── api/[...path]/route.ts          # Runtime reverse-proxy fallback for direct Next.js dev access
        ├── components/
        │   ├── AppShell.tsx                    # Responsive top bar + mobile bottom nav with floating Scan CTA
        │   ├── CameraCapture.tsx               # Live rear-camera getUserMedia + native file picker fallback
        │   ├── PhoneGate.tsx                   # Zero-friction WhatsApp number onboarding gate
        │   ├── PhoneProvider.tsx               # localStorage-backed phone context
        │   ├── ScanResultCard.tsx              # Product details, ₹ profit breakdown, copy/share caption, Mark Sold
        │   ├── ServiceWorkerRegister.tsx       # Production SW registration
        │   ├── VerdictBadge.tsx                # BUY & RESELL / SKIP pill
        │   └── WhatsAppText.tsx                # Safe HTML-escaped WhatsApp markdown renderer
        └── lib/
            ├── api.ts                          # Typed fetch wrapper for same-origin /api/*
            ├── format.ts                       # Indian Rupee (₹), compact INR (₹1.2L), phone & time helpers
            ├── image.ts                        # Client-side canvas compression (max 1600px JPEG) before upload
            └── types.ts                        # Shared TypeScript interfaces mirroring backend serializers
```

---

## 3. Core Request & Processing Flows

### A. WhatsApp & Simulator Product Scan Flow

```mermaid
sequenceDiagram
    autonumber
    actor User as Shopkeeper (WhatsApp / Simulator)
    participant API as Express API
    participant Redis as Redis (BullMQ)
    participant Worker as BullMQ Worker
    participant Gemini as Gemini Vision API
    participant DB as PostgreSQL

    User->>API: Send product photo + "Cost: 450"
    Note over API: Verify HMAC signature (WhatsApp)<br/>or multipart upload (Simulator)
    API->>Redis: Enqueue job (jobId = wa-<id> / scan-<id>)
    API-->>User: 200 OK / 202 Accepted (instant, never times out)

    Worker->>Redis: Pick up job
    Worker->>DB: Upsert User by phone, create Scan (QUEUED)
    Worker-->>User: "⏳ Got it! Scanning your product (Cost ₹450)…"

    Worker->>DB: Update Scan -> PROCESSING
    Worker->>Gemini: Image (base64) + structured JSON schema prompt
    Gemini-->>Worker: Product, material, quality, market price, caption, combo

    Note over Worker: Profit Engine (deterministic):<br/>charmPrice, netProfit, marginPct,<br/>BUY_AND_RESELL vs SKIP
    Worker->>DB: Save COMPLETED scan + OUTBOUND message
    Worker-->>User: Formatted ₹ Profit Report + Ready-to-Post Caption
```

### B. Automated Daily Profit Report (Cron)
1. On worker startup, `scheduleDailyReports()` registers a BullMQ repeatable job scheduler (`daily-profit-report`) in Redis with `DAILY_REPORT_CRON` (`0 21 * * *`) in `Asia/Kolkata`.
2. Because the schedule lives in Redis, running multiple worker replicas never triggers duplicate sends.
3. At 9:00 PM IST, `runDailyReports()` queries all opted-in users with scans or sales for that IST business day, aggregates totals, and persists a `DailyReport` row (unique per `(userId, reportDate)` for idempotency).
4. Delivery respects WhatsApp's 24-hour customer-service window:
   - **Inside 24h window:** sends free-form text via Cloud API.
   - **Outside 24h window:** sends the pre-approved `WHATSAPP_REPORT_TEMPLATE` if configured, and always stores the report in `messages` for the Simulator & Dashboard.

---

## 4. Database Schema (PostgreSQL + Prisma)

```mermaid
erDiagram
    User ||--o{ Scan : "owns"
    User ||--o{ Message : "exchanges"
    User ||--o{ DailyReport : "receives"
    Scan ||--o{ Message : "linked to"

    User {
        string id PK
        string phone UK "E.164 digits (account ID)"
        string name
        boolean reportOptIn
        enum lastChannel "WHATSAPP | SIMULATOR | WEB"
        datetime lastInboundAt "24h WhatsApp window tracker"
        datetime createdAt
    }

    Scan {
        string id PK
        string userId FK
        enum source "WHATSAPP | SIMULATOR | WEB"
        enum status "QUEUED | PROCESSING | COMPLETED | FAILED"
        decimal costPrice
        string imagePath
        string waMessageId UK "Webhook idempotency key"
        string productName
        string category
        string material
        string quality
        int qualityScore
        decimal suggestedPrice
        decimal netProfit
        decimal marginPct
        enum recommendation "BUY_AND_RESELL | SKIP"
        string marketingCaption
        string[] hashtags
        string comboStrategy
        boolean isSold
        decimal soldPrice
        datetime soldAt
    }

    Message {
        string id PK
        string userId FK
        enum direction "INBOUND | OUTBOUND"
        enum channel "WHATSAPP | SIMULATOR | WEB"
        text body
        string imagePath
        string scanId FK
        datetime createdAt
    }

    DailyReport {
        string id PK
        string userId FK
        date reportDate "Unique per (userId, reportDate)"
        int totalScans
        int buyCount
        decimal estimatedRevenue
        decimal estimatedProfit
        int soldCount
        decimal realisedRevenue
        decimal realisedProfit
        datetime sentAt
    }
```

---

## 5. AI Vision & Profit Engine Separation

| Responsibility | Component | Why |
|---|---|---|
| Visual identification, material, quality (1–10), demand, market range, Hinglish caption, hashtags, combo idea | `gemini.service.ts` (`@google/genai` with `responseSchema`) | LLMs excel at multimodal perception and copywriting; structured schema guarantees parseable output. |
| Charm pricing (`720 -> 719`, `1000 -> 999`), Net Profit, Margin %, Markup %, and **Buy & Resell** vs. **Skip** verdict | `profit.engine.ts` | Arithmetic and business thresholds (`MIN_MARGIN_PCT=25`, `MIN_PROFIT_INR=50`, confidence/quality/demand gates) must be 100% deterministic and unit-tested. |
| Zero-key local demo | `mockAnalysis()` in `gemini.service.ts` | SHA-256 hashes `(image, costPrice)` to produce realistic, deterministic results when `GEMINI_API_KEY` is unset. |

---

## 6. BullMQ Queues & Reliability

| Queue | Purpose | Concurrency / Rate Limit | Retries & Idempotency |
|---|---|---|---|
| `whatsapp-inbound` | Download Meta media + route commands | `WORKER_CONCURRENCY * 2` | `jobId = wa-<wamid>` deduplicates Meta webhook retries; 3 exponential retries. |
| `scan-analysis` | Gemini Vision + Profit Engine + reply | `WORKER_CONCURRENCY`, global limiter `GEMINI_MAX_RPM` (default 60/min) | `jobId = scan-<id>`; skips if already `COMPLETED`; marks `FAILED` and notifies user on final attempt. |
| `daily-reports` | Evening IST summary & manual triggers | `1` | BullMQ `upsertJobScheduler` + DB unique `(userId, reportDate)`. |

---

## 7. Security, Observability & DevOps

- **Security:**
  - `helmet` security headers, configurable `CORS_ORIGIN`, `express-rate-limit` on `/api/*`, and Nginx request rate limiting (`api_limit`, `webhook_limit`).
  - Meta `X-Hub-Signature-256` verified via `crypto.timingSafeEqual` against the raw request buffer.
  - Non-root Docker users (`USER node`) in both backend and frontend images; secret redaction in `pino` logs.
  - Admin-only cron trigger (`POST /api/reports/daily/run`) protected by `x-admin-key`.
- **Observability:**
  - `GET /health` verifies PostgreSQL (`SELECT 1`), Redis (`PING`), BullMQ queue counts, Gemini mode, and WhatsApp config — returning `503` when degraded.
  - `GET /health/live` provides a fast liveness probe for Docker/orchestrators.
  - Every request gets an `x-request-id` correlation header logged in structured JSON.
- **CI/CD (`.github/workflows/ci-cd.yml`):**
  - Runs on every push and pull request to `main`:
    1. **Backend job:** `npm install` → `prisma generate` → `eslint` → `tsc --noEmit` → `vitest run` → `npm run build`.
    2. **Frontend job:** `npm install` → `next lint` → `tsc --noEmit` → `next build`.
    3. **Docker job:** Builds both multi-stage images with BuildKit GHA caching and validates `docker compose config -q`.
