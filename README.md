# PracharSetu — AI Creative Studio, Local Social Marketing & Verified Rewards SaaS

PracharSetu is a full-stack SaaS web application tailored for the Indian market combining:

1. **AI Creative Studio** — Business owners generate festival greetings, promotional graphics, captions, and drafts from admin-configured templates and occasions using server-side AI adapters with atomic token reservation.
2. **Location-Aware Social Marketing Network** — Businesses target campaigns across **All India**, **States**, **Districts**, or **Cities**, and public users browse a searchable, location-filtered promotional feed.
3. **Earn-While-Sharing Network** — Public users generate unique non-guessable tracked referral links, earn verified milestone rewards from single-level attributed likes and qualified active views, and request UPI/bank payouts through a server-authoritative wallet ledger.
4. **Super Admin Platform** — Administrators manage users, businesses, campaigns, reward approvals, withdrawal payouts, subscription plans, AI token pricing, templates/occasions, locations, fraud signals, reports, global platform rules, and an immutable audit log.

---

## Current Architecture & Storage Mode

- **Frontend (`client/`):** React 19, Vite, TypeScript, Tailwind CSS v4, Radix/shadcn-style UI components, Lucide icons, **Redux Toolkit (`@reduxjs/toolkit` + `react-redux`)**, React Router, Recharts, Zod, Sonner.
- **Backend (`server/`):** Node.js, Express, TypeScript, Zod validation, JWT access + `httpOnly` refresh cookie + CSRF protection, Multer upload validation, Helmet, CORS, rate limiting.
- **Data Store (Current):** Transactional in-memory store (`server/src/store/memoryStore.ts`) with deterministic keyed mutex locks (`runInTransaction`) and rollback support — **no external database installation required right now**. Services and entity contracts are structured cleanly for future MongoDB Atlas / Mongoose persistence.
- **Package Manager:** `npm` (separate `client/` and `server/` directories).

---

## Prerequisites

- **Node.js:** `v20.19+` or `v22+` (verified on `v22.12.0`)
- **npm:** `v10+` (verified on `11.6.2`)
- **Google Chrome** (optional, for Playwright end-to-end tests)

---

## Quick Start

### 1. Install Dependencies

```bash
npm install
npm run install:all
```

### 2. Configure Environment Files (Optional for Local Dev)

Copy the placeholder templates (never commit real secrets):

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Default development fallbacks let both `server` and `client` start immediately without external credentials.

### 3. Run Both Server & Vite Client

```bash
npm run dev
```

- **Vite Frontend:** `http://localhost:5175`
- **Express API:** `http://localhost:5050` (proxied cleanly via `/api` and `/uploads` in `client/vite.config.ts`)

---

## Demo Accounts (Pre-Seeded on Server Boot)

> **Note:** Seeded profiles, campaigns, creatives, and wallet figures are explicitly labelled demo data.

| Role | Email | Password | Pre-seeded Capabilities |
| :--- | :--- | :--- | :--- |
| **Public User** | `user@pracharsetu.in` | `Demo@1234` | Pune location, sample share link, ₹10 available + ₹10 pending rewards |
| **Business Owner 1** | `business@pracharsetu.in` | `Demo@1234` | *Kesar Heritage Mithai (Demo)*, Growth plan, 45 AI tokens, 2 active campaigns |
| **Business Owner 2** | `business2@pracharsetu.in` | `Demo@1234` | *Namma Silk Looms (Demo)*, 20 AI tokens, Bengaluru campaign |
| **Super Admin** | `admin@pracharsetu.in` | `Demo@1234` | Full platform governance, moderation, payouts, settings, audit logs |

One-click demo sign-in buttons are available on `/login`.

---

## Available Scripts

Run from the repository root (`e:\InfoYashoda\Social`):

| Script | Description |
| :--- | :--- |
| `npm run dev` | Start both Express API (`:5050`) and Vite React app (`:5175`) concurrently |
| `npm run dev:server` | Start Express API with `tsx watch` |
| `npm run dev:client` | Start Vite frontend dev server |
| `npm run build` | Build server TypeScript (`dist/`) and client production bundle |
| `npm run typecheck` | Type-check both `server` and `client` |
| `npm run lint` | Lint `server` and `client` with ESLint |
| `npm test` | Run Vitest suites across `server` and `client` |
| `npm run seed` | Run standalone seed script to generate demo SVG assets |
| `npm --prefix client run test:e2e` | Run Playwright end-to-end & mobile responsiveness tests |

