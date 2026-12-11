-- The live deals feed.
-- Paste this whole file into Supabase: Dashboard > SQL Editor > New query > Run.
--
-- The daily deal check (scripts/refresh-deals.mjs on GitHub Actions) uploads
-- data/deals.json to the Storage bucket "feeds" as deals.json, and the app
-- downloads it from:
--   https://xxxx.supabase.co/storage/v1/object/public/feeds/deals.json
-- so new deals and "last checked" dates reach phones without an app update.

-- A public bucket: anyone can READ files in it (the deals are public anyway).
-- Only the service_role key, which lives in GitHub secrets and never in the
-- app, can upload or replace them. No extra policies are needed for that.
insert into storage.buckets (id, name, public)
values ('feeds', 'feeds', true)
on conflict (id) do nothing;
