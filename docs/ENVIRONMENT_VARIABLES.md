# StockPilot — Environment Variables

Reference source: `.env.example` and codebase references (`src/lib/supabase/*`, `src/app/api/paystack/*`).

| Variable | Scope | Required | Used In | Description |
|---|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Public (Client & Server) | **Yes** | `src/lib/supabase/client.ts`, `server.ts`, `config.ts` | Supabase project URL (`https://<id>.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public (Client & Server) | **Yes** | `src/lib/supabase/client.ts`, `server.ts`, `config.ts` | Supabase anonymous/publishable key. |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-Only (Secret)** | **Yes** | Planned: `/api/paystack/webhook`, staff invitations, admin ops | Bypasses RLS. **NEVER** expose to client code or `NEXT_PUBLIC_*`. |
| `PAYSTACK_SECRET_KEY` | **Server-Only (Secret)** | **Yes** | `src/app/api/paystack/initialize/route.ts`, `webhook/route.ts` | Paystack secret key (`sk_test_...` / `sk_live_...`). |
| `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` | Public (Client & Server) | Optional / Recommended | `.env.example` (planned inline checkout if needed) | Paystack public key (`pk_test_...` / `pk_live_...`). |
| `NEXT_PUBLIC_APP_URL` | Public (Client & Server) | **Yes** | `src/app/api/paystack/initialize/route.ts` | Base URL for callbacks and auth redirects (e.g. `http://localhost:3000` or `https://stockpilot.ng`). |

## Security Rules
- Never commit `.env` or `.env.local` to Git (`.gitignore` must exclude them).
- Configure all variables in Vercel Environment Settings separately for Preview and Production.
