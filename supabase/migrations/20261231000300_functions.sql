create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- Which day of the year it is where the person lives, starting at 1.
create function private.day_at(p_start date, p_time_zone text, p_at timestamptz) returns integer
language sql stable set search_path = ''
as $$ select (p_at at time zone p_time_zone)::date - p_start + 1; $$;

-- 365, or 366 when the twelve months from the start include February 29.
create function private.days_from(p_start date) returns integer
language sql immutable set search_path = ''
as $$ select (p_start + interval '1 year')::date - p_start; $$;

-- Lets the API return "today" as a column of a year.
create function public.today(public.years) returns integer
language sql stable set search_path = ''
as $$ select private.day_at($1.start_date, $1.time_zone, now()); $$;

create function public.start_year(p_currency text, p_time_zone text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_start date;
  v_id uuid;
begin
  if v_user is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_time_zone) then
    raise exception 'unknown_time_zone';
  end if;

  -- Two quick taps wait for each other, so only one year is made.
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  if exists (
    select 1 from public.years y
    where y.user_id = v_user
      and (select count(*) from public.draws d where d.year_id = y.id and d.saved_at is not null)
        < y.total_days
  ) then
    raise exception 'year_in_progress';
  end if;

  v_start := (now() at time zone p_time_zone)::date;
  insert into public.years (user_id, currency, time_zone, start_date, total_days)
  values (v_user, p_currency, p_time_zone, v_start, private.days_from(v_start))
  returning id into v_id;
  return v_id;
end;
$$;

-- Asking for a day that's already drawn returns the same number, so double taps and retries are safe.
create function public.draw_number(p_year_id uuid, p_day integer) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_year public.years;
  v_number integer;
begin
  select * into v_year from public.years
  where id = p_year_id and user_id = auth.uid()
  for update;
  if not found then raise exception 'year_not_found'; end if;

  select number into v_number from public.draws where year_id = p_year_id and day = p_day;
  if found then return v_number; end if;

  if p_day > v_year.total_days
    or p_day <> (select count(*) + 1 from public.draws where year_id = p_year_id) then
    raise exception 'wrong_day';
  end if;
  if p_day > private.day_at(v_year.start_date, v_year.time_zone, now()) then
    raise exception 'too_early';
  end if;

  select n into v_number from generate_series(1, v_year.total_days) as n
  where not exists (select 1 from public.draws where year_id = p_year_id and number = n)
  order by random() limit 1;

  insert into public.draws (year_id, day, number) values (p_year_id, p_day, v_number);
  return v_number;
end;
$$;

create function public.set_saved(p_year_id uuid, p_day integer, p_saved boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.draws d
  set saved_at = case when p_saved then coalesce(d.saved_at, now()) end
  from public.years y
  where y.id = d.year_id and y.user_id = auth.uid() and d.year_id = p_year_id and d.day = p_day;
  if not found then raise exception 'draw_not_found'; end if;
end;
$$;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated, service_role;
revoke all on function
  public.today(public.years),
  public.start_year(text, text),
  public.draw_number(uuid, integer),
  public.set_saved(uuid, integer, boolean)
from public, anon;
grant execute on function
  public.today(public.years),
  public.start_year(text, text),
  public.draw_number(uuid, integer),
  public.set_saved(uuid, integer, boolean)
to authenticated;
grant execute on function public.today(public.years) to service_role;
