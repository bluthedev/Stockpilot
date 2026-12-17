# StockPilot — Project Audit (Phase 0)

**Audit Date:** 2026-12-17  
**Repository:** `c:\Users\bless\OneDrive\Desktop\Stockpilot`  
**Stack:** Next.js `16.5.2` (App Router, Turbopack), React `19.3.1`, TypeScript `^5`, Tailwind CSS `4.3.3`, Supabase (`@supabase/ssr`, `@supabase/supabase-js`), Zod `^4.6.7`, Recharts `^3.11.3`, Lucide React, Sonner, Vitest `5.1.2`.

---

## 1. Baseline Verification Results

| Check | Command | Result | Notes |
|---|---|---|---|
| TypeScript | `npx.cmd tsc --noEmit` | **PASS** (exit 0) | No type errors. |
| Unit Tests | `npx.cmd vitest run` | **PASS** (exit 0) | 3 test files, 9 tests passing (`money.test.ts`, `costing.test.ts`, `validators.test.ts`). |
| Production Build | `npm.cmd run build` | **PASS** (exit 0) | 26 build entries compiled and generated. |
| ESLint | `npm.cmd run lint` | **FAIL** (exit 1) | 5 errors (`react-hooks/set-state-in-effect` x4, `react-hooks/immutability` x1), 1 warning (`@typescript-eslint/no-unused-vars`). |
| Environment Files | `Test-Path .env.local` / `.env` | **MISSING** | Only `.env.example` exists; no live Supabase or Paystack keys configured. |

---

## 2. Discrepancies Between Historical Report & Actual Repository

1. **Database Table Count:** The historical report claimed **17 tables**. `supabase/migrations/0001_initial_schema.sql` actually defines **19 tables**:
   `profiles`, `businesses`, `business_members`, `branches`, `categories`, `products`, `product_variants`, `suppliers`, `customers`, `purchases`, `purchase_items`, `sales`, `sale_items`, `payments`, `stock_movements`, `expenses`, `notifications`, `subscriptions`, `audit_logs`.
2. **Route Count:** `next build` outputs 26 entries, which includes `/_not-found` and `/icon.svg`. Actual application routes total **24** (21 page routes + 2 API routes + `/`).
3. **ESLint Status:** Currently failing with 5 React 19 / Next 16 ESLint rule errors and 1 unused variable warning.

---

## 3. Feature Status Classification

### A. Fully Functional (in Preview / Client-Side Mode)
- Integer kobo currency math & Naira formatting (`src/lib/money.ts`).
- Deterministic WAC, gross profit, margin %, and operating profit helpers (`src/lib/costing.ts`).
- Zod input schemas (`src/lib/validators/index.ts`).
- Landing page (`/`), AppShell responsive navigation (`src/components/layout/app-shell.tsx`), and UI primitives (`src/components/ui/*`).
- Client-side receipt rendering, PNG canvas export, print layout, and WhatsApp share link (`/sales/[id]`).

### B. Preview-Only Features (Backed by `localStorage`, Not Supabase)
All business data operations currently run exclusively in `StoreProvider` (`src/components/providers/store-provider.tsx`) using `localStorage` (`stockpilot_demo_state_v1`) and `src/lib/demo-seed.ts`:
- Dashboard KPIs & Recharts chart (`/dashboard`)
- Inventory list, add product, CSV import, quick stock adjustment (`/inventory`)
- Product detail & stock movement ledger (`/inventory/[id]`)
- POS checkout, SKU scan, cash tender change calculator (`/pos`)
- Sales history & sale voiding (`/sales`, `/sales/[id]`)
- Purchases & stock receiving (`/purchases`)
- Suppliers (`/suppliers`)
- Customers & credit payment recording (`/customers`)
- Operating expenses (`/expenses`)
- Profit & sales reports + CSV export (`/reports`)
- Low-stock & unpaid balance alerts (`/alerts`)
- Audit logs (`/settings/audit-logs`)
- Business settings & JSON export (`/settings`)

### C. Partially Implemented Features
- **Authentication (`/login`, `/signup`):** Calls Supabase Auth only when `isSupabaseConfigured()` is true; otherwise bypasses auth into Preview Mode. Missing logout, password recovery, and server-side session enforcement.
- **Onboarding (`/onboarding`):** Updates `localStorage` only; does not call `bootstrap_business` RPC.
- **Paystack Billing (`/settings/billing`, `/api/paystack/initialize`, `/api/paystack/webhook`):**
  - `initialize` calls Paystack API when `PAYSTACK_SECRET_KEY` is set, but lacks auth/ownership checks and does not persist payment attempts.
  - `webhook` verifies HMAC-SHA512 signature, then returns `{ received: true }` without updating `subscriptions` or recording events.
  - `billing` page falls back to `setPlan(planId)` in `localStorage`.

### D. Broken, Mocked, or Incomplete Features
- **Staff Management (`/settings/staff`):** Uses hardcoded local `useState` mock array; invitations do not persist or send Supabase Auth emails.
- **Product Variants:** `product_variants` table exists in SQL, but has no UI, no `StoreProvider` support, and is ignored by all 5 PostgreSQL RPCs.
- **Plan Limit Enforcement:** `src/lib/plans.ts` defines `maxProducts` and `maxStaff`, but nothing enforces them.
- **Route Protection:** No `middleware.ts` / `proxy.ts` or server-side auth guards.
- **Missing Essential Pages:** Password recovery, Privacy Policy (`/privacy`), Terms of Service (`/terms`), Support/Contact, Help docs, Personal profile/security & account deletion, Purchase detail (`/purchases/[id]`), Customer detail (`/customers/[id]`), Payment callback pages.

---

## 4. Database, Auth, Security & Testing Summary

- **Database Status:** 3 SQL migrations exist (`0001_initial_schema.sql`, `0002_rls_policies.sql`, `0003_rpc_transactions.sql`). Not yet verified against a live Supabase instance. Several RPC bugs identified (see `docs/KNOWN_ISSUES.md`).
- **Authentication Status:** Client-only `signInWithPassword` and `signUp`; no middleware, no server-side session verification, no logout, no password reset.
- **Security Concerns (Critical / High):**
  1. Zero server-side route protection or tenant isolation in Next.js routes.
  2. Client-side role switcher in `AppShell` and `/settings/staff` allows trivial role escalation in preview mode.
  3. `/api/paystack/initialize` has no auth or business ownership check.
  4. `create_sale_atomic` trusts client-supplied `unit_price_kobo`.
  5. `subscriptions` RLS allows `OWNER` `FOR ALL`, meaning an owner could theoretically mutate their own subscription row via Supabase client if not restricted to `SELECT` + service-role writes.
- **Testing Coverage:** 9 unit tests covering `money.ts`, `costing.ts`, `csv.ts`, and 2 schemas in `validators/index.ts`. **Zero** integration tests, **zero** RLS tests, **zero** API route tests, and **zero** Playwright E2E tests.
- **Deployment Readiness:** **NOT READY.** Blocked by preview-only persistence, unimplemented Paystack webhook/subscription persistence, missing auth/middleware, ESLint errors, and zero live backend/E2E verification.