---

## Implemented vs. Mocked / Pending External Credentials

### Implemented End-to-End (Server-Authoritative)
- **Authentication & RBAC:** JWT access tokens, `httpOnly` rotated refresh tokens, CSRF verification, `public` / `business` / `admin` role enforcement, suspension checks, account export & deactivation.
- **Location Targeting:** Normalized India → State → District → City catalog, dependent selectors, feed location filtering and ranking.
- **Business Profiles & Brand Assets:** Profile onboarding, ownership isolation, validated image uploads (`<= 5 MB`, PNG/JPEG/WebP/SVG).
- **Token & Subscription Ledger:** Configurable plans, rollover vs expiry policy disclosure, atomic token reservation, automatic release/refund on failed AI generation, concurrency-safe locking.
- **Campaigns & Budgets:** Allocation split preview (Reward Pool / Platform Fee / AI Ops), budget cap guards, pause/resume, unused pool refund ledger.
- **Social Feed, Referrals & Engagement Engine:** Search, pagination, unique authenticated likes + unlike reversal, daily deduplicated qualified active views (`>= 4s`, `>= 50%` visibility), bot/burst detection, single-level share link attribution with 7-day expiry, integer-paise milestone calculation.
- **Wallets & Withdrawals:** Distinct `estimated`, `pending_review`, `available`, `reserved`, `withdrawn`, and `rejected/reversed` balances; masked UPI/bank payout methods; concurrency-safe reservations; admin approval/rejection fund release.
- **Super Admin Console & Analytics:** Recharts analytics for all roles, campaign moderation, reward review, withdrawal processing, user/business controls, catalog CRUD, global settings, announcements, reports moderation, and immutable `AdminAuditLog`.

### Mocked / Sandbox Modes (Until External Credentials Are Supplied)
- **AI Generation (`AI_IMAGE_PROVIDER=mock`, `AI_TEXT_PROVIDER=mock`):** Generates clearly labelled `Development Mock AI` SVG promotional posters and structured marketing copy; video generation (`AI_VIDEO_PROVIDER=none`) stays explicitly disabled until a video provider is configured.
- **Payments & Payouts (`PAYMENT_PROVIDER=sandbox`):** Orders and payouts use labelled `simulated_paid` status rather than pretending real money settled. Razorpay HMAC payment & webhook signature verification + idempotency are implemented and activate when Razorpay keys are set.
- **Phone OTP (`OTP_PROVIDER=mock`):** Generates a 6-digit challenge with `devPreviewOtp` exposed only outside production.
- **Media Storage (`MEDIA_STORAGE_PROVIDER=local`):** Persists uploaded assets and generated SVGs under `server/uploads/` behind the `StorageAdapter` interface.
- **Database (`DATA_STORE_MODE=memory`):** Uses the transactional in-memory repository (`server/src/store/memoryStore.ts`) instead of MongoDB Atlas right now.

---

## Configuring External Providers for Production

1. **MongoDB Atlas (Future Persistence Adapter):** Create an M0+ cluster, whitelist deployment IPs, create a database user, set `MONGODB_URI`, and swap the store repository in `server/src/store/` to Mongoose models using replica-set `session.withTransaction()`.
2. **Cloudinary / S3 Storage:** Set `MEDIA_STORAGE_PROVIDER=cloudinary` along with `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` (or S3 bucket credentials) in `server/.env`.
3. **AI Providers:** Set `AI_IMAGE_PROVIDER` / `AI_TEXT_PROVIDER` to `openai` or `gemini` and provide `OPENAI_API_KEY` or `GEMINI_API_KEY` strictly in `server/.env` (never in `client/`).
4. **Razorpay:** Set `PAYMENT_PROVIDER=razorpay`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in `server/.env`, and point Razorpay webhooks to `POST /api/payments/webhooks/razorpay`.

---

## Folder Structure

