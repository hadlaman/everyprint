-- Run after a SinaLite catalogue pull: closes the temporary browser insert into sinalite_capture.
drop policy if exists "temp capture insert" on public.sinalite_capture;
revoke insert on public.sinalite_capture from anon, authenticated;
