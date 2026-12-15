-- EveryPrint: super admin role, quantity based markup and shipping folded into cost.

-- 1. Roles ---------------------------------------------------------------
alter table public.profiles add column if not exists is_super_admin boolean not null default false;

create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_super_admin from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin or is_super_admin from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare rep_action boolean := coalesce(current_setting('rpg.rep_action', true), '') = '1';
begin
  if coalesce(current_setting('ep.sync', true), '') = '1' then return new; end if;
  if auth.uid() is not null and not public.is_admin() then
    if not rep_action then
      new.status := old.status;
      new.approved_by := old.approved_by;
    end if;
    new.tier_id := old.tier_id;
    new.custom_discount_pct := old.custom_discount_pct;
    new.admin_note := old.admin_note;
    new.approved_at := old.approved_at;
    new.email := old.email;
    new.is_rep := old.is_rep;
    new.rep_code := old.rep_code;
    new.rep_commission_pct := old.rep_commission_pct;
    if not (rep_action and old.referred_by is null and new.referred_by = auth.uid()) then
      new.referred_by := old.referred_by;
    end if;
  end if;
  -- Only a super admin can hand out or take away admin rights.
  if auth.uid() is not null and not public.is_super_admin() then
    new.is_admin := old.is_admin;
    new.is_super_admin := old.is_super_admin;
  end if;
  if new.status = 'approved' and old.status <> 'approved' then
    new.approved_at := now();
  end if;
  if new.rep_code is not null then new.rep_code := upper(trim(new.rep_code)); end if;
  return new;
end $$;

update public.profiles p set is_super_admin = true, is_admin = true
from auth.users u where u.id = p.id and lower(u.email) = 'bashar@hadlaman.com';

-- 2. Pricing ---------------------------------------------------------------
alter table public.product_variants
  add column if not exists markup_pct numeric,
  add column if not exists print_cost numeric,
  add column if not exists ship_cost numeric,
  add column if not exists weight_lb numeric;

alter table public.products
  add column if not exists industries text[] not null default '{}',
  add column if not exists sinalite_path text,
  add column if not exists gallery text[] not null default '{}';

create or replace function public.compute_price(p_agent uuid, p_variant uuid)
returns numeric language plpgsql stable security definer set search_path = public as $$
declare
  v_cost numeric; v_product uuid; v_prod_markup numeric; v_var_markup numeric;
  s record; special numeric; disc numeric; raw numeric; floor_price numeric;
begin
  if auth.uid() is not null and p_agent <> auth.uid() and not public.is_admin() then
    raise exception 'not allowed';
  end if;
  select pv.cost, pv.product_id, p.default_markup_pct, pv.markup_pct
    into v_cost, v_product, v_prod_markup, v_var_markup
  from public.product_variants pv join public.products p on p.id = pv.product_id
  where pv.id = p_variant and pv.active and p.active;
  if not found then return null; end if;
  select * into s from public.settings where id = 1;
  floor_price := v_cost * (1 + coalesce(s.min_markup_pct, 0) / 100);
  select ap.markup_pct into special from public.agent_pricing ap where ap.agent_id = p_agent and ap.product_id = v_product;
  if special is not null then
    raw := v_cost * (1 + special / 100);
  else
    select coalesce(pr.custom_discount_pct, t.discount_pct, 0) into disc
    from public.profiles pr left join public.pricing_tiers t on t.id = pr.tier_id where pr.id = p_agent;
    raw := v_cost * (1 + coalesce(v_prod_markup, v_var_markup, s.default_markup_pct) / 100) * (1 - coalesce(disc, 0) / 100);
  end if;
  raw := greatest(raw, floor_price);
  if s.price_rounding = 'dollar' then return ceil(raw);
  elsif s.price_rounding = '99' then return greatest(ceil(raw) - 0.01, round(raw, 2));
  else return round(raw, 2);
  end if;
end $$;

update public.settings set admin_email = 'hello@everyprint.ca' where id = 1;
