-- Accounts, deal verifications and AI credits.
-- Paste this whole file into Supabase: Dashboard > SQL Editor > New query > Run.

-- Every credit earned or spent is one row. Your balance is the sum.
create table if not exists public.credit_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  amount int not null,
  reason text not null, -- 'signup' | 'verify' | 'correction' | 'ask'
  created_at timestamptz not null default now()
);
create index if not exists credit_ledger_user on public.credit_ledger (user_id);

-- One row per "Is this deal still right?" answer.
create table if not exists public.verifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  place_id text not null,
  answer text not null check (answer in ('yes', 'no')),
  reason text check (reason in ('price', 'hours', 'gone', 'closed')),
  details text check (char_length(details) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists verifications_place on public.verifications (place_id, created_at desc);
create index if not exists verifications_user on public.verifications (user_id, created_at desc);

alter table public.credit_ledger enable row level security;
alter table public.verifications enable row level security;

-- You can read your own rows. All writes go through the functions below.
drop policy if exists "read own credits" on public.credit_ledger;
create policy "read own credits" on public.credit_ledger
  for select using (auth.uid() = user_id);
drop policy if exists "read own verifications" on public.verifications;
create policy "read own verifications" on public.verifications
  for select using (auth.uid() = user_id);

-- Starting credits for every new account.
create or replace function public.grant_signup_credits()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.credit_ledger (user_id, amount, reason) values (new.id, 10, 'signup');
  return new;
end $$;

drop trigger if exists on_auth_user_created_credits on auth.users;
create trigger on_auth_user_created_credits
  after insert on auth.users
  for each row execute function public.grant_signup_credits();

create or replace function public.credit_balance()
returns int language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount), 0)::int from public.credit_ledger where user_id = auth.uid();
$$;

-- Save an answer and award credits. One per place per user per day
-- (New York time). 5 credits, or 10 for a "no" that says what changed.
create or replace function public.submit_verification(
  p_place_id text, p_answer text, p_reason text default null, p_details text default null
)
returns table (earned int, balance int)
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  reward int;
begin
  if uid is null then raise exception 'Sign in to earn credits'; end if;
  if exists (
    select 1 from public.verifications
    where user_id = uid and place_id = p_place_id
      and (created_at at time zone 'America/New_York')::date = (now() at time zone 'America/New_York')::date
  ) then
    raise exception 'You already checked this spot today. Thanks!';
  end if;

  insert into public.verifications (user_id, place_id, answer, reason, details)
  values (uid, p_place_id, p_answer, p_reason, nullif(trim(p_details), ''));

  reward := case when p_answer = 'no' and coalesce(trim(p_details), '') <> '' then 10 else 5 end;
  insert into public.credit_ledger (user_id, amount, reason)
  values (uid, reward, case when reward = 10 then 'correction' else 'verify' end);

  return query select reward, public.credit_balance();
end $$;

-- Spend one credit (called by the ask-deals server function).
create or replace function public.spend_credit(p_user uuid, p_amount int default 1)
returns int language plpgsql security definer set search_path = public as $$
declare bal int;
begin
  select coalesce(sum(amount), 0) into bal from public.credit_ledger where user_id = p_user;
  if bal < p_amount then raise exception 'Out of credits'; end if;
  insert into public.credit_ledger (user_id, amount, reason) values (p_user, -p_amount, 'ask');
  return bal - p_amount;
end $$;
revoke execute on function public.spend_credit(uuid, int) from public, anon, authenticated;

-- Public "confirmed this week" counts per place (no user info).
create or replace view public.place_verification_stats as
  select place_id,
         count(*) filter (where answer = 'yes')::int as yes_7d,
         count(*) filter (where answer = 'no')::int as no_7d,
         max(created_at) filter (where answer = 'yes') as last_yes
  from public.verifications
  where created_at > now() - interval '7 days'
  group by place_id;
grant select on public.place_verification_stats to anon, authenticated;
