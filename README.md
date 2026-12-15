# EveryPrint website (everyprint.ca)

Print shop for every business, by EveryPrint Inc. (formerly Realty Print Group).

## How it is built
- **`public/`** is the whole website. It is plain static files, published to **GitHub Pages** by `.github/workflows/pages.yml` on every push to `main`. `public/CNAME` points it at everyprint.ca.
- **`src/build.py`** regenerates the marketing pages (home, categories, blog, legal, real estate) into `public/`. Run `python3 src/build.py` after editing anything in `src/`. Needs Python `markdown`, `rsvg-convert` and the Inter / Inter Tight fonts for the share images.
- **`src/brand/overprint.py`** draws the EveryPrint logo, favicon and app icon files from Inter Tight ExtraBold.
- **Supabase** (project `everyprint`) holds the database, logins, artwork storage and one Edge Function, `api`, at `supabase/functions/api/`. Its routes: `checkout` (Stripe Checkout), `confirm-order`, `stripe-webhook`, `chat`, `contact`, `notify-order`, `perks`, `delete-agent`.
- Database changes live in `supabase/*.sql`, applied in order: `schema.sql`, `migration_reps.sql`, `migration_everyprint.sql`, `migration_everyprint_accounts.sql`.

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
