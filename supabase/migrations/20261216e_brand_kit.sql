-- Brand kit and RECO check (applied 2026-12-16 as brand_kit)
alter table public.profiles
  add column if not exists reco_brokerage text,
  add column if not exists reco_name text,
  add column if not exists reco_title text,
  add column if not exists team_name text,
  add column if not exists brand_logo_path text,
  add column if not exists headshot_path text;

-- One row per RECO check, used for the hourly limit and for the record
create table if not exists public.reco_checks (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid references auth.users(id) on delete cascade,
  product_id uuid,
  overall text,
  result jsonb,
  created_at timestamptz not null default now()
);
alter table public.reco_checks enable row level security;
create policy "own reco checks" on public.reco_checks for select using (agent_id = auth.uid());
