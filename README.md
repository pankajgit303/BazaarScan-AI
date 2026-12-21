# BazaarScan AI 🛍️📈

**WhatsApp-First AI Profit & Reselling Assistant** for Indian shopkeepers, boutique owners, and local resellers.

Send a product photo with your cost price (e.g. `Cost: 450`) via WhatsApp — or capture it live in the mobile-first PWA Scanner or built-in **WhatsApp Simulator** — and get back:
1. **Product Identification** — category, fabric/material, quality score (1–10), and market demand.
2. **Profit & Pricing Plan (₹ INR)** — charm-priced suggested selling price, net profit, margin %, and a deterministic **Buy & Resell** vs. **Skip** verdict.
3. **Ready-to-Sell Marketing Copy** — Hinglish WhatsApp Status / Instagram caption + hashtags.
4. **Combo / Upsell Strategy** — one concrete bundle offer to increase order value.
5. **Automated Daily Profit Report** — scheduled every evening at 9:00 PM IST via BullMQ.

---

## Architecture Overview

```
WhatsApp / PWA / Simulator
        │
        ▼
  Nginx Reverse Proxy (:80 / :443 TLS)
   ├── /webhook  ──▶ Express API (:4000) ──▶ Redis (BullMQ) ──▶ Worker
   ├── /api/*    ──▶ Express API (:4000)         │                ├── Google Gemini Vision (@google/genai)
   ├── /health   ──▶ Express API (:4000)         │                ├── Deterministic Profit Engine
   └── /         ──▶ Next.js PWA (:3000)         ▼                └── Meta WhatsApp Cloud API
                                            PostgreSQL (Prisma)
```

### Key Production Design Decisions
- **Zero-Friction Accounts:** Your E.164 WhatsApp phone number (`919876543210`) is your unique account ID.
- **Non-Blocking Webhooks:** `POST /webhook` verifies `X-Hub-Signature-256`, enqueues each message with `jobId = wa-<wamid>` (idempotent against Meta retries), and returns `200 OK` immediately.
- **AI for Vision, Code for Math:** Gemini returns structured JSON (`responseSchema`); `profit.engine.ts` computes charm pricing, profit, margin %, and the Buy/Skip verdict deterministically.
- **Instant Demo Mode:** Works out of the box with **zero API keys** — without `GEMINI_API_KEY`, a deterministic mock vision engine runs; without `WHATSAPP_TOKEN`, all replies are persisted for the built-in **WhatsApp Simulator**.
- **Distributed-Safe Cron:** Daily profit reports use BullMQ `upsertJobScheduler` in `Asia/Kolkata`, so scaling workers (`--scale worker=3`) never double-sends reports.

---

## Project Structure

```
.
├── .github/workflows/ci-cd.yml     # Lint, typecheck, test, build & Docker image verification
├── docker-compose.yml              # Postgres, Redis, API, Worker, Next.js PWA, Nginx
├── nginx/nginx.conf                # Reverse proxy with HTTPS-ready config & rate limiting
├── .env.example                    # All environment variables
├── backend/
│   ├── Dockerfile                  # Multi-stage non-root Node 22 Alpine image
│   ├── docker-entrypoint.sh        # Runs `prisma migrate deploy` before starting API
│   ├── prisma/                     # Schema + initial SQL migration
│   ├── src/
│   │   ├── app.ts / server.ts / worker.ts
│   │   ├── config/env.ts           # Zod-validated configuration
│   │   ├── routes/                 # health, webhook, simulator, scans, dashboard, reports
│   │   ├── services/               # gemini, profit.engine, whatsapp, delivery, message, scan, report, formatter
│   │   ├── queue/                  # BullMQ queues, processors, workers & daily cron
│   │   └── utils/                  # parseCost, phone, dates
│   └── tests/                      # Vitest + Supertest unit & webhook tests
└── frontend/
    ├── Dockerfile                  # Multi-stage Next.js standalone image
    ├── public/                     # PWA icons + service worker (sw.js)
    └── src/
        ├── app/                    # /, /scan, /simulator, /dashboard, /manifest.webmanifest, /api proxy
        ├── components/             # AppShell, PhoneGate, CameraCapture, ScanResultCard, WhatsAppText
        └── lib/                    # api client, INR formatters, client-side image compression
```

---

## Quick Start (Docker Compose)

