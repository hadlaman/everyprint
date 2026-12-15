-- =========================================================
-- Sales reps: referral links, agent approvals and commission on profit
-- =========================================================
alter table public.profiles
  add column if not exists is_rep boolean not null default false,
  add column if not exists rep_code text unique,
  add column if not exists rep_commission_pct numeric(5,2) not null default 25 check (rep_commission_pct >= 0 and rep_commission_pct <= 100),
  add column if not exists referred_by uuid references public.profiles on delete set null,
  add column if not exists approved_by uuid references public.profiles on delete set null;
create index if not exists profiles_referred_by_idx on public.profiles (referred_by);

alter table public.orders add column if not exists rep_id uuid references public.profiles on delete set null;
alter table public.orders add column if not exists rep_commission numeric(10,2) not null default 0;

-- Commission ledger: earn (order sent to SinaLite), reverse (order cancelled), payout (you paid her), adjust
create table if not exists public.rep_commissions (
  id uuid primary key default gen_random_uuid(),
  rep_id uuid not null references public.profiles on delete cascade,
  order_id uuid references public.orders on delete set null,
  agent_id uuid references public.profiles on delete set null,
  amount numeric(10,2) not null,
  profit numeric(10,2),
  kind text not null check (kind in ('earn','reverse','payout','adjust')),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists rep_commissions_rep_idx on public.rep_commissions (rep_id, created_at desc);
alter table public.rep_commissions enable row level security;
drop policy if exists rep_commissions_read on public.rep_commissions;
create policy rep_commissions_read on public.rep_commissions for select using (rep_id = auth.uid() or public.is_admin());
drop policy if exists rep_commissions_admin_insert on public.rep_commissions;
create policy rep_commissions_admin_insert on public.rep_commissions for insert with check (public.is_admin() and kind in ('payout','adjust'));
grant select, insert on public.rep_commissions to authenticated;

create or replace function public.is_rep() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_rep from public.profiles where id = auth.uid()), false);
$$;

-- New signups: remember which rep sent them (from ?ref=CODE)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_ref uuid;
begin
  select id into v_ref from public.profiles
   where is_rep and rep_code is not null and upper(rep_code) = upper(trim(coalesce(new.raw_user_meta_data->>'ref', '')))
   limit 1;
  insert into public.profiles (id, email, full_name, phone, brokerage, reco_number, city, tier_id, referred_by)
  values (
    new.id, new.email,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'phone',
    new.raw_user_meta_data->>'brokerage',
    new.raw_user_meta_data->>'reco_number',
    new.raw_user_meta_data->>'city',
    (select id from public.pricing_tiers where name = 'Standard' limit 1),
    v_ref
  );
  return new;
end $$;

-- Agents can edit their contact details, never their status, pricing, rep links or admin flags.
-- A rep approving an agent goes through rep_review_agent(), which may change status only.
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare rep_action boolean := coalesce(current_setting('rpg.rep_action', true), '') = '1';
begin
  if auth.uid() is not null and not public.is_admin() then
    if not rep_action then
      new.status := old.status;
      new.approved_by := old.approved_by;
    end if;
    new.tier_id := old.tier_id;
    new.custom_discount_pct := old.custom_discount_pct;
    new.is_admin := old.is_admin;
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
  if new.status = 'approved' and old.status <> 'approved' then
    new.approved_at := now();
  end if;
  if new.rep_code is not null then new.rep_code := upper(trim(new.rep_code)); end if;
  return new;
end $$;

-- Rep: list agents waiting for approval, plus the rep's own referred agents
create or replace function public.rep_agents()
returns table (id uuid, full_name text, email text, phone text, brokerage text, reco_number text, city text,
               status text, created_at timestamptz, approved_at timestamptz, mine boolean, orders int, spent numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.is_rep() or public.is_admin()) then raise exception 'not allowed'; end if;
  return query
  select p.id, p.full_name, p.email, p.phone, p.brokerage, p.reco_number, p.city, p.status, p.created_at, p.approved_at,
         (p.referred_by = auth.uid()) as mine,
         (select count(*)::int from public.orders o where o.agent_id = p.id and o.status in ('paid','sent_to_sinalite','shipped')),
         (select coalesce(sum(o.subtotal), 0) from public.orders o where o.agent_id = p.id and o.status in ('paid','sent_to_sinalite','shipped'))
  from public.profiles p
  where not p.is_admin and p.id <> auth.uid()
    and (p.status = 'pending' or p.referred_by = auth.uid())
  order by (p.status = 'pending') desc, p.created_at desc;
end $$;

