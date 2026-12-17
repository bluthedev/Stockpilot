# StockPilot — Page Completeness Report

Comparison of existing routes against the 25 required page categories for launch.

## 1. Category-by-Category Coverage

| # | Required Category | Existing Route(s) | Status | Gap Analysis |
|---|---|---|---|---|
| 1 | Public marketing pages | `/` | **Present** | Add footer links to `/privacy`, `/terms`, `/contact`, `/help`. |
| 2 | Authentication & password recovery | `/login`, `/signup` | **Partial** | Missing `/forgot-password`, `/reset-password`, and Logout button in `AppShell`. |
| 3 | Business onboarding | `/onboarding` | **Partial** | Needs live `bootstrap_business` RPC + Supabase CSV import. |
| 4 | Dashboard | `/dashboard` | **Preview-only** | Needs live Supabase data + fix ESLint error. |
| 5 | Inventory & product details | `/inventory`, `/inventory/[id]` | **Preview-only** | Add product edit/archive and live Supabase queries. |
| 6 | Product variants | None | **Missing** | `product_variants` table exists in SQL; needs UI in `/inventory`, `/inventory/[id]`, `/pos`, `/purchases`. |
| 7 | POS & checkout | `/pos` | **Preview-only** | Needs `create_sale_atomic` integration + variant picker + ESLint fix. |
| 8 | Sales & transaction details | `/sales`, `/sales/[id]` | **Preview-only** | Needs search/filters on `/sales` and `void_sale_atomic` on `/sales/[id]`. |
| 9 | Purchases & purchase details | `/purchases` | **Partial** | Missing `/purchases/[id]` detail page, multi-item POs, and partial receiving. |
| 10 | Suppliers | `/suppliers` | **Preview-only** | Needs live Supabase persistence and edit capability. |
| 11 | Customers & customer details | `/customers` | **Partial** | Missing `/customers/[id]` (credit & payment history) and atomic payment recording. |
| 12 | Expenses | `/expenses` | **Preview-only** | Needs live Supabase persistence + ESLint fix. |
| 13 | Financial reports | `/reports` | **Preview-only** | Needs live Supabase aggregation + plan entitlement check for CSV export. |
| 14 | Alerts & notifications | `/alerts` | **Preview-only** | Needs integration with `notifications` table (mark read). |
| 15 | Staff management | `/settings/staff` | **Mocked** | Needs real Supabase Auth invitations, role updates, and removal. |
| 16 | Audit logs | `/settings/audit-logs` | **Preview-only** | Needs live `audit_logs` queries + Business plan gate. |
| 17 | Billing & subscriptions | `/settings/billing` | **Partial** | Needs live `subscriptions` status, payment history, cancel/renew, and ESLint fix. |
| 18 | Personal profile settings | None (partial in `/settings`) | **Missing** | Add profile section (full name, phone) in `/settings` or `/settings/profile`. |
| 19 | Business settings | `/settings` | **Preview-only** | Connect `businesses` update & authorized data export. |
| 20 | Security settings | None | **Missing** | Add password change, active session sign-out, and account/business deletion request in `/settings`. |
| 21 | Privacy policy | None | **Missing** | Create `/privacy` (NDPA-aligned). |
| 22 | Terms of service | None | **Missing** | Create `/terms`. |
| 23 | Contact & customer support | None | **Missing** | Create `/contact` (or `/support`). |
| 24 | Help documentation | None | **Missing** | Create `/help` (onboarding, POS, WAC, receipts guide). |
| 25 | Payment success & failure | None | **Missing** | Add `/settings/billing/callback` (or verified query-param banner/state on `/settings/billing`). |

---

## 2. Navigation & Access Audit

- **Dead Links:** None found in `AppShell` (`NAV_ITEMS`); every sidebar/drawer link resolves to an existing route.
- **Role-Based Navigation:** `AppShell` filters `NAV_ITEMS` by `state.role` (`owner`, `cashier`, `stock_manager`). However, **route-level enforcement is missing** — a `cashier` navigating directly to `/expenses` or `/reports` via URL can currently view them.
- **Mobile Navigation:** Bottom bar links to Home (`/dashboard` or `/sales` for cashier), Sell (`/pos`), Stock (`/inventory`), Sales (`/sales`), and "More" drawer.
- **Missing Nav Action:** No **Sign Out** button exists anywhere in `AppShell` or `/settings`.
