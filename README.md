# Realty Print Group website

Agent print shop for realtyprintgroup.com. Agents apply, you approve them, they see their own pricing, upload and proof their files, pay with PayPal, and earn 2% cashback. You review each order and send it to SinaLite.

## What's inside

- `public/` is the website: home, products, product pages with the proof tool, cart, checkout, agent account and your admin panel.
- `netlify/functions/` holds the secure server code that prices orders and talks to PayPal. Prices are always worked out on the server, so nobody can change them in their browser.
- `supabase/schema.sql` sets up the database, logins, pricing rules, cashback and private file storage in one go.
- `products-template.csv` is a starting spreadsheet for adding SinaLite products.

## Setup (about 45 minutes)

### 1. Supabase (database, logins, file storage)

1. Go to supabase.com and create a free account, then click **New project**. Name it `realty-print-group` and pick the **Canada (Central)** region. Save the database password somewhere safe.
2. Open **SQL Editor**, click **New query**, paste everything from `supabase/schema.sql` and click **Run**. You should see "Success".
3. Go to **Authentication > URL Configuration**:
   - Site URL: `https://www.realtyprintgroup.com`
   - Redirect URLs: add `https://www.realtyprintgroup.com/**`
4. Go to **Project Settings > API** and copy three things for step 3:
   - Project URL
   - `anon` public key
   - `service_role` key (keep this one secret, it is never put in the website code)

Tip: Supabase's built-in email is limited to a few messages an hour. Before launch, connect your own email sender under **Authentication > Emails > SMTP Settings** (Resend, Google Workspace or similar) so confirmation and password emails always arrive.

### 2. PayPal (payments to HADLAMAN Inc.)

1. Log in to developer.paypal.com with the HADLAMAN Inc. business account.
2. Go to **Apps & Credentials**. Start on the **Sandbox** tab, click **Create App**, name it `Realty Print Group`, and copy the **Client ID** and **Secret**.
3. When testing is done, switch to the **Live** tab, create the same app there and use the live Client ID and Secret instead.

Agents can pay with a PayPal account or with a credit or debit card. Their statement will show REALTYPRINTGRP.

### 3. Netlify (hosting)

The site uses server functions, so connect it through GitHub rather than drag and drop.

1. Put this folder in a GitHub repository (I can do this for you if you connect GitHub).
2. In Netlify: **Add new site > Import an existing project > GitHub**, pick the repo. The build settings are already in `netlify.toml`, so just click **Deploy**.
3. Go to **Site configuration > Environment variables** and add:

| Name | Value |
| :--- | :--- |
| `SUPABASE_URL` | Project URL from step 1 |
| `SUPABASE_ANON_KEY` | anon key from step 1 |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key from step 1 |
| `PAYPAL_CLIENT_ID` | from step 2 |
| `PAYPAL_SECRET` | from step 2 |
| `PAYPAL_ENV` | `sandbox` while testing, then `live` |
| `RESEND_API_KEY` | optional, for new order and new agent emails to you |
| `NOTIFY_FROM` | optional, e.g. `Realty Print Group <orders@realtyprintgroup.com>` |

4. Click **Deploys > Trigger deploy** so the new settings take effect.
5. Go to **Domain management > Add a domain**, enter `realtyprintgroup.com`, and follow the DNS steps Netlify shows for your registrar. Netlify adds the free SSL certificate for you.

### 4. Make yourself the admin

1. On the live site, click **Apply for pricing** and register with your own email.
2. In Supabase **SQL Editor**, run (with your email):

```sql
update public.profiles set is_admin = true, status = 'approved'
where email = 'you@realtyprintgroup.com';
```

3. Log in again. You will now see **Admin** in the menu.

### 5. Set your pricing and add products

1. **Admin > Pricing and settings**: set your default markup, the safety floor, cashback (2%), shipping and the email for order alerts. Adjust the tiers (Standard, Preferred, Partner).
2. **Admin > Products > New product**: add each product. For the options, click **Import from spreadsheet** and paste rows from `products-template.csv` filled in with your SinaLite costs. Every row needs the finished trim size in inches so the proof checker can check files.
3. The price columns show what each tier pays and your profit as you type.

### 6. Test, then go live

1. With `PAYPAL_ENV=sandbox`, approve a test agent account, order something, and pay with a sandbox buyer account (from developer.paypal.com > Sandbox accounts).
2. In **Admin > Orders**, open the order, download the files, mark it sent to SinaLite and then shipped. Check the agent's wallet shows the 2% cashback.
3. Switch the PayPal settings to live, redeploy, and you are open for business.

## How pricing works

- **List price** = SinaLite cost × (1 + product markup). Products without their own markup use the default.
- **Tier discount**: each agent is on a tier that takes a % off the list price. New agents start on Standard.
- **Special discount**: set a % off for one agent that replaces their tier.
- **Special product price**: set a markup on cost for one agent on one product. This replaces everything else for that product.
- **Safety floor**: no price can drop below cost plus your minimum markup, so a stack of discounts can never lose you money.
- **Rounding**: exact cents, round up to the dollar, or .99 pricing.

## How cashback works

- Agents earn 2% of what they pay for products (after any credit they used, before tax and shipping).
- It is added automatically when you mark the order **sent to SinaLite**.
- If you cancel an order, the cashback is taken back and any credit they used is returned. Refund the payment itself in PayPal.
- Agents tick "Use my cashback credit" at checkout. If credit covers the whole order, no PayPal step is needed.
- You can add or remove credit by hand in **Admin > Agents > Edit** (for welcome bonuses or goodwill).

## How the proof tool works

When an agent uploads artwork it checks, right in their browser:

- **Size and bleed**: exact match with 0.125" bleed, or a warning if there is no bleed, or a block if the size is wrong.
- **Resolution** for JPG and PNG: 300 DPI is great, 200 to 299 is a warning, under 200 is blocked.
- **Safe zone**: warns when text or logos sit too close to the trim edge.
- **Blank pages**, page counts, and front and back from one 2 page PDF.
- It shows the bleed, trim line and safe zone, an "as trimmed" preview and zoom, and offers a blank template PDF.

Agents must tick an approval box (and a second box if there are warnings) before adding to cart. You get the original file plus a proof image of each side in the order.

## Before launch checklist

- Register "Realty Print Group" as an operating name of HADLAMAN Inc. with Ontario, so PayPal and your bank match the brand.
- Confirm the HST and GST rates with your accountant. They live in `netlify/lib/shared.mjs` and `public/js/common.js`.
- Add Terms, Privacy and Refund policy pages (needed for PayPal and good practice). I can write these next.
- Confirm `hello@realtyprintgroup.com` exists, or change it in `public/js/common.js` and `public/index.html`.
- Make sure your SinaLite account is set for blind shipping, so packages don't show SinaLite's name.
- Supabase free plan allows uploads up to 50 MB per file. Upgrade to Pro if agents need bigger files.

## Editing content

Pages are generated from the files in `src/`. After editing them, run `python3 src/build.py` to rebuild `public/`, then deploy.

- `src/content_cats.py`: product category pages
- `src/content_blog.py`: blog articles (Markdown)
- `src/content_tools.py`: free calculators
- `src/content_freebies.py`: printables and copy banks
- `src/build.py`: home, company and legal pages
- Photos: drop `hero.jpg`, `cat-<category-slug>.jpg` or `home-brokerage.jpg` into `public/assets/photos/` and rebuild. They replace the drawn illustrations automatically.
