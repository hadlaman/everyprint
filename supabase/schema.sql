-- Realty Print Group: database setup
-- Paste this whole file into Supabase > SQL Editor > New query, then click Run.
-- Safe to run once on a fresh project.

create extension if not exists pgcrypto;

-- =========================================================
-- Settings (one row)
-- =========================================================
create table public.settings (
  id int primary key default 1 check (id = 1),
  cashback_pct numeric(5,2) not null default 2,          -- % of what agents pay for products
  default_markup_pct numeric(6,2) not null default 40,   -- list price markup when a product has none of its own
  min_markup_pct numeric(6,2) not null default 10,       -- safety floor: no discount can push a price below cost + this %
  shipping_flat numeric(10,2) not null default 0,        -- flat shipping per order (0 = free)
  price_rounding text not null default 'cent' check (price_rounding in ('cent','dollar','99')),
  admin_email text,
  updated_at timestamptz not null default now()
);
insert into public.settings (id) values (1) on conflict do nothing;

-- =========================================================
-- Pricing tiers: a % discount off the list price (Standard, Preferred, Partner, ...)
-- =========================================================
create table public.pricing_tiers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  discount_pct numeric(5,2) not null default 0 check (discount_pct >= 0 and discount_pct < 100),
  created_at timestamptz not null default now()
);
insert into public.pricing_tiers (name, discount_pct) values
  ('Standard', 0), ('Preferred', 5), ('Partner', 10);

-- =========================================================
-- Agent profiles
-- =========================================================
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  full_name text,
  phone text,
  brokerage text,
  reco_number text,
  city text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  tier_id uuid references public.pricing_tiers on delete set null,
  custom_discount_pct numeric(5,2) check (custom_discount_pct >= 0 and custom_discount_pct < 100), -- special % off for this agent, replaces the tier discount
  is_admin boolean not null default false,
  admin_note text,
  created_at timestamptz not null default now(),
  approved_at timestamptz
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'approved');
$$;

