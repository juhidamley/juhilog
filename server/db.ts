import { neon } from "@neondatabase/serverless";

export type Row = Record<string, any>;
export type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

let current: Query | null = null;
let ready: Promise<void> | null = null;

/** Tests and local dev plug in their own database here. */
export function useDatabase(q: Query | null) {
  current = q;
  ready = null;
}

/** Vercel can put a prefix on the name (STORAGE_DATABASE_URL), so any name with the right ending will do. */
export const databaseUrl = (env: Record<string, string | undefined> = process.env) =>
  env.DATABASE_URL || env.POSTGRES_URL || Object.entries(env).find(([name, value]) => /_(DATABASE|POSTGRES)_URL$/.test(name) && /^postgres(ql)?:/.test(value ?? ""))?.[1];

export const SCHEMA = [
  `create table if not exists games (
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
  )`,
  `create table if not exists entries (
    id uuid primary key,
    owner text not null default 'juhi',
    game_id uuid not null references games (id) on delete cascade,
    kind text not null check (kind in ('status', 'note')),
    body text not null default '',
    at timestamptz not null default now()
  )`,
  `create index if not exists entries_owner_at on entries (owner, at desc)`,
  `create table if not exists daily_goals (
    id uuid primary key,
    owner text not null default 'juhi',
    name text not null,
    icon text not null default 'daisy',
    weekly smallint not null default 0,
    sort real not null default 0,
    created_at timestamptz not null default now()
  )`,
  `create table if not exists daily_tasks (
    id uuid primary key,
    owner text not null default 'juhi',
    goal_id uuid references daily_goals (id) on delete set null,
    name text not null,
    times smallint not null default 1 check (times between 1 and 50),
    rules jsonb not null default '[]',
    once date,
    sort real not null default 0,
    created_at timestamptz not null default now()
  )`,
  `create table if not exists daily_checks (
    owner text not null default 'juhi',
    task_id uuid not null references daily_tasks (id) on delete cascade,
    day date not null,
    count smallint not null check (count between 1 and 50),
    primary key (task_id, day)
  )`,
  `create index if not exists daily_checks_owner_day on daily_checks (owner, day)`,
  `create table if not exists daily_rest (owner text not null default 'juhi', day date not null, primary key (owner, day))`,
  `create table if not exists settings (owner text not null default 'juhi', name text not null, value jsonb not null, primary key (owner, name))`,
  `create table if not exists unlock_attempts (who text not null, at timestamptz not null default now())`,
];

/** Returns a ready database, or null when none has been connected yet. */
export async function database(): Promise<Query | null> {
  if (!current) {
    const url = databaseUrl();
    if (!url) return null;
    const sql = neon(url);
    current = (text, params = []) => sql.query(text, params) as Promise<Row[]>;
  }
  const q = current;
  ready ??= (async () => {
    for (const statement of SCHEMA) await q(statement);
  })();
  try {
    await ready;
  } catch (error) {
    ready = null;
    throw error;
  }
  return q;
}
