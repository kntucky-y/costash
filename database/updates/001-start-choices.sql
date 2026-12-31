-- For databases made before years could start on January 1 or save each number once.
-- Run it once. Years you already have keep their start date and both people's shares.
begin;

alter table years add column shares smallint not null default 2 check (shares in (1, 2));

drop function start_year(text, text);

create function start_year(
  p_currency text,
  p_time_zone text,
  p_shares integer default 2,
  p_on_january_1 boolean default false
) returns uuid
language plpgsql
as $$
declare
  v_start date;
  v_id uuid;
begin
  if not exists (select 1 from pg_timezone_names where name = p_time_zone) then
    raise exception 'unknown_time_zone';
  end if;

  -- Two quick taps wait for each other, so only one year is made.
  perform pg_advisory_xact_lock(1);
  if exists (
    select 1 from years y
    where (select count(*) from draws d where d.year_id = y.id and d.saved_at is not null)
      < y.total_days
  ) then
    raise exception 'year_in_progress';
  end if;

  v_start := (now() at time zone p_time_zone)::date;
  -- The next January 1, or today when it is January 1.
  if p_on_january_1 then
    v_start := (date_trunc('year', v_start - 1) + interval '1 year')::date;
  end if;
  insert into years (currency, time_zone, start_date, total_days, shares)
  values (p_currency, p_time_zone, v_start, days_from(v_start), p_shares)
  returning id into v_id;
  return v_id;
end;
$$;

commit;
