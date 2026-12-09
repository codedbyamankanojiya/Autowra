# Autowra Admin Web Dashboard (`@autowra/admin`)

Operations and administration portal for the Autowra marketplace, built with **Next.js 16 (App Router + Turbopack)**, **React 19**, and **Tailwind CSS v4**.

## Routes & Capabilities

| Route | Purpose |
| :--- | :--- |
| `/login` | Admin credential sign-in (`admin@autowra.in` / `Admin@12345` in seeded dev) |
| `/dashboard` | Revenue, bookings breakdown, completion rates, and partner online/pending counts |
| `/bookings` | Search/filter bookings, view status timeline & wash photos, download HTML invoices, assign partners, cancel bookings |
| `/partners` | Review partner applications, preview/download private KYC documents, approve/reject/suspend/reactivate partners |
| `/customers` | Customer directory, profile/vehicle/address drawer, booking/ticket history, account activation/deactivation |
| `/services` | Service categories, car/bike services with vehicle-size pricing matrix, and service add-ons |
| `/areas` | Service areas, geocoordinates/radius coverage, PIN codes, and bulk IST availability slot generator |
| `/coupons` | Promo coupon CRUD (`FLAT` paise / `PERCENTAGE` discounts) and wash subscription plans |
| `/finance` | Payment capture status, admin refund issuance, partner ledger entries, payouts settlement, and revenue/partner reports |
| `/support` | Customer/partner support tickets with status transitions, admin replies, and customer reviews |
| `/settings` | Platform tax %, commission %, cancellation/reschedule windows, concurrent job cap, and support contact settings |
| `/team` | Admin staff accounts and audit log trail |

## Environment Configuration

Configure `NEXT_PUBLIC_API_URL` in root `.env` or `apps/admin/.env.local` (defaults to `http://localhost:4000/api/v1` in [`lib/api.ts`](./lib/api.ts)):

```env
NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
```

## Running & Building

Ensure shared packages (`npm run build:packages`) and the backend API (`npm run backend:dev` on `:4000`) are running first.

From the repository root:

```bash
# Development server on http://localhost:3000
npm run admin:dev

# Typecheck & Lint
npm run typecheck --workspace @autowra/admin
npm run lint --workspace @autowra/admin
```

From `apps/admin` (recommended for production builds on Windows so Turbopack compiles Tailwind CSS v4 properly):

```bash
cd apps/admin
npm run build
npm run start
```