-- Create a profile automatically when someone registers
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, phone, brokerage, reco_number, city, tier_id)
  values (
    new.id, new.email,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'phone',
    new.raw_user_meta_data->>'brokerage',
    new.raw_user_meta_data->>'reco_number',
    new.raw_user_meta_data->>'city',
    (select id from public.pricing_tiers where name = 'Standard' limit 1)
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Agents can edit their contact details but never their own status, pricing or admin flag
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.status := old.status;
    new.tier_id := old.tier_id;
    new.custom_discount_pct := old.custom_discount_pct;
    new.is_admin := old.is_admin;
    new.admin_note := old.admin_note;
    new.approved_at := old.approved_at;
    new.email := old.email;
  end if;
  if new.status = 'approved' and old.status <> 'approved' then
    new.approved_at := now();
  end if;
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- =========================================================
-- Products and variants (SinaLite cost is admin only)
-- =========================================================
create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null default 'Print',
  short_description text,
  description text,
  image_url text,
  default_markup_pct numeric(6,2),       -- list price markup on SinaLite cost; blank = use settings default
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products on delete cascade,
  options jsonb not null default '{}'::jsonb,   -- e.g. {"Size":"3.5 x 2 in","Stock":"16pt","Coating":"Matte","Sides":"Both sides"}
  quantity int not null check (quantity > 0),
  cost numeric(10,2) not null check (cost >= 0), -- what SinaLite charges you
  trim_w numeric(6,3),                           -- finished width in inches (used by the proof checker)
  trim_h numeric(6,3),                           -- finished height in inches
  sides int not null default 1 check (sides in (1,2)),
  turnaround text,
  sinalite_sku text,
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.product_variants (product_id);

-- Special pricing for one agent on one product: a fixed markup on your cost
create table public.agent_pricing (
  agent_id uuid not null references public.profiles on delete cascade,
  product_id uuid not null references public.products on delete cascade,
  markup_pct numeric(6,2) not null,
  primary key (agent_id, product_id)
);

-- Price an agent pays for a variant.
--   list price  = cost x (1 + product markup, or the settings default)
--   agent price = list price minus the agent's discount (their special % or their tier %)
--   a special markup set for this agent on this product replaces all of the above
--   no price ever drops below cost x (1 + min_markup_pct)
create or replace function public.compute_price(p_agent uuid, p_variant uuid) returns numeric
language plpgsql stable security definer set search_path = public as $$
declare
  v_cost numeric; v_product uuid; v_prod_markup numeric;
  s record; special numeric; disc numeric; raw numeric; floor_price numeric;
begin
  if auth.uid() is not null and p_agent <> auth.uid() and not public.is_admin() then
    raise exception 'not allowed';
  end if;

  select pv.cost, pv.product_id, p.default_markup_pct
    into v_cost, v_product, v_prod_markup
  from public.product_variants pv join public.products p on p.id = pv.product_id
  where pv.id = p_variant and pv.active and p.active;
  if not found then return null; end if;

  select * into s from public.settings where id = 1;
  floor_price := v_cost * (1 + coalesce(s.min_markup_pct, 0) / 100);

  select ap.markup_pct into special from public.agent_pricing ap
   where ap.agent_id = p_agent and ap.product_id = v_product;

  if special is not null then
    raw := v_cost * (1 + special / 100);
  else
    select coalesce(pr.custom_discount_pct, t.discount_pct, 0) into disc
    from public.profiles pr left join public.pricing_tiers t on t.id = pr.tier_id
    where pr.id = p_agent;
    raw := v_cost * (1 + coalesce(v_prod_markup, s.default_markup_pct) / 100) * (1 - coalesce(disc, 0) / 100);
  end if;
  raw := greatest(raw, floor_price);

  if s.price_rounding = 'dollar' then return ceil(raw);
  elsif s.price_rounding = '99' then return greatest(ceil(raw) - 0.01, round(raw, 2));
  else return round(raw, 2);
  end if;
end $$;

-- What the website shows on a product page. Price is only filled in for approved agents.
create or replace function public.product_variants_for_me(p_product uuid)
returns table (id uuid, options jsonb, quantity int, turnaround text, trim_w numeric, trim_h numeric, sides int, sort int, price numeric)
language sql stable security definer set search_path = public as $$
  select pv.id, pv.options, pv.quantity, pv.turnaround, pv.trim_w, pv.trim_h, pv.sides, pv.sort,
         case when public.is_approved() then public.compute_price(auth.uid(), pv.id) end
  from public.product_variants pv join public.products p on p.id = pv.product_id
  where pv.product_id = p_product and pv.active and p.active
  order by pv.sort, pv.quantity;
$$;

-- "From $X" price per product for the catalog page (approved agents only)
create or replace function public.catalog_from_prices()
returns table (product_id uuid, from_price numeric)
language sql stable security definer set search_path = public as $$
  select pv.product_id, min(public.compute_price(auth.uid(), pv.id))
  from public.product_variants pv join public.products p on p.id = pv.product_id
  where public.is_approved() and pv.active and p.active
  group by pv.product_id;
$$;

-- Prices for specific variants (used by the cart)
create or replace function public.prices_for_variants(p_ids uuid[])
returns table (variant_id uuid, price numeric)
language sql stable security definer set search_path = public as $$
  select pv.id, public.compute_price(auth.uid(), pv.id)
  from public.product_variants pv
  where public.is_approved() and pv.id = any(p_ids);
$$;

-- =========================================================
-- Orders
-- =========================================================
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity (start with 1001) unique,
  agent_id uuid not null references public.profiles on delete restrict,
  status text not null default 'pending_payment'
    check (status in ('pending_payment','paid','sent_to_sinalite','shipped','cancelled')),
  subtotal numeric(10,2) not null default 0,
  credit_used numeric(10,2) not null default 0,
  shipping numeric(10,2) not null default 0,
  tax_label text,
  tax_rate numeric(6,4) not null default 0,
  tax numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  ship_name text, ship_company text, ship_address1 text, ship_address2 text,
  ship_city text, ship_province text, ship_postal text, ship_phone text,
  notes text,
  paypal_order_id text unique,
  paypal_capture_id text,
  sinalite_order_ref text,
  tracking_number text,
  tracking_url text,
  cashback_earned numeric(10,2) not null default 0,
  created_at timestamptz not null default now(),
  paid_at timestamptz, sent_at timestamptz, shipped_at timestamptz, cancelled_at timestamptz
);
create index on public.orders (agent_id, created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete cascade,
  variant_id uuid references public.product_variants on delete set null,
  product_name text not null,
  options jsonb not null default '{}'::jsonb,
  quantity int not null,
  unit_price numeric(10,2) not null,
  files jsonb not null default '[]'::jsonb,   -- [{side, path, name, size, proof_path}]
  proof jsonb not null default '{}'::jsonb,   -- checker results and approval time
  job_name text,
  created_at timestamptz not null default now()
);
create index on public.order_items (order_id);

-- Your cost at the time of the order (admin only, never shown to agents)
create table public.order_item_costs (
  order_item_id uuid primary key references public.order_items on delete cascade,
  cost numeric(10,2) not null
);

-- =========================================================
-- Cashback wallet
-- =========================================================
create table public.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.profiles on delete cascade,
  order_id uuid references public.orders on delete set null,
  amount numeric(10,2) not null,     -- positive adds credit, negative uses it
  kind text not null check (kind in ('earn','redeem','adjust','reverse')),
  note text,
  created_at timestamptz not null default now()
);
create index on public.credit_ledger (agent_id, created_at desc);

create or replace function public.credit_balance(p_agent uuid) returns numeric
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is not null and p_agent <> auth.uid() and not public.is_admin() then
    raise exception 'not allowed';
  end if;
  return coalesce((select sum(amount) from public.credit_ledger where agent_id = p_agent), 0);
end $$;

