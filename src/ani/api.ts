import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { savePrefs } from "../lib/daily";
import { today } from "../lib/store";
import { peek } from "../lib/store";
import { QUERIES } from "./queries";

export const LISTS = ["CURRENT", "PLANNING", "COMPLETED", "PAUSED", "DROPPED", "REPEATING"] as const;
export type List = (typeof LISTS)[number];
export type Kind = "ANIME" | "MANGA";
export type Fuzzy = { year: number | null; month: number | null; day: number | null };
export type Media = {
  id: number; type: Kind; format: string | null; status: string | null; episodes: number | null; chapters: number | null; volumes: number | null; season: string | null; seasonYear: number | null; startDate?: { year: number | null }; averageScore: number | null;
  isAdult: boolean; isFavourite: boolean; siteUrl: string; genres: string[]; title: { userPreferred: string }; coverImage: { large: string | null }; nextAiringEpisode: { airingAt: number; episode: number } | null;
};
export type Item = { id: number; mediaId: number; status: List; score: number; progress: number; progressVolumes: number | null; repeat: number; private: boolean; notes: string | null; updatedAt: number; createdAt: number; startedAt: Fuzzy; completedAt: Fuzzy; media: Media; lists?: string[] };
export type Person = { id: number; name: string; siteUrl: string; avatar: { large: string | null } };
export type Character = { id: number; name: { userPreferred: string }; image: { large: string | null }; siteUrl: string };
export type Full = Media & { description: string | null; duration: number | null; source: string | null; bannerImage: string | null; popularity: number; favourites: number; startDate: Fuzzy; endDate: Fuzzy; studios: { nodes: { name: string }[] }; mediaListEntry: Omit<Item, "media"> | null; trailer: { id: string; site: string } | null;
  externalLinks: { id: number; site: string; url: string | null; type: string | null }[]; relations: { edges: { relationType: string; node: Media }[] }; characters: { edges: { role: string; node: Character }[] }; recommendations: { nodes: { mediaRecommendation: Media | null }[] } };
type Stats = { count: number; meanScore: number; minutesWatched: number; episodesWatched: number; chaptersRead: number; volumesRead: number; genres: { genre: string; count: number }[] };
export type Format = "POINT_3" | "POINT_5" | "POINT_10" | "POINT_10_DECIMAL" | "POINT_100";
export type Me = Person & { bannerImage: string | null; unreadNotificationCount: number; options: { displayAdultContent: boolean }; mediaListOptions: { scoreFormat: Format }; statistics: { anime: Stats; manga: Stats }; favourites: { anime: { nodes: Media[] }; manga: { nodes: Media[] }; characters: { nodes: Character[] } } };
export type Activity = { __typename: "ListActivity" | "TextActivity"; id: number; createdAt: number; siteUrl: string; replyCount: number; likeCount: number; isLiked: boolean; user: Person; status?: string; progress?: string | null; media?: Pick<Media, "id" | "type" | "title" | "coverImage" | "isAdult">; text?: string };
export type Reply = { id: number; createdAt: number; text: string; likeCount: number; isLiked: boolean; user: Person };
export type Bell = { __typename: string; id: number; createdAt: number; context?: string; contexts?: string[]; episode?: number; activityId?: number; media?: Media; user?: Person; message?: { siteUrl: string }; thread?: { siteUrl: string } };

export class AniOops extends Error {}
const TOKEN = () => peek().prefs.anilistToken;

// AniList allows about thirty questions a minute. Two at a time, and if it asks for a breather it gets one.
let running = 0, resumeAt = 0; const line: (() => void)[] = [];
const turn = () => new Promise<void>((ok) => { if (running < 2) { running++; ok(); } else line.push(() => { running++; ok(); }); });
const leave = () => { running--; line.shift()?.(); };

export async function ask<T>(what: keyof typeof QUERIES, variables: Record<string, unknown> = {}, token = TOKEN()): Promise<T> {
  await turn();
  try {
    const wait = resumeAt - Date.now(); if (wait > 0) throw new AniOops(`AniList needs a breather. Try again in ${Math.ceil(wait / 1000)} seconds.`);
    let r: Response;
    try { r = await fetch("https://graphql.anilist.co", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ query: QUERIES[what], variables }) }); }
    catch { throw new AniOops(navigator.onLine ? "I couldn't reach AniList." : "You're offline, so AniList will have to wait."); }
    if (r.status === 429) { resumeAt = Date.now() + (Number(r.headers.get("retry-after")) || 60) * 1000; throw new AniOops("AniList needs a breather. Try again in a minute."); }
    const body = await r.json().catch(() => null) as { data?: T; errors?: { message: string; status?: number }[] } | null, bad = body?.errors?.[0];
    if (bad && /invalid token|unauthorized/i.test(bad.message)) throw new AniOops("AniList signed you out. Connect again in Settings.");
    if (bad || !body?.data) throw new AniOops(bad ? `AniList said: ${bad.message}` : "AniList isn't feeling well right now. Try again in a bit.");
    return body.data;
  } finally { leave(); }
}

