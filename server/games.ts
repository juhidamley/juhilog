import type { Query, Row } from "./db.js";
import { SOURCES, STATUSES, type Entry, type Game } from "../src/lib/types.js";

export class Bad extends Error {}

const COLUMNS: Record<string, string> = {
  title: "title", cover: "cover", coverFlag: "cover_flag", released: "released", meta: "meta", status: "status",
  rating: "rating", platform: "platform", hours: "hours", progress: "progress", leftOff: "left_off", notes: "notes",
  favorite: "favorite", startedAt: "started_at", finishedAt: "finished_at",
};

const text = (max: number) => (v: unknown) => {
  if (typeof v !== "string") throw new Bad("That should be text.");
  return v.slice(0, max);
};
const orNull = <T>(f: (v: unknown) => T) => (v: unknown) => (v === null || v === "" ? null : f(v));
const number = (min: number, max: number, whole = true) => (v: unknown) => {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max) throw new Bad(`That should be a number from ${min} to ${max}.`);
  return whole ? Math.round(v) : Math.round(v * 10) / 10;
};
const day = (v: unknown) => {
  if (typeof v !== "string" || !/^\d{4}-\d\d-\d\d$/.test(v) || Number.isNaN(Date.parse(v))) throw new Bad("That should be a date.");
  return v;
};
const link = (v: unknown) => {
  const s = text(600)(v);
  if (!/^https:\/\//.test(s)) throw new Bad("Links should start with https://");
  return s;
};
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 30).map((x: string) => x.slice(0, 60)) : []);

function meta(v: unknown) {
  const m = (v && typeof v === "object" ? v : {}) as Row;
  const out: Row = { platforms: list(m.platforms), genres: list(m.genres) };
  if (typeof m.developer === "string") out.developer = m.developer.slice(0, 120);
  if (typeof m.summary === "string") out.summary = m.summary.slice(0, 1500);
  if (typeof m.url === "string" && /^https:\/\//.test(m.url)) out.url = m.url.slice(0, 300);
  if (typeof m.minutes === "number" && m.minutes > 0) out.minutes = Math.round(m.minutes);
  return JSON.stringify(out);
}

const CLEAN: Record<string, (v: unknown) => unknown> = {
  title: (v) => {
    const s = text(200)(v).trim();
    if (!s) throw new Bad("It needs a title.");
    return s;
  },
  cover: orNull(link), coverFlag: Boolean, released: orNull(text(20)), meta,
  status: (v) => {
    if (!STATUSES.includes(v as never)) throw new Bad("That isn't one of the shelves.");
    return v;
  },
  rating: orNull(number(1, 10)), platform: orNull(text(40)), hours: orNull(number(0, 99999, false)), progress: number(0, 100),
  leftOff: text(300), notes: text(8000), favorite: Boolean, startedAt: orNull(day), finishedAt: orNull(day),
};

const uuid = (v: unknown) => {
  if (typeof v !== "string" || !/^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v)) throw new Bad("That id doesn't look right.");
  return v;
};

function clean(input: Row) {
  const out: Row = {};
  for (const key in COLUMNS) if (input[key] !== undefined) out[key] = CLEAN[key](input[key]);
  return out;
}

const SELECT = `select id, source, source_id as "sourceId", title, cover, cover_flag as "coverFlag", released, meta, status, rating,
  platform, hours, progress, left_off as "leftOff", notes, favorite, started_at::text as "startedAt", finished_at::text as "finishedAt",
  created_at as "createdAt", updated_at as "updatedAt" from games`;
const ENTRY = `select id, game_id as "gameId", kind, body, at from entries`;
const tidy = <T>(r: Row) => ({ ...r, ...(r.at ? { at: new Date(r.at).toISOString() } : { createdAt: new Date(r.createdAt).toISOString(), updatedAt: new Date(r.updatedAt).toISOString() }) }) as T;

/** Visitors get the shelf. Notes, "where I left off" and journal entries stay with Juhi. */
export async function everything(q: Query, owner: string, canEdit: boolean) {
  const games = (await q(`${SELECT} where owner = $1 order by updated_at desc`, [owner])).map((r) => tidy<Game>(r));
  const entries = (await q(`${ENTRY} where owner = $1 ${canEdit ? "" : "and kind = 'status'"} order by at desc limit 400`, [owner])).map((r) => tidy<Entry>(r));
  if (!canEdit) for (const g of games) { g.notes = ""; g.leftOff = ""; }
  return { games, entries };
}

export async function addGame(q: Query, owner: string, input: Row) {
  const id = uuid(input.id), source = input.source, sourceId = text(80)(input.sourceId);
  if (!SOURCES.includes(source)) throw new Bad("I don't know that game database.");
  const g = clean(input);
  if (!g.title || !g.status) throw new Bad("It needs a title and a shelf.");
  const keys = Object.keys(g), cols = ["id", "owner", "source", "source_id", ...keys.map((k) => COLUMNS[k])];
  const made = await q(
    `insert into games (${cols.join(", ")}) values (${cols.map((_, i) => `$${i + 1}`).join(", ")}) on conflict do nothing returning id`,
    [id, owner, source, sourceId, ...keys.map((k) => g[k])],
  );
  if (!made.length) throw new Bad("That one's already in your log.");
  await logStatus(q, owner, id, g.status);
  return oneGame(q, owner, id);
}

