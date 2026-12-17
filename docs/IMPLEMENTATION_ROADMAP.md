# StockPilot — Implementation Roadmap

Priorities:
- **P0:** Critical launch blockers (must be resolved before any live customer use).
- **P1:** Important production requirements.
- **P2:** High-value improvements.
- **P3:** Post-launch enhancements.

---

## Phase 1 — Live Supabase Backend (P0)
- Fix ESLint baseline errors (5 errors, 1 warning).
- Configure `.env.local` with Supabase project credentials and create service-role server helper (`SUPABASE_SERVICE_ROLE_KEY`).
- Apply & verify migrations `0001`, `0002`, `0003` on development Supabase; tighten `subscriptions` RLS so owners cannot self-upgrade.
- Implement Next.js session verification (`proxy.ts` / server helpers), logout, and password recovery (`/forgot-password`, `/reset-password`).
- Connect `/onboarding` to `bootstrap_business` RPC.
- Replace `localStorage` persistence in `StoreProvider` with live Supabase queries and atomic RPC calls (`create_sale_atomic`, `void_sale_atomic`, `receive_purchase_atomic`, `adjust_stock_atomic`), isolating preview mode cleanly.

## Phase 2 — Financial Integrity & Inventory Hardening (P0)
- Fix `create_sale_atomic` bug where `p_payment_status = 'paid'` with default `p_amount_paid_kobo = 0` skips inserting a `payments` row.
- Enforce server-side product pricing in `create_sale_atomic` (remove blind trust of client `unit_price_kobo`).
- Implement `product_variants` support across DB RPCs, `StoreProvider`, Inventory UI, Purchases, and POS.
- Add partial purchase receipt support and purchase detail page (`/purchases/[id]`).
- Add customer payment RPC / atomic recording + customer detail page (`/customers/[id]`).
- Harden CSV parser (`src/lib/csv.ts`) for RFC-4180 quoted values and duplicate SKU detection.
- Write concurrency, idempotency, WAC, and reversal tests.

## Phase 3 — Payments & Subscription Infrastructure (P0)
- Add migration for `expired` subscription status, `webhook_events` (idempotency), and `subscription_payments` history.
- Secure `POST /api/paystack/initialize` with auth + owner role verification.
- Complete `POST /api/paystack/webhook` with idempotent event processing (`charge.success`, `subscription.create`, `subscription.disable`, `invoice.payment_failed`).
- Implement server-side Paystack transaction verification (`/api/paystack/verify` or callback handler) + payment success/failure UI.
- Enforce server-side plan limits from `src/lib/plans.ts` (`maxProducts`, `maxStaff`, feature gates).

## Phase 4 — Staff, Privacy & Account Management (P0 / P1)
- Implement real staff invitations via Supabase Auth (`inviteUserByEmail` via service-role API route) and `business_members` management (invite, cancel, disable/remove, role update).
- Enforce RBAC (`owner`, `cashier`, `stock_manager`) on server actions, API routes, and UI.
- Implement `/privacy` (NDPA-aligned), `/terms`, `/contact`, `/help` (P1).
- Expand `/settings` with personal profile, security/password change, authorized business data export, and account/business deletion request workflow.

## Phase 5 — Automated Testing & Security Verification (P0)
- Expand Vitest unit tests (money, costing, CSV, validators, plan limits).
- Add integration tests for Supabase RPCs, RLS cross-tenant isolation, and Paystack webhooks.
- Set up Playwright and implement all 16 E2E scenarios (A–P).
- Run security & performance tests.

## Phase 6 — Production Deployment (P0)
- Provision production Supabase & Vercel environment variables.
- Configure custom domain, SSL, Paystack live keys & webhook URL.
- Add error monitoring and sanitized operational logging.
- Verify backups/restoration and run production smoke tests.

## Phase 7 — Controlled Pilot Launch (P1)
- Onboard 5 Nigerian cosmetics & beauty-supply retailers.
- Track usage, defects, and pricing validation (₦3,500 / ₦5,500 / ₦7,000).

## Backlog (P2 / P3 — Post-Launch)
- P2: Expiry/batch tracking, reorder recommendations, keyboard POS shortcuts, barcode scanner hardware, offline POS sync.
- P3: Multi-branch management, automated WhatsApp summaries, AI inventory insights.
