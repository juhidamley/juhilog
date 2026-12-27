-- The app creates these tables by itself the first time it runs.
-- This copy is here so you can read them. server/db.ts is the one that counts.
-- `owner` is always 'juhi' today. It exists so sign-in can be added later without moving any data.

create table if not exists games (
  id uuid primary key,
  owner text not null default 'juhi',
  source text not null check (source in ('igdb', 'vndb', 'manual')),
  source_id text not null,
  title text not null,
  cover text,
  cover_flag boolean not null default false,
  released text,
  meta jsonb not null default '{}',
  status text not null check (status in ('wishlist', 'backlog', 'playing', 'hold', 'finished', 'dropped')),
  rating smallint check (rating between 1 and 10),
  platform text,
  hours real check (hours >= 0),
  progress smallint not null default 0 check (progress between 0 and 100),
  left_off text not null default '',
  notes text not null default '',
  favorite boolean not null default false,
  started_at date,
  finished_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner, source, source_id)
);

create table if not exists entries (
  id uuid primary key,
  owner text not null default 'juhi',
  game_id uuid not null references games (id) on delete cascade,
  kind text not null check (kind in ('status', 'note')),
  body text not null default '',
  at timestamptz not null default now()
);

create index if not exists entries_owner_at on entries (owner, at desc);

create table if not exists daily_goals (
  id uuid primary key,
  owner text not null default 'juhi',
  name text not null,
  icon text not null default 'daisy',
  weekly smallint not null default 0,
  sort real not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists daily_tasks (
  id uuid primary key,
  owner text not null default 'juhi',
  goal_id uuid references daily_goals (id) on delete set null,
  name text not null,
  times smallint not null default 1 check (times between 1 and 50),
  rules jsonb not null default '[]',
  once date,
  sort real not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists daily_checks (
  owner text not null default 'juhi',
  task_id uuid not null references daily_tasks (id) on delete cascade,
  day date not null,
  count smallint not null check (count between 1 and 50),
  primary key (task_id, day)
);

create index if not exists daily_checks_owner_day on daily_checks (owner, day);

create table if not exists daily_rest (owner text not null default 'juhi', day date not null, primary key (owner, day));

create table if not exists settings (owner text not null default 'juhi', name text not null, value jsonb not null, primary key (owner, name));

create table if not exists unlock_attempts (who text not null, at timestamptz not null default now());
