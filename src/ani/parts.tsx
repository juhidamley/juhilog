import { useState, type ReactNode } from "react";
import { Icon, Posed } from "../art/Sprite";
import { ANI, POSES } from "../art/bunnies";
import { blip, yay } from "../lib/sound";
import { openMedia } from "../lib/route";
import { Cover, Hearts, Says, useToast, useTry } from "../ui";
import { LISTS, out, save, total, useAni, type Format, type Item, type Kind, type List, type Media } from "./api";
import { yearOf } from "./pick";

const FORMATS: Record<string, string> = { TV: "TV", TV_SHORT: "TV short", MOVIE: "Movie", SPECIAL: "Special", OVA: "OVA", ONA: "ONA", MUSIC: "Music", MANGA: "Manga", NOVEL: "Light novel", ONE_SHOT: "One shot" };
export const nice = (s: string | null | undefined) => (s ? FORMATS[s] ?? s.charAt(0) + s.slice(1).toLowerCase().replaceAll("_", " ") : "");
export const listName = (s: List, k: Kind) => (k === "MANGA" ? ANI[s].manga : ANI[s].name);
export const facts = (m: Media) => [nice(m.format), yearOf(m), m.averageScore ? `${m.averageScore}%` : ""].filter(Boolean).join(", ");
export const pic = (m: Pick<Media, "title" | "coverImage">) => ({ title: m.title.userPreferred, cover: m.coverImage.large, coverFlag: false });
export const unit = (m: Pick<Media, "type">) => (m.type === "ANIME" ? "episode" : "chapter");
export function until(at: number) { const s = at - Date.now() / 1000; if (s <= 0) return "out now"; const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600); return d ? `in ${d}d ${h}h` : h ? `in ${h}h` : `in ${Math.max(1, Math.round(s / 60))}m`; }
export function ago(at: number) { const s = Date.now() / 1000 - at; return s < 90 ? "just now" : s < 5400 ? `${Math.round(s / 60)}m ago` : s < 129600 ? `${Math.round(s / 3600)}h ago` : s < 2592000 ? `${Math.round(s / 86400)}d ago` : new Date(at * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }

/** AniList text is a mix of Markdown and HTML. This keeps the words, hides the spoilers, and never trusts the rest. */
export function words(raw: string) {
  const entity: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#039": "'", nbsp: " ", mdash: "—", ndash: "–", hellip: "…", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”" };
  return raw.replace(/<br\s*\/?>\s*/gi, "\n").replace(/<\/p>/gi, "\n\n").replace(/<[^>]+>/g, "").replace(/(img|youtube|webm)\d*%?\(([^)]*)\)/gi, (_, k: string) => `[${k.toLowerCase() === "img" ? "picture" : "video"}]`).replace(/!?\[([^\]]*)\]\((https?:[^)]*)\)/g, "$1").replace(/~~~/g, "").replace(/(\*\*|__)(.+?)\1/g, "$2").replace(/^#{1,6}\s*/gm, "").replace(/&(#?\w+);/g, (all, e: string) => entity[e] ?? all).replace(/\n{3,}/g, "\n\n").trim();
}
const Spoiler = ({ children }: { children: ReactNode }) => { const [on, set] = useState(false); return on ? <span className="spoiler on">{children}</span> : <button className="spoiler" onClick={() => set(true)}>Spoiler</button>; };
export const Prose = ({ text }: { text: string }) => <p className="prose">{words(text).split(/(~!.*?!~)/gs).map((t, i) => (t.startsWith("~!") ? <Spoiler key={i}>{t.slice(2, -2).trim()}</Spoiler> : t))}</p>;