```text
├── client/                  # Vite + React + TypeScript + Redux Toolkit frontend
│   ├── src/
│   │   ├── components/      # Reusable UI components & AppShell
│   │   ├── lib/             # API client (refresh + CSRF), formatting utilities
│   │   ├── pages/           # Public, Business Owner, and Super Admin views
│   │   ├── store/           # Redux Toolkit store and 9 feature slices
│   │   ├── tests/           # Vitest + React Testing Library tests
│   │   └── types/           # Shared TypeScript interfaces
│   ├── tests-e2e/           # Playwright E2E and mobile layout tests
│   └── vercel.json          # Vercel SPA rewrite configuration
├── server/                  # Express + TypeScript modular backend
│   ├── src/
│   │   ├── config/          # Zod-validated environment configuration
│   │   ├── middleware/      # Auth, RBAC, CSRF, Zod validation, rate limits, errors
│   │   ├── modules/         # auth, users, businesses, locations, templates, ai,
│   │   │                    # subscriptions, tokens, campaigns, posts, referrals,
│   │   │                    # engagements, rewards, wallets, withdrawals, payments,
│   │   │                    # notifications, moderation, analytics, admin, storage
│   │   ├── scripts/         # Seed script
│   │   ├── shared/          # Types, integer paise math, response & error helpers
│   │   └── store/           # Transactional in-memory store with keyed mutexes
│   └── tests/               # Supertest acceptance suite (#1 - #17)
├── docs/
│   └── API.md               # REST API route documentation
└── render.yaml              # Render Node web service blueprint
```

---

## API Documentation

See [docs/API.md](docs/API.md) for the complete REST endpoint reference.

---

## Legal & Compliance Note

Before launching with real money in India, obtain qualified legal and compliance review covering KYC/AML payout obligations, GST/TDS tax rules, RBI/payment-aggregator terms, consumer protection, and advertising regulations.


---

## Implemented Architecture & Latest Redesign Notes (No-DB Memory + Redux + Nano Banana 3)

1. **Database-Free Runtime (`DATA_STORE_MODE=memory` + Redux Toolkit):**
   - Server runs on a transactional in-memory repository (`server/src/store/memoryStore.ts`) seeded on startup (`server/src/scripts/seed.ts`).
   - Client runs Vite + React + TypeScript + Redux Toolkit (`client/src/store/`).
2. **Instagram-Style Individual Feed (`/feed`, `GET /api/posts`, `POST /api /posts/:postId/bookmark`):**
   - Displays each post with the individual creator's `@handle`, avatar, and city/location (`@rajesh.joshi`, `@meera.nair`, `@aarav.kulkarni`, or newly published creator handles), circular Occasion Stories tray, double-tap heart animation, bookmark toggle, and inline comments.
3. **Prompt-Free Occasion Studio & Nano Banana 3 (`/studio`, `/business/studio`, `/api/ai/generate`, `/api/ai/creatives/:id/publish`):**
   - Accessible to both individual users and business owners.
   - Select any occasion (`Diwali`, `Thank You`, `Birthday`, or custom) + greeting type (`Wishing`, `Thank You`, `Celebration`, `Showcase`) and generate immediately without typing a description.
   - Token costs: **25 Tokens** (Standard Image), **50 Tokens** (High Quality Image), **100 Tokens** (Short Video), **1 Token** (Caption).
   - Uses Nano Banana 3 live via `NANO_BANANA_API_KEY` / `GEMINI_API_KEY` when configured, and a clearly labelled SVG/motion preview adapter otherwise.
4. **Yogi UPI (YouPI-PG) Scan & Pay Validation & Admin Subscription Management (`/billing`, `/admin`, `/api/payments/validate-and-approve`, `/api/payments/webhooks/youpi`, `/api/subscriptions/:id/approve`, `/api/admin/subscriptions/:id`):**
   - **₹1 = 1 AI Token** (`Starter ₹199 = 199 Tokens`, `Growth ₹499 = 499 Tokens`, `Creator Pro ₹999 = 999 Tokens`, plus custom top-ups `>= ₹1`).
   - Selecting any package or custom top-up generates a live NPCI `upi://pay?...` dynamic intent URI + scannable QR PNG (`qrcode` / live `YOUPI_API_URL` if configured).
   - Unverified `sandbox` auto-crediting is blocked (`YOGI_UPI_SCAN_REQUIRED`); submitting a single-use UTR validates the exact order amount and queues `pending_approval` with **0 premature tokens** until approved in the Admin **Subscriptions** tab or via signed YouPI-PG webhook (`x-youpi-signature`).
   - Super Admin **Subscriptions** tab manages Yogi UPI Merchant VPA/Name settings, pending UTR payment approvals, subscription lifecycles (`+30 Days`, `Expire`, `Cancel`), and subscription plans (`Create`, `Enable/Disable`).
5. **Local Commands:**
   - `npm run dev` (starts server on `:5050` and Vite client on `:5175`)
   - `npm run typecheck`, `npm run lint`, `npm run build`, `npm test`
   - `npm --prefix client run test:e2e`