// ---- your lists ----
export type Ani = { me: Me | null; items: Item[]; at: number; busy: boolean; error: string | null };
const KEEP = "juhilog-ani";
const kept = (): Ani => { try { const k = JSON.parse(localStorage.getItem(KEEP) ?? "null"); if (k?.me && peek().canEdit) return { ...k, busy: false, error: null }; } catch { /* start fresh */ } return { me: null, items: [], at: 0, busy: false, error: null }; };
let ani: Ani | null = null; const subs = new Set<() => void>();
const get = () => (ani ??= kept());
const set = (part: Partial<Ani>) => { ani = { ...get(), ...part }; if (ani.me) try { localStorage.setItem(KEEP, JSON.stringify({ me: ani.me, items: ani.items, at: ani.at })); } catch { /* a very big list; it just won't open offline */ } subs.forEach((f) => f()); };
export const forget = () => { ani = { me: null, items: [], at: 0, busy: false, error: null }; try { localStorage.removeItem(KEEP); } catch { /* fine */ } subs.forEach((f) => f()); };
export const useAni = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), get);
const format = () => get().me?.mediaListOptions.scoreFormat ?? "POINT_10";

type Lists = Record<"anime" | "manga", { lists: { name: string; isCustomList: boolean; entries: Item[] }[] | null } | null>;
/** An entry can sit in several of your custom lists, so they're folded into one. */
export function fold(raw: Lists) {
  const all = new Map<number, Item>();
  for (const l of [...(raw.anime?.lists ?? []), ...(raw.manga?.lists ?? [])]) for (const e of l.entries) { if (!e?.media) continue; const have = all.get(e.id) ?? { ...e, lists: [] as string[] }; if (l.isCustomList) have.lists!.push(l.name); all.set(e.id, have); }
  return [...all.values()].sort((a, b) => b.updatedAt - a.updatedAt);
}
let edits = 0;
export async function refresh(force = false) {
  const a = get(); if (!TOKEN() || a.busy || (!force && Date.now() - a.at < 120_000)) return;
  set({ busy: true, error: null }); const mine = edits;
  try {
    const { Viewer: me } = await ask<{ Viewer: Me }>("viewer"), raw = await ask<Lists>("lists", { user: me.id, format: me.mediaListOptions.scoreFormat });
    // If you changed something while this was loading, your change wins and the next refresh catches up.
    if (mine === edits) set({ me, items: fold(raw), at: Date.now(), busy: false }); else set({ me, busy: false });
  } catch (e) { set({ busy: false, error: (e as Error).message }); }
}
export const find = (mediaId: number) => get().items.find((i) => i.mediaId === mediaId);
export const total = (m: Media) => (m.type === "ANIME" ? m.episodes : m.chapters);
/** How many episodes are actually out. */
export const out = (m: Media) => (m.nextAiringEpisode ? m.nextAiringEpisode.episode - 1 : m.type === "ANIME" ? m.episodes : null);
export const fuzzy = (day: string | null): Fuzzy => { const [year, month, d] = day ? day.split("-").map(Number) : [null, null, null]; return { year, month, day: d }; };
export const sharp = (f: Fuzzy | null | undefined) => (f?.year && f.month && f.day ? `${f.year}-${String(f.month).padStart(2, "0")}-${String(f.day).padStart(2, "0")}` : "");