export async function changeGame(q: Query, owner: string, rawId: unknown, input: Row) {
  const id = uuid(rawId), g = clean(input), keys = Object.keys(g);
  const [before] = await q(`select status from games where owner = $1 and id = $2`, [owner, id]);
  if (!before) throw new Bad("I can't find that game.");
  if (keys.length)
    await q(`update games set ${keys.map((k, i) => `${COLUMNS[k]} = $${i + 3}`).join(", ")}, updated_at = now() where owner = $1 and id = $2`, [owner, id, ...keys.map((k) => g[k])]);
  if (g.status && g.status !== before.status) await logStatus(q, owner, id, g.status);
  return oneGame(q, owner, id);
}

export const removeGame = (q: Query, owner: string, id: unknown) => q(`delete from games where owner = $1 and id = $2`, [owner, uuid(id)]);

const logStatus = (q: Query, owner: string, id: string, status: string) =>
  q(`insert into entries (id, owner, game_id, kind, body) values ($1, $2, $3, 'status', $4)`, [crypto.randomUUID(), owner, id, status]);

async function oneGame(q: Query, owner: string, id: string) {
  const [g] = await q(`${SELECT} where owner = $1 and id = $2`, [owner, id]);
  const entries = await q(`${ENTRY} where owner = $1 and game_id = $2 order by at desc`, [owner, id]);
  return { game: tidy<Game>(g), entries: entries.map((r) => tidy<Entry>(r)) };
}

export async function addNote(q: Query, owner: string, input: Row) {
  const body = text(4000)(input.body).trim(), gameId = uuid(input.gameId);
  if (!body) throw new Bad("Write something first.");
  const made = await q(`insert into entries (id, owner, game_id, kind, body) select $1, $2, id, 'note', $4 from games where owner = $2 and id = $3 returning id`, [uuid(input.id), owner, gameId, body]);
  if (!made.length) throw new Bad("I can't find that game.");
  return oneGame(q, owner, gameId);
}

export const removeNote = (q: Query, owner: string, id: unknown) => q(`delete from entries where owner = $1 and id = $2 and kind = 'note'`, [owner, uuid(id)]);

/** Puts a backup back. Games that are already in the log are left alone. */
export async function restore(q: Query, owner: string, input: Row) {
  if (!Array.isArray(input.games) || input.games.length > 5000) throw new Bad("That doesn't look like a juhilog backup.");
  const games = input.games.map((raw: Row) => {
    if (!SOURCES.includes(raw?.source)) throw new Bad("That doesn't look like a juhilog backup.");
    const g = clean(raw), row: Row = { id: uuid(raw.id), source: raw.source, source_id: text(80)(raw.sourceId) };
    for (const k in COLUMNS) row[COLUMNS[k]] = g[k] ?? null;
    row.meta = JSON.parse(g.meta ?? "{}");
    row.cover_flag ??= false; row.favorite ??= false; row.progress ??= 0; row.left_off ??= ""; row.notes ??= "";
    if (!row.title || !row.status) throw new Bad("One of those games has no title or shelf.");
    for (const [k, c] of [["createdAt", "created_at"], ["updatedAt", "updated_at"]]) row[c] = Number.isNaN(Date.parse(raw[k])) ? new Date().toISOString() : raw[k];
    return row;
  });
  const added = await q(
    `insert into games (id, owner, source, source_id, title, cover, cover_flag, released, meta, status, rating, platform, hours, progress, left_off, notes, favorite, started_at, finished_at, created_at, updated_at)
     select id, $1, source, source_id, title, cover, cover_flag, released, meta, status, rating, platform, hours, progress, left_off, notes, favorite, started_at, finished_at, created_at, updated_at
     from jsonb_to_recordset($2::jsonb) as r(id uuid, source text, source_id text, title text, cover text, cover_flag boolean, released text, meta jsonb, status text, rating smallint, platform text, hours real, progress smallint, left_off text, notes text, favorite boolean, started_at date, finished_at date, created_at timestamptz, updated_at timestamptz)
     on conflict do nothing returning id`,
    [owner, JSON.stringify(games)],
  );
  const entries = (Array.isArray(input.entries) ? input.entries.slice(0, 20000) : [])
    .filter((e: Row) => ["status", "note"].includes(e?.kind) && typeof e.body === "string" && !Number.isNaN(Date.parse(e.at)))
    .map((e: Row) => ({ id: uuid(e.id), game_id: uuid(e.gameId), kind: e.kind, body: e.body.slice(0, 4000), at: e.at }));
  if (entries.length)
    await q(
      `insert into entries (id, owner, game_id, kind, body, at) select r.id, $1, r.game_id, r.kind, r.body, r.at
       from jsonb_to_recordset($2::jsonb) as r(id uuid, game_id uuid, kind text, body text, at timestamptz)
       join games g on g.id = r.game_id and g.owner = $1 on conflict do nothing`,
      [owner, JSON.stringify(entries)],
    );
  return added.length;
}
