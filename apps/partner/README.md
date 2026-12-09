# Autowra Partner Mobile App (`@autowra/partner`)

Field specialist companion application for washing partners to complete digital KYC, toggle online duty with GPS coordinates, accept dispatch offers, capture mandatory before/after wash photos, and monitor commission earnings ledger and payouts.

Built with **Expo SDK 58**, **React Native 0.88**, **Expo Router**, **expo-location**, **expo-image-picker**, and **TypeScript**.

## Key Screens (`src/app/`)

- `(auth)/login.tsx` — Partner phone + OTP authentication and 1-tap seeded specialist login (`+919000000002` / OTP `123456`)
- `(tabs)/index.tsx` — Duty Console with KYC verification banner, online/offline switch (`expo-location` GPS sync), live job offer countdowns with Accept/Reject controls, job scope filters (`All`, `Offers`, `Today`, `Active`, `Completed`), and notifications modal
- `onboarding/kyc.tsx` — Partner registration, skill & service-area selection, UPI/bank+IFSC payout configuration, KYC document uploads (`AADHAAR`, `PAN`, `DRIVING_LICENSE`, `PROFILE_PHOTO`, `BANK_PROOF`), and application submission
- `job/[id].tsx` — Job execution console with Google Maps navigation, customer contact CTA, step transitions (`TRAVELLING` → `ARRIVED` → `IN_PROGRESS` → `COMPLETED`), camera/gallery `BEFORE` & `AFTER` photo uploads, payout breakdown, and issue reporting
- `(tabs)/earnings.tsx` — Today/week/month/lifetime earnings summary, pending vs. paid settlements, ledger credit/debit stream, and payout history
- `(tabs)/profile.tsx` — Partner ratings, assigned areas, safety checklist toggle, support tickets desk, and sign out

## Running Locally

1. Ensure the backend API is running on port `4000` (`npm run backend:dev`) and shared packages are built (`npm run build:packages`).
2. Start Expo from the root or `apps/partner`:

```bash
# From repo root
npm run partner:start

# Or inside apps/partner
cd apps/partner
npx expo start
npx expo start --android
npx expo start --web
```

### API Host Resolution

[`src/lib/api.ts`](./src/lib/api.ts) reads `EXPO_PUBLIC_API_URL` (default `http://localhost:4000/api/v1`) and automatically maps `localhost` to Expo's LAN debugger host (`hostUri`) on devices or `10.0.2.2` on Android Emulators.

## Verification

```bash
cd apps/partner
npm run typecheck
npx eslint src
```
