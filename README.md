<p align="center">
  <img src="./apps/admin/public/Autowra.png" alt="Autowra Logo" width="160" height="160" style="border-radius: 50%;" />
</p>

<h1 align="center">Autowra</h1>

<p align="center">
  <strong>On-Demand Doorstep Vehicle Wash & Detailing Marketplace</strong>
</p>

<p align="center">
  <a href="https://github.com/codedbyamankanojiya"><img src="https://img.shields.io/badge/Author-codedbyamankanojiya-black?style=for-the-badge&logo=github" alt="Author"></a>
  <img src="https://img.shields.io/badge/Node.js-%3E%3D20.19-green?style=for-the-badge&logo=node.js" alt="Node Version">
  <img src="https://img.shields.io/badge/React%20Native-0.88-61DAFB?style=for-the-badge&logo=react" alt="React Native">
  <img src="https://img.shields.io/badge/Expo-SDK%2058-000020?style=for-the-badge&logo=expo" alt="Expo">
  <img src="https://img.shields.io/badge/NestJS-12-E0234E?style=for-the-badge&logo=nestjs" alt="NestJS">
  <img src="https://img.shields.io/badge/Next.js-16.4-000000?style=for-the-badge&logo=next.js" alt="Next.js">
  <img src="https://img.shields.io/badge/Prisma-6.19-2D3748?style=for-the-badge&logo=prisma" alt="Prisma">
  <img src="https://img.shields.io/badge/PostgreSQL-16%2B-4169E1?style=for-the-badge&logo=postgresql" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/TypeScript-Strict-blue?style=for-the-badge&logo=typescript" alt="TypeScript">
</p>

---

## Overview

**Autowra** is a full-stack marketplace monorepo built for on-demand doorstep car and bike washing, cleaning, and detailing. It connects **Customers** booking washes at their home or office, **Service Partners** fulfilling doorstep jobs with live status updates and before/after photo evidence, and **Operations Admins** managing dispatch, KYC verification, catalog pricing, payouts, and customer support.

All clients share TypeScript contracts, Zod validation schemas, brand tokens, and a typed HTTP client inside a single **npm workspace monorepo** backed by **NestJS 12**, **Prisma 6.19**, and **PostgreSQL**.

---

## System Architecture

```
                               ┌────────────────────────────────┐
                               │   Autowra PostgreSQL Database  │
                               │   (Prisma ORM + Migrations)    │
                               └───────────────▲────────────────┘
                                               │
                               ┌───────────────┴────────────────┐
                               │     Shared NestJS API Engine   │
                               │  Auth · Pricing · Bookings ·   │
                               │  Ledgers · WebSockets · Files  │
                               └─────────▲──────▲──────▲────────┘
                                         │      │      │
               ┌─────────────────────────┘      │      └─────────────────────────┐
               │                                │                                │
┌──────────────┴───────────────┐ ┌──────────────┴───────────────┐ ┌──────────────┴───────────────┐
│     Customer Mobile App      │ │      Partner Mobile App      │ │     Admin Web Dashboard      │
│   (Expo / React Native)      │ │    (Expo / React Native)     │ │    (Next.js 16 App Router)   │
│ Browse · Book · Pay · Track  │ │ KYC · Dispatch · Wash · Earn │ │  Ops · Dispatch · KYC · Pay  │
└──────────────────────────────┘ └──────────────────────────────┘ └──────────────────────────────┘
```

### Monorepo Structure

```
Autowra/
├── apps/
│   ├── customer/            # Customer mobile app (Expo SDK 58, Expo Router) — see apps/customer/README.md
│   ├── partner/             # Partner companion mobile app (Expo SDK 58, Expo Router) — see apps/partner/README.md
│   └── admin/               # Operations & admin web dashboard (Next.js 16, Tailwind CSS v4) — see apps/admin/README.md
│
├── packages/
│   ├── config/              # Brand tokens, theme palette & operational defaults
│   ├── shared-types/        # Shared domain enums, DTO interfaces & minor-unit currency helpers
│   ├── validation/          # Zod schemas enforced in both NestJS API and frontend forms
│   └── api-client/          # Typed HTTP client with automatic refresh-token retry
│
├── backend/                 # NestJS 12 API, Prisma schema, migrations, seeds & tests — see backend/README.md
│   ├── prisma/              # Schema, SQL migrations & seed.ts
│   ├── src/                 # Modular API controllers, services & WebSocket gateway
│   └── test/                # Jest E2E marketplace suite & unit test mocks
│
├── .env.example             # Environment variable template
└── package.json             # Root npm workspace scripts
```

---

## Component Guides

