# Autowra Customer Mobile App (`@autowra/customer`)

React Native mobile application for customers to register vehicles, browse wash services, book time slots, pay via Razorpay/UPI/Cards/Cash, purchase subscription wash passes, and track live service execution.

Built with **Expo SDK 58**, **React Native 0.88**, **Expo Router**, **Zustand**, and **TypeScript**.

## Key Screens (`src/app/`)

- `(auth)/login.tsx` — Phone + OTP authentication and 1-tap seeded customer dev login (`+919000000003` / OTP `123456`)
- `(tabs)/index.tsx` — Home screen with address selector, vehicle switcher, search, categories, offers, upcoming booking card, service details modal, and notifications modal
- `(tabs)/bookings.tsx` — Active, upcoming, pending payment, completed, and cancelled booking lists
- `(tabs)/subscriptions.tsx` — Multi-wash pass plans and active customer subscriptions
- `(tabs)/profile.tsx` — Edit profile, multi-vehicle & GPS-assisted address management, payment history, support tickets, legal sheets, and account deletion request
- `booking/` — Guided booking wizard: `service-select.tsx` → `addons.tsx` → `slot-picker.tsx` → `review.tsx` → `payment.tsx` → `success.tsx`
- `track/[id].tsx` — Live status timeline polling, assigned partner info, HTML invoice preview, before/after wash photos, reschedule/cancel modals, reviews, and booking issue tickets

## Running Locally

1. Ensure the backend API is running on port `4000` (`npm run backend:dev`) and shared packages are built (`npm run build:packages`).
2. Start Expo from the root or `apps/customer`:

```bash
# From repo root
npm run customer:start

# Or inside apps/customer
cd apps/customer
npx expo start
npx expo start --web
npm run android
```

### API Host Resolution

[`src/lib/api.ts`](./src/lib/api.ts) reads `EXPO_PUBLIC_API_URL` (default `http://localhost:4000/api/v1`) and automatically resolves `localhost` for non-web targets:
- **Physical device (Expo Go):** Uses the LAN IP from `Constants.expoConfig.hostUri`. Ensure port `4000` is reachable over your local Wi-Fi/firewall.
- **Android Emulator:** Falls back to `10.0.2.2`.
- **Web / iOS Simulator:** Uses `http://localhost:4000/api/v1`.

## Verification

```bash
cd apps/customer
npm run typecheck
npx eslint src
```
