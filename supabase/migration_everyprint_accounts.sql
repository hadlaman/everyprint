-- Keep profiles in step with logins: when a guest (anonymous) session becomes a real account,
-- copy the email and name onto their profile so receipts and the admin panel show them.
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

create or replace function public.sync_profile_from_auth() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email is distinct from old.email or new.raw_user_meta_data is distinct from old.raw_user_meta_data then
    perform set_config('ep.sync', '1', true);
    update public.profiles p set
      email = coalesce(new.email, p.email),
      full_name = coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), p.full_name),
      phone = coalesce(nullif(new.raw_user_meta_data->>'phone', ''), p.phone),
      brokerage = coalesce(nullif(new.raw_user_meta_data->>'company', ''), nullif(new.raw_user_meta_data->>'brokerage', ''), p.brokerage),
      city = coalesce(nullif(new.raw_user_meta_data->>'city', ''), p.city)
    where p.id = new.id;
    perform set_config('ep.sync', '', true);
  end if;
  return new;
end $$;
revoke execute on function public.sync_profile_from_auth() from public, anon, authenticated;
drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated after update on auth.users
  for each row execute function public.sync_profile_from_auth();

-- New signups: company goes in the brokerage column (it is the company name for every customer now)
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
    coalesce(new.raw_user_meta_data->>'company', new.raw_user_meta_data->>'brokerage'),
    new.raw_user_meta_data->>'reco_number',
    new.raw_user_meta_data->>'city',
    (select id from public.pricing_tiers where name = 'Standard' limit 1),
    v_ref
  );
  return new;
end $$;