- **[Backend API (`backend/README.md`)](./backend/README.md)** — NestJS modules, `/health` & `/api/docs`, Prisma migrations, seeds, unit & E2E tests.
- **[Admin Web Dashboard (`apps/admin/README.md`)](./apps/admin/README.md)** — Next.js 16 App Router operations panel, routes, and production builds.
- **[Customer App (`apps/customer/README.md`)](./apps/customer/README.md)** — Booking flow, vehicle/address management, wash passes, checkout, and tracking.
- **[Partner App (`apps/partner/README.md`)](./apps/partner/README.md)** — Partner KYC onboarding, live offers, GPS duty toggle, before/after wash photos, and earnings.

---

## Core Engineering Rules

1. **Integer Minor Units (Paise) for Money:** All prices, coupons, taxes, refunds, and payouts are stored as integers (`1 INR = 100 paise`) to eliminate floating-point rounding drift.
2. **Backend-Authoritative Pricing & Transitions:** Clients send selections (`serviceId`, `vehicleId`, `addonIds`, `couponCode`, `subscriptionId`), and the backend computes all totals and enforces booking state transitions (`assertTransition`).
3. **Strict Separation of Booking vs. Payment State:** Booking status (`PENDING_PAYMENT`, `CONFIRMED`, `ASSIGNED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`) is tracked separately from payment settlement (`PENDING`, `CAPTURED`, `FAILED`, `REFUNDED`).
4. **Idempotency & Concurrency Control:** Booking creation, slot reservations (serializable Prisma transactions), and payment webhook processing prevent duplicate charges or slot double-booking.
5. **No Client-Bundled Secrets:** Only non-sensitive `EXPO_PUBLIC_*` / `NEXT_PUBLIC_*` settings are exposed to frontends; database credentials and secrets stay server-side.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Monorepo** | npm Workspaces, TypeScript 5.9, ESLint 9 |
| **Mobile Frontends** | React Native 0.88, Expo SDK 58, Expo Router, React Hook Form, Zustand, TanStack Query 5 |
| **Web Admin** | Next.js 16.4 (App Router + Turbopack), React 19, Tailwind CSS v4, Lucide Icons |
| **Backend API** | NestJS 12, Express, Socket.IO (`@nestjs/websockets`), Helmet, Throttler, Schedule |
| **Database & ORM** | PostgreSQL 16+ (verified on PostgreSQL 18), Prisma ORM 6.19 |
| **Validation** | Zod 4 |
| **Payments** | Razorpay Adapter + Development Mock Payment Provider (`PAYMENT_PROVIDER=mock`) |
| **Storage & Media** | AWS S3 SDK + Local Filesystem Driver (`STORAGE_DRIVER=local`) |

---

## Prerequisites

- **Node.js**: `>=20.19.0` (verified with Node `v24.15.0`)
- **npm**: `v10+`
- **PostgreSQL**: `16+` running locally (default port `5432`) with a database such as `autowra_dev`
- **Expo Go / Android Emulator / iOS Simulator**: For testing mobile clients on devices or emulators

---

## Quick Start Guide

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/codedbyamankanojiya/Autowra.git
cd Autowra
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to **both** the repository root `.env` (used by Expo/Admin) and `backend/.env` (loaded directly by Prisma CLI and backend scripts when running inside `backend/`):

**Windows (PowerShell):**
```powershell
Copy-Item .env.example .env
Copy-Item .env.example backend\.env
```

**macOS / Linux:**
```bash
cp .env.example .env && cp .env.example backend/.env
```

Verify PostgreSQL credentials in **both** `.env` and `backend/.env`:
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/autowra_dev?schema=public"
DIRECT_URL="postgresql://postgres:postgres@localhost:5432/autowra_dev?schema=public"
```

Default `.env.example` settings run cleanly in local development with zero third-party API keys:
- `PAYMENT_PROVIDER=mock` — Simulated gateway checkout (`dev/simulate`) for testing payments safely.
- `SMS_PROVIDER=console` & `EMAIL_PROVIDER=console` — Logs OTPs and email alerts to the backend console.
- `STORAGE_DRIVER=local` — Stores uploaded KYC documents and job photos in `backend/storage/`.
- `DEV_AUTH_ENABLED=true` & `DEV_AUTH_OTP=123456` — Allows fixed development OTP sign-in when `NODE_ENV=development`.

### 3. Build Shared Packages, Migrate & Seed the Database

```bash
# Build @autowra/shared-types, @autowra/validation, @autowra/config, and @autowra/api-client
npm run build:packages

# Generate Prisma Client & apply database migrations
npm run db:generate
npm run prisma:deploy --workspace @autowra/backend