/** Scores follow whichever style you picked on AniList. */
export function Score({ value, format, onChange }: { value: number; format: Format; onChange: (v: number) => void }) {
  if (format === "POINT_3") return <div className="faces" role="group" aria-label="Score">{([[1, "out", "Not for me"], [2, "open", "It's fine"], [3, "happy", "Loved it"]] as const).map(([n, face, label]) => <button key={n} type="button" aria-label={label} aria-pressed={value === n} onClick={() => { blip(); onChange(value === n ? 0 : n); }}><Posed pose={{ who: "malloc", face, extra: [] }} /></button>)}</div>;
  if (format === "POINT_5") return <Hearts size={34} value={value * 2 || null} onChange={(v) => onChange(v ? Math.ceil(v / 2) : 0)} />;
  if (format === "POINT_10") return <Hearts size={34} value={value || null} onChange={(v) => onChange(v ?? 0)} />;
  const top = format === "POINT_100" ? 100 : 10;
  return <div className="line"><Hearts size={28} value={Math.round((value / top) * 10) || null} onChange={(v) => onChange(v ? (v * top) / 10 : 0)} /><input key={value} className="tiny" type="number" inputMode="decimal" aria-label={`Score out of ${top}`} min={0} max={top} step={top === 100 ? 1 : 0.1} defaultValue={value || ""} onBlur={(e) => { const n = Math.max(0, Math.min(top, Number(e.target.value) || 0)); if (n !== value) onChange(n); }} /></div>;
}
export const heartsOf = (score: number, f: Format) => (score ? Math.max(1, Math.round((score / { POINT_3: 3, POINT_5: 5, POINT_10: 10, POINT_10_DECIMAL: 10, POINT_100: 100 }[f]) * 10)) : null);

export function useSave() {
  const attempt = useTry(), toast = useToast();
  return async (m: Media, part: Partial<Item>) => { const e = await attempt(() => save(m, part)); if (e?.status === "COMPLETED" && part.status !== undefined ? part.status === "COMPLETED" : e?.status === "COMPLETED" && part.progress !== undefined) { yay(); toast(`${m.title.userPreferred}, finished! Malloc is so proud.`); } return e; };
}
export function PlusOne({ item }: { item: Item }) {
  const put = useSave(), [busy, setBusy] = useState(false), end = total(item.media), aired = out(item.media);
  if (end && item.progress >= end) return null;
  return <button className="go" disabled={busy || (aired !== null && item.progress >= aired)} aria-label={`One more ${unit(item.media)} of ${item.media.title.userPreferred}`} onClick={async () => { setBusy(true); blip(); await put(item.media, { progress: item.progress + 1 }); setBusy(false); }}>+1</button>;
}

export function Card({ m, note }: { m: Media; note?: ReactNode }) {
  const { items, me } = useAni(), mine = items.find((i) => i.mediaId === m.id), f = me?.mediaListOptions.scoreFormat ?? "POINT_10";
  return <button className="card" onClick={() => openMedia(m.id)}><span className="art"><Cover game={pic(m)} />{mine && <Posed pose={ANI[mine.status]} className="badge" label={listName(mine.status, m.type)} />}{m.isFavourite && <span className="fav" role="img" aria-label="Favorite">♥</span>}</span><span className="name">{m.title.userPreferred}</span>{note ?? (mine?.score ? <Hearts value={heartsOf(mine.score, f)} size={16} /> : <small>{facts(m)}</small>)}</button>;
}
export const Grid = ({ list }: { list: Media[] }) => <ul className="grid">{list.map((m) => <li key={m.id}><Card m={m} /></li>)}</ul>;
export const Row = ({ list }: { list: Media[] }) => <ul className="scroller">{list.map((m) => <li key={m.id}><Card m={m} /></li>)}</ul>;
export const ListPick = ({ value, kind, onPick }: { value?: List; kind: Kind; onPick: (s: List) => void }) => <div className="shelves" role="group" aria-label="List">{LISTS.map((s) => <button key={s} type="button" aria-pressed={value === s} onClick={() => { blip(); onPick(s); }}><Posed pose={ANI[s]} /><span>{listName(s, kind)}</span></button>)}</div>;
export const Trouble = ({ error, again }: { error: string; again?: () => void }) => <div className="empty"><Posed pose={ANI.DROPPED} /><p>{error}</p>{again && <button onClick={again}>Try again</button>}</div>;
export const Loading = () => <Says who="clover">Fetching from AniList…</Says>;
export const Face = ({ src, name }: { src: string | null; name: string }) => (src ? <img className="face" src={src} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="face" aria-label={name}><Icon name="paw" /></span>);
export const CARROT = POSES.carrot;