1. **Create your `.env` file:**
   ```bash
   cp .env.example .env
   ```
   *(Optional)* Add your `GEMINI_API_KEY` from [Google AI Studio](https://aistudio.google.com/apikey) to enable real Gemini Vision analysis. Leave it blank to test immediately in Demo Mode.

2. **Start the entire stack:**
   ```bash
   docker compose up --build
   ```

3. **Open the app:**
   - **Web App / PWA:** http://localhost
   - **WhatsApp Simulator (Instant Demo):** http://localhost/simulator
   - **Live Camera Scanner:** http://localhost/scan
   - **Profit Dashboard:** http://localhost/dashboard
   - **Health Check:** http://localhost/health

---

## Instant Demo Flow (No Meta Approval Needed)

1. Open **http://localhost/simulator** and enter any 10-digit Indian mobile number (e.g. `9876543210`).
2. Tap the **paperclip** or **camera** icon to attach a product photo, keep the caption `Cost: 450`, and hit **Send**.
3. Within a few seconds, the BullMQ worker analyses the image and replies with:
   - Product details & quality score
   - Suggested selling price (₹), net profit, margin %, and **BUY & RESELL** / **SKIP** verdict
   - Ready-to-post Hinglish caption + hashtags + combo offer
4. Reply `SOLD 749` to book the sale, or `REPORT` to get today's profit summary.
5. Open **Dashboard** to see your KPIs, 7-day profit chart, and click **Send Daily Report** to test the automated summary immediately.

---

## Local Development (Without Docker)

Ensure PostgreSQL and Redis are running locally, then:

```bash
# 1. Backend
cd backend
npm install
npx prisma generate
npx prisma migrate deploy
npm run dev          # API + embedded BullMQ worker on http://localhost:4000

# 2. Frontend (in another terminal)
cd frontend
npm install
npm run dev          # Next.js PWA on http://localhost:3000
```

### Running Tests & Lint

```bash
# Backend
cd backend
npm run lint
npm run typecheck
npm test
npm run build

# Frontend
cd frontend
npm run lint
npm run typecheck
npm run build
```

---

## Connecting Live Meta WhatsApp Cloud API

1. **Expose over HTTPS:** Meta requires a valid HTTPS endpoint.
   - For local testing: `ngrok http 80` → gives `https://<id>.ngrok-free.app`.
   - For production: point your domain to your server, obtain Let's Encrypt certs, and uncomment the port `443` HTTPS server block in `nginx/nginx.conf`.
2. **Create a Meta Developer App:**
   - Go to [developers.facebook.com](https://developers.facebook.com) → **Create App** → **Business** → add **WhatsApp**.
   - Copy your **Temporary / Permanent Access Token**, **Phone Number ID**, and **App Secret** into `.env`:
     ```env
     WHATSAPP_TOKEN=EAAG...
     WHATSAPP_PHONE_NUMBER_ID=123456789012345
     WHATSAPP_APP_SECRET=your_meta_app_secret
     WHATSAPP_VERIFY_TOKEN=bazaarscan-verify-token
     ```
3. **Configure the Webhook in Meta Dashboard:**
   - **Callback URL:** `https://<your-domain>/webhook`
   - **Verify Token:** value of `WHATSAPP_VERIFY_TOKEN`
   - Click **Verify and Save**, then subscribe to the **`messages`** webhook field.
4. **Restart the stack:**
   ```bash
   docker compose up -d --force-recreate backend worker
   ```
5. Send a product photo with caption `Cost: 450` to your WhatsApp Business number!

---

## API & Observability Endpoints

| Endpoint | Method | Description |
|---|---|---|
| `/health` | `GET` | Deep health check (PostgreSQL, Redis, Gemini mode, WhatsApp status, queue depths) |
| `/health/live` | `GET` | Lightweight liveness probe |
| `/webhook` | `GET` / `POST` | Meta WhatsApp Cloud API verification & inbound webhook |
| `/api/simulator/messages` | `GET` / `POST` / `DELETE` | Built-in WhatsApp Simulator chat |
| `/api/scans` | `GET` / `POST` | Create & list PWA product scans |
| `/api/scans/:id/sold` | `POST` | Mark a scan as sold with realised price |
| `/api/dashboard/:phone` | `GET` | KPIs, 7-day trend, top categories, recent scans |
| `/api/reports/daily/:phone/send` | `POST` | Trigger today's profit summary for a number |
| `/api/reports/daily/run` | `POST` | Trigger daily reports for all active users (`x-admin-key` header) |