# Seed service categories, 14 services, 5 areas, 420 slots, 3 plans, 3 coupons, and test accounts
npm run db:seed
```

> **Note:** On a brand-new local database you can use `npm run prisma:deploy --workspace @autowra/backend` to apply the committed migrations cleanly, or `npm run db:migrate` during schema development.

### 4. Run All Services Locally

Open separate terminals from the repository root:

**Terminal 1 — Backend API (`http://localhost:4000`):**
```bash
npm run backend:dev
```
- **API Base:** `http://localhost:4000/api/v1`
- **Health Check:** `http://localhost:4000/health`
- **Swagger UI:** `http://localhost:4000/api/docs`

**Terminal 2 — Admin Web Dashboard (`http://localhost:3000`):**
```bash
npm run admin:dev
```
- Open `http://localhost:3000` in your browser and sign in at `/login`.

**Terminal 3 — Customer Mobile App (Expo):**
```bash
npm run customer:start
```
- Press `a` (Android Emulator), `i` (iOS Simulator), `w` (Web), or scan the QR code in **Expo Go**.

**Terminal 4 — Partner Mobile App (Expo):**
```bash
npm run partner:start
```
- Both Expo apps automatically rewrite `localhost` to `10.0.2.2` on Android Emulators and to Expo's LAN debugger host IP (`hostUri`) on physical devices. If testing on a physical phone, ensure your machine's firewall permits inbound TCP on port `4000`.

---

## Development Seed Accounts & Promo Codes

`npm run db:seed` provisions ready-to-test accounts across all three roles:

| Role | Identifier | Credential / OTP | Notes |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin@autowra.in` | `Admin@12345` | Sign in on Admin Dashboard (`http://localhost:3000/login`) |
| **Approved Partner** | `+919000000002` | OTP: `123456` | Approved KYC (`Ravi Kumar`), linked service areas & docs |
| **Customer** | `+919000000003` | OTP: `123456` | Preloaded saved vehicle & Bengaluru address (`560034`) |

Seeded coupons in `autowra_dev`:
- `WELCOME150`: Flat ₹150 off (`15000` paise) on first booking >= ₹499
- `SHINE20`: 20% off up to ₹300 on orders >= ₹899
- `BIKECARE100`: Flat ₹100 off (`10000` paise) on bike services >= ₹199

---

## Verification & Workspace Scripts Reference

| Command | Description |
| :--- | :--- |
| `npm run build:packages` | Compiles all four shared packages in `packages/*` |
| `npm run typecheck:packages` | Typechecks the four shared library packages |
| `npm run typecheck` | Typechecks all 8 workspaces (`admin`, `customer`, `partner`, `backend`, `packages/*`) |
| `npm run lint` | Runs ESLint across workspaces that define a `lint` script |
| `npm run backend:dev` | Starts NestJS API in watch mode on `:4000` |
| `npm run backend:build` | Generates Prisma client and compiles `backend/dist` |
| `npm run db:generate` | Generates Prisma Client (`@prisma/client`) |
| `npm run db:migrate` | Runs interactive `prisma migrate dev` for schema changes |
| `npm run prisma:deploy --workspace @autowra/backend` | Applies pending Prisma migrations non-interactively |
| `npm run db:seed` | Seeds catalog, areas, slots, plans, coupons, and demo accounts |
| `npm run db:reset` | Resets local PostgreSQL database and reapplies migrations (`--force`) |
| `npm test` | Runs Jest unit tests in `backend` |
| `npm run test:e2e` | Runs the full PostgreSQL-backed NestJS marketplace E2E suite |
| `npm run admin:dev` | Starts Next.js Admin Dashboard dev server on `:3000` |
| `npm run customer:start` | Starts Expo Metro bundler for Customer App |
| `npm run partner:start` | Starts Expo Metro bundler for Partner App |

> **Windows Admin Build Note:** On Windows, run production admin builds directly from `apps/admin` (`cd apps/admin && npm run build`) so Turbopack resolves Tailwind CSS v4 cleanly.

---

## Production Checklist

Before deploying outside local development:
- Set `NODE_ENV=production` and `DEV_AUTH_ENABLED=false`.
- Configure strong random secrets for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `DATA_ENCRYPTION_KEY`.
- Switch `PAYMENT_PROVIDER=razorpay` with live `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`.
- Switch `STORAGE_DRIVER=s3` with object storage credentials, configure production SMS/SMTP/Expo push tokens, set `GOOGLE_MAPS_API_KEY` / `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`, and point `DATABASE_URL` / `DIRECT_URL` to managed PostgreSQL.

---

## Author & License

**Aman Kanojiya** — [@codedbyamankanojiya](https://github.com/codedbyamankanojiya)

Licensed under the [MIT License](./LICENSE).
