# Autowra Backend API (`@autowra/backend`)

Shared REST & WebSocket API for Autowra, built with **NestJS 12**, **Prisma ORM 6.19**, **PostgreSQL**, and **Socket.IO**.

## Key Endpoints & Infrastructure

- **Base API Prefix:** `/api/v1`
- **Health Probe:** `GET /health` (public database connectivity check excluded from `/api/v1` prefix)
- **OpenAPI / Swagger UI:** `GET /api/docs` (enabled when `NODE_ENV !== 'production'`)
- **Modules (`src/modules/`):**
  - `auth` — Phone OTP login/verification, JWT access/refresh rotation, admin login, session revocation
  - `catalog` — Categories, vehicle-size pricing catalog, service areas, serviceability checks, capacity slots
  - `customers` — Profile management, account deletion requests, multi-vehicle & geo-coded address CRUD
  - `pricing` & `coupons` — Integer minor-unit (`paise`) server quotes and coupon redemption validation
  - `bookings` — Idempotent booking creation, serializable slot reservations, status state machine, HTML invoice generation, non-blocking partner auto-assignment
  - `payments` — Payment order creation, signature verification, webhook ingestion, admin refunds, development mock simulator (`dev/simulate`)
  - `partner` & `assignment` — KYC registration & private doc upload, online/offline GPS updates, offer expiry cron (`@nestjs/schedule`), job lifecycle (`TRAVELLING` → `ARRIVED` → `IN_PROGRESS` → `COMPLETED`), before/after photo upload
  - `finance` — Commission rules, partner ledger credits/debits, payout batch creation & settlement
  - `subscriptions`, `engagement` (reviews & support tickets), `notifications`, `realtime` (role/booking-scoped Socket.IO gateway), `settings`, `storage`, `audit`, `admin`

## Database & Environment Setup

Prisma CLI reads `backend/.env` when run inside the `backend` workspace, so verify both root `.env` and `backend/.env` contain valid `DATABASE_URL` and `DIRECT_URL` values:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/autowra_dev?schema=public"
DIRECT_URL="postgresql://postgres:postgres@localhost:5432/autowra_dev?schema=public"
```

## Scripts

Run from `backend/` (or use `--workspace @autowra/backend` from the repo root):

```bash
# Generate Prisma Client & build dist/
npm run build

# Start development server with watch mode (:4000)
npm run start:dev

# Start compiled server
npm run start:prod

# Database operations
npm run prisma:generate
npm run prisma:deploy        # Apply committed migrations
npm run prisma:migrate       # Create/apply new dev migrations
npm run prisma:seed          # Seed catalog, slots, coupons & dev users
npm run prisma:studio        # Inspect tables in Prisma Studio

# Verification
npm run typecheck
npm run lint
npm test                     # Unit test suite (jest.config.js)
npm run test:e2e             # Full PostgreSQL marketplace E2E flow (jest.e2e.config.js)
```

> **Note:** `npm run test:e2e` invokes Node with `--experimental-vm-modules` to support NestJS 12 ESM dependencies under Jest 30, and cleans up E2E test bookings/tickets/OTP challenges automatically after execution.