/** Fills in what AniList's own site would: start and finish dates, and finishing when you reach the end. */
export function plan(item: Pick<Item, "status" | "progress" | "startedAt" | "completedAt" | "repeat"> | undefined, m: Media, part: Partial<Item>, day: string): Partial<Item> {
  const next = { ...part }, end = total(m);
  if (next.progress !== undefined) { next.progress = Math.max(0, Math.min(end ?? 99999, next.progress)); if (end && next.progress === end && !part.status && item?.status !== "COMPLETED" && m.status !== "RELEASING") next.status = "COMPLETED"; else if (next.progress > 0 && !part.status && (!item || item.status === "PLANNING")) next.status = "CURRENT"; }
  if (next.status === "COMPLETED") { if (end && next.progress === undefined) next.progress = end; if (item?.status === "REPEATING") next.repeat = (item.repeat ?? 0) + 1; if (!sharp(item?.completedAt) && !next.completedAt) next.completedAt = fuzzy(day); }
  if (next.status === "CURRENT" && !sharp(item?.startedAt) && !next.startedAt) next.startedAt = fuzzy(day);
  if (next.status === "REPEATING" && item?.status === "COMPLETED" && next.progress === undefined) next.progress = 0;
  return next;
}
export async function save(m: Media, part: Partial<Item>) {
  const old = find(m.id), change = plan(old, m, part, today()); edits++;
  if (old) set({ items: get().items.map((i) => (i.id === old.id ? { ...i, ...change } : i)) });
  try {
    const { SaveMediaListEntry: e } = await ask<{ SaveMediaListEntry: Item }>("save", { mediaId: m.id, format: format(), ...change });
    set({ items: [{ ...e, lists: old?.lists ?? [] }, ...get().items.filter((i) => i.mediaId !== m.id)] }); stale("media"); return e;
  } catch (e) { if (old) set({ items: get().items.map((i) => (i.id === old.id ? old : i)) }); throw e; }
}
export async function drop(item: Item) { edits++; await ask("drop", { id: item.id }); set({ items: get().items.filter((i) => i.id !== item.id) }); stale("media"); }
export async function love(m: Media) {
  await ask("love", m.type === "ANIME" ? { anime: m.id } : { manga: m.id }); const on = !m.isFavourite, a = get(), k = m.type === "ANIME" ? "anime" as const : "manga" as const;
  if (a.me) set({ me: { ...a.me, favourites: { ...a.me.favourites, [k]: { nodes: on ? [...a.me.favourites[k].nodes, { ...m, isFavourite: true }] : a.me.favourites[k].nodes.filter((x) => x.id !== m.id) } } }, items: a.items.map((i) => (i.mediaId === m.id ? { ...i, media: { ...i.media, isFavourite: on } } : i)) });
  stale("media"); return on;
}
export const read = () => { const a = get(); if (a.me?.unreadNotificationCount) set({ me: { ...a.me, unreadNotificationCount: 0 } }); };

// ---- asking for a page, and remembering the answer for a few minutes ----
const answers = new Map<string, { at: number; data: unknown }>();
/** Old answers stay on screen until the new ones arrive. */
export const stale = (what: string) => { for (const [k, a] of answers) if (k.startsWith(what)) answers.set(k, { ...a, at: 0 }); };
export function useAsk<T>(what: keyof typeof QUERIES | null, variables: Record<string, unknown> = {}) {
  const key = what ? `${what}${JSON.stringify(variables)}` : "", latest = useRef(key), [, redraw] = useState(0), [error, setError] = useState<string | null>(null), have = answers.get(key);
  latest.current = key;
  const run = useCallback(async () => {
    if (!what) return; setError(null);
    try { const data = await ask<T>(what, variables); answers.set(key, { at: Date.now(), data }); if (latest.current === key) redraw((n) => n + 1); } catch (e) { if (latest.current === key) setError((e as Error).message); }
  }, [key]); // eslint-disable-line
  useEffect(() => { setError(null); if (!have || Date.now() - have.at > 300_000) void run(); }, [key]); // eslint-disable-line
  return { data: have?.data as T | undefined, error, again: run };
}

// ---- signing in ----
const STARTED = "juhilog-ani-started";
export function connect(client: string) { try { localStorage.setItem(STARTED, String(Date.now())); } catch { /* it'll just ask first */ } location.href = `https://anilist.co/api/v2/oauth/authorize?client_id=${encodeURIComponent(client)}&response_type=token`; }
/** AniList sends you back with the key in the address bar. Take it, and clean up at once. */
export function arrival(): { token: string; expected: boolean } | null {
  if (!location.hash.includes("access_token=")) { try { return JSON.parse(sessionStorage.getItem("juhilog-arrival") ?? "null"); } catch { return null; } }
  const token = new URLSearchParams(location.hash.slice(1)).get("access_token"); let expected = false;
  try { expected = Date.now() - Number(localStorage.getItem(STARTED) ?? 0) < 900_000; localStorage.removeItem(STARTED); } catch { /* ask first */ }
  history.replaceState(null, "", "/ani"); if (!token) return null;
  // If this device is still locked, it waits here until you've unlocked it. It never outlives the tab.
  try { sessionStorage.setItem("juhilog-arrival", JSON.stringify({ token, expected })); } catch { /* fine */ } return { token, expected };
}
export const settle = () => { try { sessionStorage.removeItem("juhilog-arrival"); } catch { /* fine */ } };
export const whose = async (token: string) => (await ask<{ Viewer: Me }>("viewer", {}, token)).Viewer;
export async function keep(token: string) { await savePrefs({ anilistToken: token }); settle(); forget(); await refresh(true); }
export async function disconnect() { await savePrefs({ anilistToken: null }); forget(); }
