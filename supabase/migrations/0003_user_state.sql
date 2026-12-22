-- What people save, plan and check in to, so it follows them to a new phone,
-- plus bars they suggest.
-- Paste this whole file into Supabase: Dashboard > SQL Editor > New query > Run.

create table if not exists public.user_state (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null check (pg_column_size(data) < 200000),
  updated_at timestamptz not null default now()
);
alter table public.user_state enable row level security;
drop policy if exists "own state" on public.user_state;
create policy "own state" on public.user_state
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Suggestions are read by you in the dashboard; people can only add their own.
create table if not exists public.suggestions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  bar text not null check (char_length(bar) between 2 and 120),
  area text check (char_length(area) <= 120),
  deal text not null check (char_length(deal) between 2 and 500),
  source_url text not null check (source_url ~* '^https?://' and char_length(source_url) <= 500),
  created_at timestamptz not null default now()
);
alter table public.suggestions enable row level security;
drop policy if exists "add own suggestion" on public.suggestions;
create policy "add own suggestion" on public.suggestions
  for insert with check (auth.uid() = user_id);
