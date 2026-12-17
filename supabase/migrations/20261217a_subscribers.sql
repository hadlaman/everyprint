-- Print tips and offers subscribers, and the monthly emails sent to them (applied 2026-12-17 as subscribers)
create table if not exists public.subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  name text,
  source text not null default 'website',
  status text not null default 'subscribed' check (status in ('subscribed','unsubscribed')),
  consent_note text,
  token uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now(),
  unsubscribed_at timestamptz,
  last_emailed_at timestamptz
);
create unique index if not exists subscribers_email_key on public.subscribers (lower(email));
create unique index if not exists subscribers_token_key on public.subscribers (token);
alter table public.subscribers enable row level security;
create policy subscribers_admin_all on public.subscribers for all using (is_admin()) with check (is_admin());

create table if not exists public.subscriber_campaigns (
  id uuid primary key default gen_random_uuid(),
  subject text not null, heading text, body text, button_label text, button_url text,
  sent_count int not null default 0, failed_count int not null default 0,
  sent_by uuid references auth.users(id),
  created_at timestamptz not null default now(), sent_at timestamptz
);
alter table public.subscriber_campaigns enable row level security;
create policy subscriber_campaigns_admin_all on public.subscriber_campaigns for all using (is_admin()) with check (is_admin());

-- Backfill: everyone who had already signed up for print tips
insert into public.subscribers (email, name, source, consent_note, created_at)
select distinct on (lower(email)) lower(email), nullif(name, ''),
  case when (data->>'page') = 'register' then 'account signup' else 'website' end,
  'Signed up on everyprint.ca', created_at
from public.messages where form = 'tips' and email is not null
order by lower(email), created_at
on conflict do nothing;
