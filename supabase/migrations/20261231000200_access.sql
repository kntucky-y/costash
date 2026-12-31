-- Only the server can reach the data, with the secret key. There are no policies on purpose, so the
-- public API roles see and change nothing.
alter table public.years enable row level security;
alter table public.draws enable row level security;
alter table public.unlock_attempts enable row level security;

-- Supabase can grant new tables to the API roles by default.
revoke all on public.years, public.draws, public.unlock_attempts from anon, authenticated;
grant select, insert, update, delete on public.years, public.draws, public.unlock_attempts
to service_role;
