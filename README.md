# EveryPrint website (everyprint.ca)

Print shop for every business, by EveryPrint Inc. (formerly Realty Print Group).

## How it is built
- **`public/`** is the whole website. It is plain static files, published by **Netlify** (project `everyprint-site`, HADLAMAN team) on every push to `main`. `netlify.toml` sets the publish folder, the security headers and the www redirect. DNS for everyprint.ca (GoDaddy, Adam DiLoreto's account through delegate access) points `@` to 75.2.60.5 and `www` to everyprint-site.netlify.app. The old GitHub Pages workflow is kept as a manual fallback only.
- **`src/build.py`** regenerates the marketing pages (home, categories, blog, legal, real estate) into `public/`. Run `python3 src/build.py` after editing anything in `src/`. Needs Python `markdown`, `rsvg-convert` and the Inter / Inter Tight fonts for the share images.
- **`src/brand/overprint.py`** draws the EveryPrint logo, favicon and app icon files from Inter Tight ExtraBold.
- **Supabase** (project `everyprint`) holds the database, logins, artwork storage and one Edge Function, `api`, at `supabase/functions/api/`. Its routes: `checkout` (Stripe Checkout), `confirm-order`, `stripe-webhook`, `chat`, `contact`, `notify-order`, `perks`, `delete-agent`.
- Database changes live in `supabase/*.sql`, applied in order: `schema.sql`, `migration_reps.sql`, `migration_everyprint.sql`, `migration_everyprint_accounts.sql`, then `supabase/migrations/`. Partner links such as `everyprint.ca/?via=houseola` label the order (`orders.via`) for reporting only.

## Secrets (Supabase > Edge Functions > Secrets)
| Name | What |
| :--- | :--- |
| `STRIPE_SECRET_KEY` | Stripe secret key (`sk_test_` while testing, then `sk_live_`) |
| `STRIPE_WEBHOOK_SECRET` | Signing secret of the Stripe webhook pointing at `.../functions/v1/api/stripe-webhook` |
| `RESEND_API_KEY` | Resend key for order emails (verify everyprint.ca in Resend) |
| `ANTHROPIC_API_KEY` | For the chat assistant |
| `NOTIFY_FROM` | Optional, default `EveryPrint <orders@everyprint.ca>` |

## Ordering
Prices are public. Guests get a private anonymous Supabase session the first time they upload artwork (Supabase > Authentication > Sign In / Providers > Allow anonymous sign-ins must be on). A guest who creates an account keeps the same session, so cart and orders stay with them. Account holders earn 2% credit when an order goes into production.

## Roles and access

| Role | Who | Where | What they can do |
|---|---|---|---|
| Super admin | bashar@hadlaman.com | /admin/ | Everything, plus give or remove admin access (Customers, open a person, Team access) |
| Admin | Anyone a super admin ticks as Admin | /admin/ | Orders, products, prices, customers, reps, credit |
| Sales rep | Anyone an admin ticks as a sales rep | /rep/ | Their customers, approvals and commission. Their link is everyprint.ca/?ref=CODE, which works for guests too |
| Customer | Anyone | /account/ | Orders, 2% credit, profile |

Everyone logs in at /login/ with their own email. A new team member first creates a free account at /register/, then the super admin (or an admin, for reps) turns on their role.

## Catalogue and pricing

Products come from SinaLite. `scripts/import_catalog.py` plus `supabase/catalog_map.json` map each SinaLite product to an EveryPrint product. Each variant stores `print_cost` (SinaLite), `ship_cost` (estimated Ontario UPS ground from box weight, plus 5%) and `cost` (the two together, so Ontario shipping can stay free). `markup_pct` slides from 70% on a product's smallest quantity to 65% on its largest. A markup set on a product in the admin overrides the sliding markup.
