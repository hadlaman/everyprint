-- EveryPrint: open the shop to everyone, guest checkout through anonymous sessions, Stripe payments.
-- Prices are public. Accounts are approved automatically. Cashback goes only to signed up (non guest) accounts.

alter table public.profiles alter column status set default 'approved';
update public.profiles set status = 'approved', approved_at = coalesce(approved_at, now()) where status = 'pending';

create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
     and not exists (select 1 from public.profiles where id = auth.uid() and status = 'rejected');
$$;

-- Prices for everyone, signed in or not. Account discounts still apply when signed in.
create or replace function public.product_variants_for_me(p_product uuid)
returns table (id uuid, options jsonb, quantity int, turnaround text, trim_w numeric, trim_h numeric, sides int, sort int, price numeric)
language sql stable security definer set search_path = public as $$
  select pv.id, pv.options, pv.quantity, pv.turnaround, pv.trim_w, pv.trim_h, pv.sides, pv.sort,
         public.compute_price(auth.uid(), pv.id)
  from public.product_variants pv join public.products p on p.id = pv.product_id
  where pv.product_id = p_product and pv.active and p.active
  order by pv.sort, pv.quantity;
$$;

create or replace function public.catalog_from_prices()
returns table (product_id uuid, from_price numeric)
language sql stable security definer set search_path = public as $$
  select pv.product_id, min(public.compute_price(auth.uid(), pv.id))
  from public.product_variants pv join public.products p on p.id = pv.product_id
  where pv.active and p.active
  group by pv.product_id;
$$;

create or replace function public.prices_for_variants(p_ids uuid[])
returns table (variant_id uuid, price numeric)
language sql stable security definer set search_path = public as $$
  select pv.id, public.compute_price(auth.uid(), pv.id)
  from public.product_variants pv
  where pv.id = any(p_ids);
$$;
grant execute on function public.product_variants_for_me(uuid) to anon, authenticated;
grant execute on function public.catalog_from_prices() to anon, authenticated;
grant execute on function public.prices_for_variants(uuid[]) to anon, authenticated;

-- Orders: Stripe and a contact email (guests have no account email)
alter table public.orders add column if not exists email text;
alter table public.orders add column if not exists stripe_session_id text unique;
alter table public.orders add column if not exists stripe_payment_intent text;

-- Messages from the contact, business pricing and newsletter forms
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  form text not null,
  name text, email text, company text, topic text, message text,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.messages enable row level security;
drop policy if exists messages_admin_read on public.messages;
create policy messages_admin_read on public.messages for select using (public.is_admin());
grant select on public.messages to authenticated;
grant all on public.messages to service_role;

create or replace function public.order_status_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare pct numeric; earn numeric; v_rep uuid; v_rep_pct numeric; v_cost numeric; v_profit numeric; v_comm numeric;
begin
  if new.status = old.status then return new; end if;

  if new.status = 'paid' and new.paid_at is null then new.paid_at := now(); end if;

  if new.status = 'sent_to_sinalite' then
    new.sent_at := coalesce(new.sent_at, now());
    if old.cashback_earned = 0 and old.status in ('paid')
       and exists (select 1 from auth.users u where u.id = new.agent_id and not coalesce(u.is_anonymous, false)) then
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
