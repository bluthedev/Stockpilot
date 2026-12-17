# StockPilot — Master Route Inventory

All 24 application routes (21 page routes, 2 API routes, 1 root landing) plus 2 Next.js build artifacts (`/_not-found`, `/icon.svg`) were verified against `src/app/` and `npm.cmd run build`.

| Route Path | Purpose | Permitted Roles | Auth Required (Target) | Current Backend Dependency | Implementation Status | Missing Functionality / Notes | Responsive / States |
|---|---|---|---|---|---|---|---|
| `/` | Public landing & pricing overview | Public | No | None | Functional | Needs footer links to `/privacy`, `/terms`, `/contact`, `/help` | Responsive; static |
| `/login` | Email/password sign-in | Public (unauth) | No | `supabase.auth.signInWithPassword` (only if configured) | Partial | Falls back to preview mode; no "Forgot password?" link | Responsive; form loading state |
| `/signup` | User registration | Public (unauth) | No | `supabase.auth.signUp` (only if configured) | Partial | Falls back to preview mode; no email verification notice | Responsive; form loading state |
| `/onboarding` | 2-step shop setup & CSV import | Authenticated (new owner) | Yes | `StoreProvider` (`localStorage`) | Preview-only | Does not call `bootstrap_business` or `bulkImport` in Supabase | Responsive; step state |
| `/dashboard` | KPIs, Revenue vs GP chart, watchlist | `owner`, `stock_manager` | Yes | `StoreProvider` (`localStorage`) | Preview-only | Not connected to Supabase; ESLint `set-state-in-effect` error | Responsive; empty states |
| `/inventory` | Product catalog, search, CSV import, quick adjust | `owner`, `cashier` (read), `stock_manager` | Yes | `StoreProvider` (`localStorage`) | Preview-only | No variants UI; unused `setUnit`; no Supabase persistence | Mobile cards + desktop table; empty state |
| `/inventory/[id]` | Product detail & stock movement ledger | `owner`, `cashier` (read), `stock_manager` | Yes | `StoreProvider` (`localStorage`) | Preview-only | No product edit/archive UI; no variants; not connected to Supabase | Responsive; not-found state |
| `/pos` | Counter POS checkout, SKU scan, cash tender | `owner`, `cashier` | Yes | `StoreProvider` (`localStorage`) | Preview-only | Does not call `create_sale_atomic`; no variant selector; ESLint error | Mobile sheet + desktop split |
| `/sales` | Sales history list | `owner`, `cashier` | Yes | `StoreProvider` (`localStorage`) | Preview-only | No search/date/status filter; not connected to Supabase | Responsive table; empty state |
| `/sales/[id]` | Receipt view, print, PNG, WhatsApp, void | `owner`, `cashier` (void: `owner` only) | Yes | `StoreProvider` (`localStorage`) | Preview-only | Void does not call `void_sale_atomic` | Responsive; print CSS; not-found state |
| `/purchases` | Purchase orders & stock receiving | `owner`, `stock_manager` | Yes | `StoreProvider` (`localStorage`) | Preview-only | Single-item form only; no partial receipt; no detail link | Responsive table; empty state |
| `/suppliers` | Supplier directory & creation | `owner`, `stock_manager` | Yes | `StoreProvider` (`localStorage`) | Preview-only | No edit/delete; no purchase history per supplier | Responsive grid; empty state |
| `/customers` | Customer list & credit balances | `owner`, `cashier` | Yes | `StoreProvider` (`localStorage`) | Preview-only | Payment not atomic/recorded in `payments`; no customer detail page | Responsive table; empty state |
| `/expenses` | Operating expenses list & creation | `owner` | Yes | `StoreProvider` (`localStorage`) | Preview-only | No edit/delete/filter; ESLint `set-state-in-effect` error | Responsive table; empty state |
| `/reports` | Date-filtered P&L & CSV export | `owner` | Yes | `StoreProvider` (`localStorage`) | Preview-only | Not connected to Supabase; no Business-tier gate on export | Responsive; empty table if 0 sales |
| `/alerts` | Low stock, customer debt, unpaid POs | `owner`, `stock_manager` | Yes | `StoreProvider` (`localStorage`) | Preview-only | Does not read/mark-read `notifications` table | Responsive; empty/ok states |
| `/settings` | Shop config, JSON export, demo reset | `owner` | Yes | `StoreProvider` (`localStorage`) | Preview-only | Missing personal profile, security/password, account deletion | Responsive |
| `/settings/staff` | Staff list & invitations | `owner` | Yes | Local `useState` mock | Mocked / Incomplete | Not persisted; no Supabase Auth invite; no remove/disable | Responsive |
| `/settings/audit-logs` | Immutable audit event trail | `owner` | Yes | `StoreProvider` (`localStorage`) | Preview-only | Not connected to `audit_logs` table; no filtering | Responsive; empty state |
| `/settings/billing` | Plan selection & Paystack checkout | `owner` | Yes | `/api/paystack/initialize` + `localStorage` | Partial | Preview fallback mutates local plan; no payment history/cancel; ESLint error | Responsive |
| `/api/paystack/initialize` | Initialize Paystack transaction | `owner` (target) | Yes (missing!) | Paystack REST API | Partial | No auth/ownership check; no pending DB record | API JSON |
| `/api/paystack/webhook` | Process Paystack webhook events | Paystack (HMAC) | Signature | None (TODO comment) | Incomplete | Verifies signature only; does not update DB or log idempotency | API JSON |
