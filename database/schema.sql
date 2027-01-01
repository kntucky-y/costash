-- Everything the database needs. Paste it into the Neon SQL editor once, in a new project.

-- Shared by everyone who has the passphrase. The newest year is the current one.
create table years (
  id uuid primary key default gen_random_uuid(),
  currency text not null check (currency in ('PHP', 'USD', 'EUR', 'GBP', 'SGD', 'AUD', 'CAD', 'JPY')),
  time_zone text not null,
  start_date date not null,
  total_days smallint not null check (total_days in (365, 366)),
  created_at timestamptz not null default now(),
  -- How many times each number is saved: 1 for one amount together, 2 when each person saves it.
  shares smallint not null default 2 check (shares in (1, 2))
);

-- Which numbers are drawn on which days: a range of 31 starting on day 1 gives each number from 1 to
-- 31 once in the first 31 days. The next one starts on day 32, from 1 again.
create table ranges (
  year_id uuid not null references years (id) on delete cascade,
  first_day smallint not null check (first_day between 1 and 366),
  size smallint not null check (size between 1 and 366),
  primary key (year_id, first_day)
);

-- One small row per drawn day. A number counts as saved once saved_at is set.
create table draws (
  year_id uuid not null references years (id) on delete cascade,
  day smallint not null check (day between 1 and 366),
  number smallint not null check (number between 1 and 366),
  saved_at timestamptz,
  first_day smallint not null default 1,
  primary key (year_id, day),
  unique (year_id, first_day, number),
  foreign key (year_id, first_day) references ranges (year_id, first_day) on delete cascade
);

-- When someone tried a passphrase, to slow down guessing. Never holds more than 1,000 rows, and the
-- next try clears those older than an hour.
create table unlock_attempts (
  tried_at timestamptz not null default now(),
  -- Tells visitors apart by a scrambled address, never the address itself.
  client text not null default ''
);

-- Which day of the year it is where the person lives, starting at 1.
create function day_at(p_start date, p_time_zone text, p_at timestamptz) returns integer
language sql stable
as $$ select (p_at at time zone p_time_zone)::date - p_start + 1; $$;

-- 365, or 366 when the twelve months from the start include February 29.
create function days_from(p_start date) returns integer
language sql immutable
as $$ select (p_start + interval '1 year')::date - p_start; $$;

-- How many days are left in the year's current month, counting this one. Months run from the start
-- date, so a year from January 15 has one until February 14.
create function days_left_in_month(p_start date, p_day integer) returns integer
language sql immutable
as $$
  select min((p_start + make_interval(months => n))::date - p_start) - p_day + 1
  from generate_series(1, 12) as n
  where (p_start + make_interval(months => n))::date - p_start >= p_day;
$$;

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

-- Picks the numbers for the days after the last range: one month's, or the rest of the year's.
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

-- Asking for a day that's already drawn returns the same number, so double taps and two
-- phones drawing at once are safe.
create function draw_number(p_year_id uuid, p_day integer) returns integer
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

create function set_saved(p_year_id uuid, p_day integer, p_saved boolean) returns void
language plpgsql
as $$
begin
  update draws
  set saved_at = case when p_saved then coalesce(saved_at, now()) end
  where year_id = p_year_id and day = p_day;
  if not found then raise exception 'draw_not_found'; end if;
end;
$$;

-- Records a passphrase try and says whether it may go ahead: at most 20 an hour for each visitor.
-- shortcut: 1,000 an hour from everyone also blocks new devices, add a firewall if that happens.
create function allow_unlock(p_client text default '') returns boolean
language plpgsql
as $$
begin
  perform pg_advisory_xact_lock(2);
  delete from unlock_attempts where tried_at < now() - interval '1 hour';
  if (select count(*) from unlock_attempts where client = p_client) >= 20
    or (select count(*) from unlock_attempts) >= 1000 then
    return false;
  end if;
  insert into unlock_attempts (client) values (p_client);
  return true;
end;
$$;
