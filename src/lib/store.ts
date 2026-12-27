import { useSyncExternalStore } from "react";
import type { Daily, Entry, Found, Game, Prefs, State, Status } from "./types";

// The whole log lives here. In "cloud" mode changes go to the server; in "device" mode
// (before a database is connected) they stay in this browser.
type Store = Omit<State, "prefs" | "daily"> & { prefs: Prefs; daily: Daily; loaded: boolean; offline: boolean };
const SAVED = "juhilog-saved", DEVICE = "juhilog-device";
const get = <T>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? "null"); } catch { return null; } };
const put = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or private */ } };

const blank: Store = { mode: "device", canEdit: false, hasPasscode: false, sources: { igdb: false, vndb: true }, games: [], entries: [], prefs: { dayEnds: 4, anilistClient: "", anilistToken: null }, daily: { goals: [], tasks: [], checks: {}, rest: [] }, loaded: false, offline: false };
/** What a locked device is allowed to remember: nothing. */
const empty = () => ({ canEdit: false, games: [], entries: [], prefs: blank.prefs, daily: blank.daily });
const saved = get<State>(SAVED);
// Only a device that was unlocked last time gets to see its last visit.
let state: Store = saved && (saved.canEdit || saved.mode === "device") ? { ...blank, ...saved, loaded: true } : blank;
const listeners = new Set<() => void>();
export function set(part: Partial<Store>) {
  state = { ...state, ...part };
  if (state.loaded && !state.offline) put(SAVED, { mode: state.mode, canEdit: state.canEdit, hasPasscode: state.hasPasscode, sources: state.sources, games: state.games, entries: state.entries, daily: state.daily, prefs: { ...state.prefs, anilistToken: null } });
  if (state.mode === "device" && state.loaded) put(DEVICE, { games: state.games, entries: state.entries, daily: state.daily, prefs: state.prefs });
  listeners.forEach((f) => f());
}
export const useStore = () => useSyncExternalStore((f) => (listeners.add(f), () => listeners.delete(f)), () => state);
export const peek = () => state;

export class Oops extends Error { constructor(message: string, readonly status: number) { super(message); } }
export async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  let r: Response;
  try { r = await fetch(`/api/${path}`, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw new Oops("You're offline. Nothing was changed.", 0); }
  const data = await r.json().catch(() => null);
  if (!r.ok || !data) { if (r.status === 401 && path !== "unlock") set({ ...empty(), loaded: true }); throw new Oops(data?.error ?? "Something broke on my side. Try again in a moment.", r.status); }
  return data as T;
}

let latest = 0;
/** Tells a load that's still on its way not to overwrite what was just changed. */
export const touch = () => { latest++; };
const forgetAni = () => { try { for (const k of Object.keys(localStorage)) if (k.startsWith("juhilog-ani") || k === WAITING) localStorage.removeItem(k); } catch { /* fine */ } };

// Ticks made without signal wait here and go out later. Each one says "this task, this day, this many", so order and repeats don't matter.
const WAITING = "juhilog-waiting";
export const waiting = () => get<Record<string, number>>(WAITING) ?? {};
export const setWaiting = (w: Record<string, number>) => put(WAITING, w);
export function withWaiting(d: Daily): Daily {
  const checks = { ...d.checks };
  for (const [k, n] of Object.entries(waiting())) { const [day, id] = k.split("|"), on = { ...checks[day] }; if (n) on[id] = n; else delete on[id]; checks[day] = on; }
  return { ...d, checks };
}
export async function load() {
  const mine = ++latest;
  try {
    const s = await call<State>("state");
    if (mine !== latest) return;
    if (s.mode === "device") { const d = get<Partial<State>>(DEVICE); set({ ...s, games: d?.games ?? [], entries: d?.entries ?? [], prefs: d?.prefs ?? blank.prefs, daily: d?.daily ?? blank.daily, loaded: true, offline: false }); }
    else set({ ...s, prefs: s.prefs ?? blank.prefs, daily: withWaiting(s.daily ?? blank.daily), loaded: true, offline: false });
  } catch (e) { if (mine === latest) set({ offline: true, loaded: true, ...(saved || state.loaded ? {} : { mode: "cloud" as const }) }); if (!(e instanceof Oops && e.status === 0)) throw e; }
}

