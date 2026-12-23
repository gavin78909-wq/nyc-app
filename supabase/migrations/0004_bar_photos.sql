-- Keeps Google's photo bill in check: counts photo loads per month and stops
-- at a cap. Only the bar-photo server function can use it.
-- Paste this whole file into Supabase: Dashboard > SQL Editor > New query > Run.

create table if not exists public.photo_usage (
  month text primary key, -- '2026-12', Google's billing time zone
  loads int not null default 0
);
alter table public.photo_usage enable row level security; -- no policies: nobody reads it from the app

-- Counts one load. False = this month's cap is used up, so don't call Google.
create or replace function public.take_photo_load(p_cap int)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  m text := to_char(now() at time zone 'America/Los_Angeles', 'YYYY-MM');
begin
  insert into public.photo_usage (month) values (m) on conflict (month) do nothing;
  update public.photo_usage set loads = loads + 1 where month = m and loads < p_cap;
  return found;
end $$;
revoke execute on function public.take_photo_load(int) from public, anon, authenticated;
