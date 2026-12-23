-- Who may touch which table. New Supabase projects don't open tables to the
-- app by themselves, so this says it outright. The "own rows only" rules
-- (row level security) from the earlier files still apply on top.
-- Paste this whole file into Supabase: Dashboard > SQL Editor > New query > Run.

revoke all on public.credit_ledger, public.verifications, public.user_state,
  public.suggestions, public.photo_usage from anon, authenticated;

grant select on public.credit_ledger, public.verifications to authenticated;
grant select, insert, update on public.user_state to authenticated;
grant insert on public.suggestions to authenticated;

-- The server functions and the daily deal check.
grant select, insert, update, delete on public.credit_ledger, public.verifications, public.user_state,
  public.suggestions, public.photo_usage to service_role;
grant select on public.place_verification_stats to service_role;
grant execute on function public.spend_credit(uuid, int) to service_role;
grant execute on function public.take_photo_load(int) to service_role;
