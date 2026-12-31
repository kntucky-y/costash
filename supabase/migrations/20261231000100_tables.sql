create table public.years (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  currency text not null check (currency in ('PHP', 'USD', 'EUR', 'GBP', 'SGD', 'AUD', 'CAD', 'JPY')),
  time_zone text not null,
  start_date date not null,
  total_days smallint not null check (total_days in (365, 366)),
  created_at timestamptz not null default now()
);

create index years_user_id_idx on public.years (user_id, created_at desc);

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
