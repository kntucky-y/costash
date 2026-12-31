alter table public.years enable row level security;
alter table public.draws enable row level security;

-- Start from nothing. Supabase can grant new tables to the API roles by default.
revoke all on public.years, public.draws from anon, authenticated;
grant select, insert, update, delete on public.years, public.draws to service_role;

-- No insert or update grants: those changes only go through functions, so nobody can pick their
-- own number or draw ahead of time.
grant select, delete on public.years to authenticated;
grant select on public.draws to authenticated;

create policy "People see their own years" on public.years
  for select to authenticated using (user_id = (select auth.uid()));

create policy "People delete their own years" on public.years
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "People see their own draws" on public.draws
  for select to authenticated using (
    exists (select 1 from public.years where id = year_id and user_id = (select auth.uid()))
  );
