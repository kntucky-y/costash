-- Shared by everyone who has the passphrase. The newest year is the current one.
create table public.years (
  id uuid primary key default gen_random_uuid(),
  currency text not null check (currency in ('PHP', 'USD', 'EUR', 'GBP', 'SGD', 'AUD', 'CAD', 'JPY')),
  time_zone text not null,
  start_date date not null,
  total_days smallint not null check (total_days in (365, 366)),
  created_at timestamptz not null default now()
);

-- One row per drawn day. A number counts as saved once saved_at is set.
create table public.draws (
  year_id uuid not null references public.years (id) on delete cascade,
  day smallint not null check (day between 1 and 366),
  number smallint not null check (number between 1 and 366),
  drawn_at timestamptz not null default now(),
  saved_at timestamptz,
  primary key (year_id, day),
  unique (year_id, number)
);

-- When someone tried a passphrase, to slow down guessing.
create table public.unlock_attempts (
  id bigint generated always as identity primary key,
  tried_at timestamptz not null default now()
);
