import type { Item, Kind, List, Media } from "./api";

/** Manga has no season, so its year comes from when it started. */
export const yearOf = (m: Media) => m.seasonYear ?? m.startDate?.year ?? null;

export type Tags = Map<number, string[]>;
type Raw = Record<"anime" | "manga", { lists: { entries: { media: { id: number; tags: { name: string; rank: number | null; isMediaSpoiler: boolean | null; isAdult: boolean | null }[] | null } | null }[] }[] | null } | null>;
/** Which tags really describe each title. Spoiler tags are left out, so the filters never give anything away. */
export function readTags(raw: Raw, adult: boolean): Tags {
  const all: Tags = new Map();
  for (const l of [...(raw.anime?.lists ?? []), ...(raw.manga?.lists ?? [])]) for (const { media: m } of l.entries) if (m && !all.has(m.id)) all.set(m.id, (m.tags ?? []).filter((t) => (t.rank ?? 0) >= 50 && !t.isMediaSpoiler && (adult || !t.isAdult)).map((t) => t.name));
  return all;
}

/** `yes` and `no` hold genres and tags together, since you think of them the same way. */
export type Filter = { kind: Kind | "BOTH"; from: List[]; custom: string; yes: string[]; no: string[]; every: boolean; format: string; longest: number; decade: number; score: number; air: "out" | "done" | "all" };
export const START: Filter = { kind: "ANIME", from: ["PLANNING", "PAUSED"], custom: "", yes: [], no: [], every: true, format: "", longest: 0, decade: 0, score: 0, air: "out" };
export const LENGTHS: Record<Kind, [number, string][]> = { ANIME: [[1, "Just one sitting"], [13, "Up to 13 episodes"], [26, "Up to 26 episodes"]], MANGA: [[20, "Up to 20 chapters"], [60, "Up to 60 chapters"], [120, "Up to 120 chapters"]] };

export const about = (i: Item, tags: Tags) => [...new Set([...i.media.genres, ...(tags.get(i.mediaId) ?? [])])];
/** Everything the filters agree on before genres and tags, which is what the tag counts are based on. */
export const base = (items: Item[], f: Filter) => items.filter(({ status, lists, media: m }) => {
  const year = yearOf(m), length = m.type === "ANIME" ? m.episodes : m.chapters;
  return (f.kind === "BOTH" || m.type === f.kind) && f.from.includes(status) && (!f.custom || Boolean(lists?.includes(f.custom))) && (!f.format || m.format === f.format) && (!f.longest || f.kind === "BOTH" || (length !== null && length <= f.longest))
    && (!f.decade || (year !== null && year >= f.decade && year < f.decade + 10)) && (!f.score || (m.averageScore ?? 0) >= f.score) && (f.air === "all" || (f.air === "done" ? m.status === "FINISHED" : m.status !== "NOT_YET_RELEASED"));
});
export const narrow = (items: Item[], f: Filter, tags: Tags, skip: number[] = []) => base(items, f).filter((i) => {
  if (skip.includes(i.mediaId)) return false;
  const has = new Set(about(i, tags)); return !f.no.some((t) => has.has(t)) && (!f.yes.length || (f.every ? f.yes.every((t) => has.has(t)) : f.yes.some((t) => has.has(t))));
});
export function counts(items: Item[], tags: Tags) { const n = new Map<string, number>(); for (const i of items) for (const t of about(i, tags)) n.set(t, (n.get(t) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); }
/** Tap once for yes, again for no, again to forget it. */
export const cycle = (f: Filter, t: string): Filter => (f.yes.includes(t) ? { ...f, yes: f.yes.filter((x) => x !== t), no: [...f.no, t] } : f.no.includes(t) ? { ...f, no: f.no.filter((x) => x !== t) } : { ...f, yes: [...f.yes, t] });