-- Cashback is earned when you mark an order "sent to SinaLite", and reversed if it is cancelled
create or replace function public.order_status_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare pct numeric; earn numeric;
begin
  if new.status = old.status then return new; end if;

  if new.status = 'paid' and new.paid_at is null then new.paid_at := now(); end if;

  if new.status = 'sent_to_sinalite' then
    new.sent_at := coalesce(new.sent_at, now());
    if old.cashback_earned = 0 and old.status in ('paid') then
      select cashback_pct into pct from public.settings where id = 1;
      earn := round(greatest(new.subtotal - new.credit_used, 0) * coalesce(pct, 0) / 100, 2);
      if earn > 0 then
        insert into public.credit_ledger (agent_id, order_id, amount, kind, note)
        values (new.agent_id, new.id, earn, 'earn', 'Cashback on order #' || new.order_number);
        new.cashback_earned := earn;
      end if;
    end if;
  end if;

  if new.status = 'shipped' then new.shipped_at := coalesce(new.shipped_at, now()); end if;

  if new.status = 'cancelled' then
    new.cancelled_at := now();
    if old.cashback_earned > 0 then
      insert into public.credit_ledger (agent_id, order_id, amount, kind, note)
      values (new.agent_id, new.id, -old.cashback_earned, 'reverse', 'Cashback reversed, order #' || new.order_number || ' cancelled');
      new.cashback_earned := 0;
    end if;
    if old.credit_used > 0 and old.status in ('paid','sent_to_sinalite','shipped') then
      insert into public.credit_ledger (agent_id, order_id, amount, kind, note)
      values (new.agent_id, new.id, old.credit_used, 'adjust', 'Credit returned, order #' || new.order_number || ' cancelled');
    end if;
  end if;
  return new;
end $$;

create trigger orders_status_change before update on public.orders
  for each row execute function public.order_status_change();

-- =========================================================
-- Row level security
-- =========================================================
alter table public.settings enable row level security;
alter table public.pricing_tiers enable row level security;
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.agent_pricing enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_item_costs enable row level security;
alter table public.credit_ledger enable row level security;

-- settings: anyone can read (no secrets in here), only admin edits
create policy settings_read on public.settings for select using (true);
create policy settings_admin on public.settings for update using (public.is_admin()) with check (public.is_admin());

create policy tiers_admin on public.pricing_tiers for all using (public.is_admin()) with check (public.is_admin());

create policy profiles_self_read on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy profiles_self_update on public.profiles for update using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

create policy products_public_read on public.products for select using (active or public.is_admin());
create policy products_admin on public.products for all using (public.is_admin()) with check (public.is_admin());

create policy variants_admin on public.product_variants for all using (public.is_admin()) with check (public.is_admin());
create policy agent_pricing_admin on public.agent_pricing for all using (public.is_admin()) with check (public.is_admin());

create policy orders_read on public.orders for select using (agent_id = auth.uid() or public.is_admin());
create policy orders_admin_update on public.orders for update using (public.is_admin()) with check (public.is_admin());

create policy order_items_read on public.order_items for select using (
  public.is_admin() or exists (select 1 from public.orders o where o.id = order_id and o.agent_id = auth.uid()));
create policy order_item_costs_admin on public.order_item_costs for select using (public.is_admin());

create policy ledger_read on public.credit_ledger for select using (agent_id = auth.uid() or public.is_admin());
create policy ledger_admin_insert on public.credit_ledger for insert with check (public.is_admin() and kind = 'adjust');

-- Function access
revoke execute on function public.compute_price(uuid, uuid) from public, anon;
grant execute on function public.compute_price(uuid, uuid) to authenticated, service_role;
grant execute on function public.product_variants_for_me(uuid) to anon, authenticated;
grant execute on function public.catalog_from_prices() to anon, authenticated;
grant execute on function public.prices_for_variants(uuid[]) to authenticated;
grant execute on function public.credit_balance(uuid) to authenticated, service_role;

-- Table access for the website (row level security above still decides which rows)
grant usage on schema public to anon, authenticated;
grant select on public.products, public.settings to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;

-- =========================================================
-- Artwork storage (private bucket, each agent gets their own folder)
-- =========================================================
insert into storage.buckets (id, name, public, file_size_limit)
values ('artwork', 'artwork', false, 52428800)   -- 50 MB per file (raise on a paid Supabase plan)
on conflict (id) do nothing;

create policy artwork_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'artwork' and (storage.foldername(name))[1] = auth.uid()::text);
create policy artwork_read on storage.objects for select to authenticated
  using (bucket_id = 'artwork' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy artwork_delete on storage.objects for delete to authenticated
  using (bucket_id = 'artwork' and (storage.foldername(name))[1] = auth.uid()::text);

-- Product photos (public bucket, admin uploads)
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true)
on conflict (id) do nothing;
create policy product_images_admin on storage.objects for all to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

-- =========================================================
-- After you register on the site, make yourself admin:
--   update public.profiles set is_admin = true, status = 'approved'
--   where email = 'you@example.com';
-- =========================================================

-- Keep internal trigger functions and wallet lookups off the public API
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.guard_profile_update() from public, anon, authenticated;
revoke execute on function public.order_status_change() from public, anon, authenticated;
revoke execute on function public.credit_balance(uuid) from public, anon;
grant execute on function public.credit_balance(uuid) to authenticated, service_role;
revoke execute on function public.prices_for_variants(uuid[]) from public, anon;
grant execute on function public.prices_for_variants(uuid[]) to authenticated;
