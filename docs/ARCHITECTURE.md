# StockPilot — System Architecture & Dependency Map

## 1. High-Level Architecture

StockPilot is a multi-tenant SaaS built on **Next.js 16.5.2 (App Router)** with **Supabase (PostgreSQL + Auth + RLS)** and **Paystack** for NGN subscriptions.

Currently, the runtime is split into two disconnected layers:
1. **Frontend UI (Active):** 21 App Router pages wrapped in `StoreProvider` (`localStorage`-backed demo state) and `AppShell` (sidebar + mobile bottom nav).
2. **Backend Schema & APIs (Dormant / Partial):** 3 PostgreSQL migrations (19 tables, RLS policies, 5 atomic RPCs) and 2 Paystack Route Handlers (`/api/paystack/initialize`, `/api/paystack/webhook`).

---

## 2. Dependency Map

```mermaid
flowchart TD
    RootLayout["src/app/layout.tsx"] --> StoreProvider["StoreProvider (localStorage)"]
    RootLayout --> Toaster["Sonner Toaster"]

    AppShell["AppShell (nav + role badge)"] --> StoreProvider
    AppShell --> Logo["StockPilotLogo"]

    Pages["App Pages (dashboard, pos, inventory, sales, purchases, suppliers, customers, expenses, reports, alerts, settings/*)"] --> AppShell
    Pages --> StoreProvider
    Pages --> Validators["src/lib/validators/index.ts"]
    Pages --> Money["src/lib/money.ts"]
    Pages --> Costing["src/lib/costing.ts"]
    Pages --> CSV["src/lib/csv.ts"]
    Pages --> Plans["src/lib/plans.ts"]

    AuthPages["(auth)/login, (auth)/signup"] --> SupabaseClient["src/lib/supabase/client.ts"]
    AuthPages --> SupabaseConfig["src/lib/supabase/config.ts"]

    BillingPage["/settings/billing"] --> PaystackInit["POST /api/paystack/initialize"]
    PaystackInit --> Plans
    PaystackWebhook["POST /api/paystack/webhook"] -.->|"TODO: service-role DB update"| SupabaseDB["Supabase PostgreSQL"]

    SupabaseServer["src/lib/supabase/server.ts"] -.->|"Currently unused"| SupabaseDB
```

---

## 3. Data & Financial Architecture

- **Currency:** All monetary values are stored as **integer kobo** (`bigint` in PostgreSQL, `number` in TypeScript; `1 NGN = 100 kobo`).
- **Inventory Costing:** Weighted-Average Cost (WAC) recalculated on purchase receipt (`receive_purchase_atomic` and `calculateWeightedAverageCost`).
- **Inventory Ledger:** `stock_movements` is an append-only audit ledger. `products.current_quantity` (and `product_variants.current_quantity`) caches the current balance.
- **Atomic Transactions:** Five `SECURITY DEFINER` PostgreSQL RPCs (`bootstrap_business`, `create_sale_atomic`, `void_sale_atomic`, `receive_purchase_atomic`, `adjust_stock_atomic`) enforce multi-step atomicity, row locking (`FOR UPDATE`), and audit logging.
- **Multi-Tenancy:** Every business table carries `business_id uuid REFERENCES public.businesses(id)` with RLS helper functions `is_business_member(uuid)` and `has_business_role(uuid, text[])`.

---

## 4. Target Production Architecture (Phase 1–4)

- **Auth & Routing:** Next.js `proxy.ts` (Next.js 16 convention) / server components using `src/lib/supabase/server.ts` to verify Supabase session and redirect unauthenticated users.
- **Data Layer:** Server Actions / Route Handlers + authenticated Supabase client for reads/writes; all inventory & financial mutations routed through atomic RPCs.
- **Preview Isolation:** Demo mode strictly isolated (e.g., explicit demo flag or unauthenticated demo sandbox) so real tenant data never mixes with `localStorage` seed data.
- **Billing:** `POST /api/paystack/initialize` authenticates owner & creates pending payment; `POST /api/paystack/webhook` uses `SUPABASE_SERVICE_ROLE_KEY` to idempotently process Paystack events and update `subscriptions`.
