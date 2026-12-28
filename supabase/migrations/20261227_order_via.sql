-- Where a website order came from, when a partner sent the customer (everyprint.ca/?via=houseola).
-- It is only a label for reporting. It changes no price, credit, commission or profit split.
alter table public.orders add column if not exists via text;
comment on column public.orders.via is 'Partner that sent the customer, such as houseola. Reporting only.';

-- Checkout calls this right after the order is created. Only the person who placed the order can label it, once, within two hours.
create or replace function public.tag_order(p_order uuid, p_via text)
returns void language sql security definer set search_path to 'public' as $$
  update public.orders set via = p_via
  where id = p_order and agent_id = auth.uid() and via is null
    and p_via in ('houseola') and created_at > now() - interval '2 hours';
$$;
revoke all on function public.tag_order(uuid, text) from public, anon;
grant execute on function public.tag_order(uuid, text) to authenticated;