-- Rep: approve or decline an agent. Approving an unclaimed agent can credit the rep who brought them in.
create or replace function public.rep_review_agent(p_agent uuid, p_status text, p_claim boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare t record;
begin
  if not public.is_rep() then raise exception 'not allowed'; end if;
  if p_status not in ('approved','rejected') then raise exception 'bad status'; end if;
  select * into t from public.profiles where id = p_agent;
  if not found or t.is_admin or t.is_rep then raise exception 'not allowed'; end if;
  if t.status <> 'pending' and coalesce(t.referred_by, '00000000-0000-0000-0000-000000000000') <> auth.uid() then
    raise exception 'This agent was already reviewed';
  end if;
  perform set_config('rpg.rep_action', '1', true);
  update public.profiles
     set status = p_status, approved_by = auth.uid(),
         referred_by = case when p_claim and referred_by is null then auth.uid() else referred_by end
   where id = p_agent;
  perform set_config('rpg.rep_action', '', true);
end $$;

-- Rep: commission summary
create or replace function public.rep_summary()
returns table (rep_code text, pct numeric, earned numeric, paid numeric, balance numeric, agents int, active_agents int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_rep() then raise exception 'not allowed'; end if;
  return query
  select p.rep_code, p.rep_commission_pct,
    coalesce((select sum(amount) from public.rep_commissions c where c.rep_id = p.id and c.kind in ('earn','reverse','adjust')), 0),
    coalesce((select -sum(amount) from public.rep_commissions c where c.rep_id = p.id and c.kind = 'payout'), 0),
    coalesce((select sum(amount) from public.rep_commissions c where c.rep_id = p.id), 0),
    (select count(*)::int from public.profiles a where a.referred_by = p.id),
    (select count(*)::int from public.profiles a where a.referred_by = p.id and a.status = 'approved')
  from public.profiles p where p.id = auth.uid();
end $$;

-- Rep: commission lines with order and agent names
create or replace function public.rep_commission_lines()
returns table (id uuid, created_at timestamptz, kind text, amount numeric, profit numeric, note text, order_number bigint, order_subtotal numeric, agent_name text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_rep() then raise exception 'not allowed'; end if;
  return query
  select c.id, c.created_at, c.kind, c.amount, c.profit, c.note, o.order_number, o.subtotal, a.full_name
  from public.rep_commissions c
  left join public.orders o on o.id = c.order_id
  left join public.profiles a on a.id = c.agent_id
  where c.rep_id = auth.uid()
  order by c.created_at desc;
end $$;

-- Orders: cashback plus rep commission when sent to SinaLite, both reversed on cancel
create or replace function public.order_status_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare pct numeric; earn numeric; v_rep uuid; v_rep_pct numeric; v_cost numeric; v_profit numeric; v_comm numeric;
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

    -- Rep commission: a share of your profit (what the agent paid for products, minus your SinaLite cost, minus their cashback)
    if old.rep_commission = 0 and old.status in ('paid') then
      select pr.referred_by, rp.rep_commission_pct into v_rep, v_rep_pct
      from public.profiles pr left join public.profiles rp on rp.id = pr.referred_by and rp.is_rep
      where pr.id = new.agent_id;
      if v_rep is not null and v_rep_pct is not null then
        select coalesce(sum(c.cost), 0) into v_cost
        from public.order_items i join public.order_item_costs c on c.order_item_id = i.id
        where i.order_id = new.id;
        v_profit := round(new.subtotal - v_cost - coalesce(new.cashback_earned, 0), 2);
        v_comm := round(greatest(v_profit, 0) * v_rep_pct / 100, 2);
        new.rep_id := v_rep;
        if v_comm > 0 then
          insert into public.rep_commissions (rep_id, order_id, agent_id, amount, profit, kind, note)
          values (v_rep, new.id, new.agent_id, v_comm, v_profit, 'earn', 'Commission on order #' || new.order_number);
          new.rep_commission := v_comm;
        end if;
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
    if old.rep_commission > 0 and old.rep_id is not null then
      insert into public.rep_commissions (rep_id, order_id, agent_id, amount, kind, note)
      values (old.rep_id, new.id, new.agent_id, -old.rep_commission, 'reverse', 'Order #' || new.order_number || ' cancelled');
      new.rep_commission := 0;
    end if;
  end if;
  return new;
end $$;

revoke execute on function public.rep_agents() from anon;
revoke execute on function public.rep_review_agent(uuid, text, boolean) from anon;
revoke execute on function public.rep_summary() from anon;
revoke execute on function public.rep_commission_lines() from anon;
revoke execute on function public.is_rep() from anon;
grant execute on function public.rep_agents() to authenticated;
grant execute on function public.rep_review_agent(uuid, text, boolean) to authenticated;
grant execute on function public.rep_summary() to authenticated;
grant execute on function public.rep_commission_lines() to authenticated;
grant execute on function public.is_rep() to authenticated;
