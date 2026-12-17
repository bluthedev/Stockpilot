# StockPilot — Known Issues & Defects Register

## P0 — Critical Launch Blockers

1. **Preview-Only Persistence (`StoreProvider`):** All CRUD, sales, purchases, and reports mutate `localStorage` (`stockpilot_demo_state_v1`) instead of Supabase PostgreSQL.
2. **No Route Protection / Middleware:** No `proxy.ts` or server-side session checks; any visitor can open `/dashboard`, `/pos`, `/settings`, etc.
3. **Client-Side Role Spoofing:** `AppShell` and `/settings/staff` allow switching `state.role` freely in the browser; RBAC is not enforced server-side.
4. **Incomplete Paystack Webhook:** `/api/paystack/webhook` validates signature and returns `200` without updating `subscriptions` or recording payment history.
5. **Unauthenticated Paystack Initialize:** `/api/paystack/initialize` does not verify the user session or business ownership.
6. **`create_sale_atomic` Payment Insert Bug:** Line 181 of `0003_rpc_transactions.sql` checks `COALESCE(p_amount_paid_kobo, v_total) > 0`. When `p_payment_status = 'paid'` and `p_amount_paid_kobo` defaults to `0`, `COALESCE(0, v_total)` is `0`, so no row is inserted into `public.payments`.
7. **`create_sale_atomic` Trusts Client Unit Price:** Line 130 uses `COALESCE((v_item->>'unit_price_kobo')::bigint, v_prod.selling_price_kobo)`, allowing a modified client payload to dictate arbitrary sale prices.
8. **`subscriptions` RLS Over-Permissive:** `0002_rls_policies.sql` line 136 grants `FOR ALL` on `subscriptions` to `owner`, allowing an authenticated owner to update their own `plan` or `status` directly via PostgREST without paying.
9. **Mocked Staff Management:** `/settings/staff` stores staff in local `useState` and never creates `business_members` rows or sends Supabase Auth invitations.
10. **No Plan Limit Enforcement:** `PLANS` limits (`maxProducts`, `maxStaff`, feature flags) are never checked on the server or database.

## P1 — Important Production Defects

11. **ESLint Failures (5 Errors, 1 Warning):**
    - `src/app/dashboard/page.tsx:34` (`react-hooks/set-state-in-effect`)
    - `src/app/expenses/page.tsx:24` (`react-hooks/set-state-in-effect`)
    - `src/app/pos/page.tsx:60` (`react-hooks/set-state-in-effect`)
    - `src/components/providers/store-provider.tsx:67` (`react-hooks/set-state-in-effect`)
    - `src/app/settings/billing/page.tsx:31` (`react-hooks/immutability` on `window.location.href`)
    - `src/app/inventory/page.tsx:38` (unused `setUnit`)
12. **Product Variants Unimplemented:** `product_variants` table exists in `0001_initial_schema.sql`, but all RPCs and UI ignore variants.
13. **Missing Auth Flows:** No logout action, no password recovery (`/forgot-password`, `/reset-password`), and `/onboarding` does not call `bootstrap_business`.
14. **Missing Essential Pages:** `/privacy`, `/terms`, `/contact`, `/help`, `/purchases/[id]`, `/customers/[id]`, personal profile/security settings, and account deletion workflow.
15. **CSV Parser Limitations:** `src/lib/csv.ts` uses `line.split(",")` (fails on quoted commas) and lacks duplicate SKU validation.
16. **Customer Payment Not Atomic / No Payment Row:** `recordCustomerPayment` only decrements `balance_kobo` in `localStorage` without inserting a `payments` record or `audit_logs` entry.
17. **Subscription `expired` Status Missing:** `0001_initial_schema.sql` `subscriptions.status` check constraint only allows `('trialing', 'active', 'past_due', 'cancelled')`.

## P2 — Medium / Usability & Quality

18. **No Loading / Error Boundaries:** Missing `loading.tsx` and `error.tsx` route boundaries for async server/client data states.
19. **No Automated E2E or Integration Tests:** Only 9 unit tests exist.
20. **Unused `unit` Setter in Inventory Form:** `/inventory` has `unit` state defaulting to `"pcs"` with no input field to change it.