const now = () => new Date().toISOString();
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
type One = { game: Game; entries: Entry[] };
const merge = ({ game, entries }: One) => { latest++; set({ games: [game, ...state.games.filter((g) => g.id !== game.id)], entries: [...entries, ...state.entries.filter((e) => e.gameId !== game.id)].sort((a, b) => b.at.localeCompare(a.at)) }); };
const mine = (id: string) => state.entries.filter((e) => e.gameId === id);
const status = (gameId: string, body: Status): Entry => ({ id: crypto.randomUUID(), gameId, kind: "status", body, at: now() });

/** Moving a game to a shelf fills in the obvious dates for you. */
export function moved(g: Pick<Game, "startedAt" | "finishedAt" | "progress">, to: Status): Partial<Game> {
  return { status: to, ...(to === "playing" && !g.startedAt ? { startedAt: today() } : {}), ...(to === "finished" ? { progress: 100, ...(g.finishedAt ? {} : { finishedAt: today() }) } : {}) };
}

export async function add(found: Found, to: Status) {
  const base = { startedAt: null, finishedAt: null, progress: 0 }, id = crypto.randomUUID();
  const input = { ...found, id, ...base, ...moved(base, to), platform: found.meta.platforms.length === 1 ? found.meta.platforms[0] : null };
  if (state.mode === "device") {
    if (state.games.some((g) => g.source === found.source && g.sourceId === found.sourceId)) throw new Oops("That one's already in your log.", 400);
    merge({ game: { rating: null, hours: null, leftOff: "", notes: "", favorite: false, createdAt: now(), updatedAt: now(), ...input, status: to }, entries: [status(id, to)] });
  } else merge(await call<One>("games", "POST", input));
  return id;
}

export async function change(id: string, part: Partial<Game>) {
  const before = state.games.find((g) => g.id === id);
  if (!before) return;
  const after = { ...before, ...part, updatedAt: now() };
  if (state.mode === "device") return merge({ game: after, entries: part.status && part.status !== before.status ? [status(id, part.status), ...mine(id)] : mine(id) });
  latest++;
  set({ games: state.games.map((g) => (g.id === id ? after : g)) });
  try { merge(await call<One>(`games?id=${id}`, "PATCH", part)); }
  catch (e) { set({ games: state.games.map((g) => (g.id === id ? before : g)) }); throw e; }
}

export async function remove(id: string) {
  if (state.mode === "cloud") await call(`games?id=${id}`, "DELETE");
  const gone = { games: state.games.filter((g) => g.id === id), entries: mine(id) };
  latest++;
  set({ games: state.games.filter((g) => g.id !== id), entries: state.entries.filter((e) => e.gameId !== id) });
  return () => bringBack(gone);
}

export async function write(gameId: string, body: string) {
  const id = crypto.randomUUID();
  if (state.mode === "cloud") return merge(await call<One>("entries", "POST", { id, gameId, body }));
  set({ entries: [{ id, gameId, kind: "note", body: body.trim(), at: now() }, ...state.entries] });
}
export async function erase(id: string) {
  if (state.mode === "cloud") await call(`entries?id=${id}`, "DELETE");
  set({ entries: state.entries.filter((e) => e.id !== id) });
}

export async function bringBack(data: { games: Game[]; entries: Entry[]; daily?: Daily }) {
  if (state.mode === "cloud") { const { added } = await call<{ added: number }>("restore", "POST", data); await load(); return added; }
  if (!Array.isArray(data?.games) || data.games.some((g) => !g?.id || !g.title || !g.status)) throw new Oops("That doesn't look like a juhilog backup.", 400);
  const have = new Set(state.games.flatMap((g) => [g.id, `${g.source}:${g.sourceId}`])), fresh = data.games.filter((g) => !have.has(g.id) && !have.has(`${g.source}:${g.sourceId}`)), ids = new Set(fresh.map((g) => g.id));
  set({ ...(data.daily ? { daily: data.daily } : {}), games: [...fresh, ...state.games], entries: [...(data.entries ?? []).filter((e) => ids.has(e.gameId)), ...state.entries].sort((a, b) => b.at.localeCompare(a.at)) });
  return fresh.length;
}

export async function unlock(passcode: string) { await call("unlock", "POST", { passcode }); await load(); }
export async function lock() { await call("unlock", "DELETE"); forgetAni(); set(empty()); await load(); }

/** Games added before the database was connected. */
export const strays = () => { const d = get<{ games: Game[]; entries: Entry[]; daily?: Daily }>(DEVICE); return state.mode === "cloud" && d?.games.length ? d : null; };
export const forgetStrays = () => { try { localStorage.removeItem(DEVICE); } catch { /* fine */ } listeners.forEach((f) => f()); };
