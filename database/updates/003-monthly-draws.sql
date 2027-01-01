-- For databases made before numbers could be drawn one month at a time. Run it once, after 002.
-- Years you already have keep their draws and carry on with the whole year's numbers.
begin;

create table ranges (
  year_id uuid not null references years (id) on delete cascade,
  first_day smallint not null check (first_day between 1 and 366),
  size smallint not null check (size between 1 and 366),
  primary key (year_id, first_day)
);

insert into ranges (year_id, first_day, size) select id, 1, total_days from years;

alter table draws
  add column first_day smallint not null default 1,
  drop constraint draws_year_id_number_key,
  add unique (year_id, first_day, number),
  add foreign key (year_id, first_day) references ranges (year_id, first_day) on delete cascade;

create function days_left_in_month(p_start date, p_day integer) returns integer
language sql immutable
as $$
  select min((p_start + make_interval(months => n))::date - p_start) - p_day + 1
  from generate_series(1, 12) as n
  where (p_start + make_interval(months => n))::date - p_start >= p_day;
$$;

drop function start_year(text, text, integer, boolean);

create function start_year(
  p_currency text,
  p_time_zone text,
  p_shares integer default 2,
  p_on_january_1 boolean default false,
  p_monthly boolean default false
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
  insert into ranges (year_id, first_day, size) values (
    v_id, 1, case when p_monthly then days_left_in_month(v_start, 1) else days_from(v_start) end
  );
  return v_id;
end;
$$;

create function choose_range(p_year_id uuid, p_day integer, p_monthly boolean) returns void
language plpgsql
as $$
declare
  v_year years;
begin
  select * into v_year from years
  where id = p_year_id
  for update;
  if not found then raise exception 'year_not_found'; end if;

  -- The other phone may have picked already.
  if p_day > v_year.total_days
    or p_day <> (select count(*) + 1 from draws where year_id = p_year_id)
    or exists (select 1 from ranges where year_id = p_year_id and first_day + size > p_day) then
    raise exception 'wrong_day';
  end if;
  if p_day > day_at(v_year.start_date, v_year.time_zone, now()) then
    raise exception 'too_early';
  end if;

  insert into ranges (year_id, first_day, size) values (
    p_year_id, p_day,
    case when p_monthly then days_left_in_month(v_year.start_date, p_day)
      else v_year.total_days - p_day + 1 end
  );
end;
$$;

create or replace function draw_number(p_year_id uuid, p_day integer) returns integer
language plpgsql
as $$
declare
  v_year years;
  v_range ranges;
  v_number integer;
begin
  select * into v_year from years
  where id = p_year_id
  for update;
  if not found then raise exception 'year_not_found'; end if;

  select number into v_number from draws where year_id = p_year_id and day = p_day;
  if found then return v_number; end if;

  if p_day > v_year.total_days
    or p_day <> (select count(*) + 1 from draws where year_id = p_year_id) then
    raise exception 'wrong_day';
  end if;
  if p_day > day_at(v_year.start_date, v_year.time_zone, now()) then
    raise exception 'too_early';
  end if;

  select * into v_range from ranges
  where year_id = p_year_id and first_day <= p_day and first_day + size > p_day;
  if not found then raise exception 'no_range'; end if;

  select n into v_number from generate_series(1, v_range.size) as n
  where not exists (
    select 1 from draws
    where year_id = p_year_id and first_day = v_range.first_day and number = n
  )
  order by random() limit 1;

  insert into draws (year_id, day, number, first_day)
  values (p_year_id, p_day, v_number, v_range.first_day);
  return v_number;
end;
$$;

commit;
