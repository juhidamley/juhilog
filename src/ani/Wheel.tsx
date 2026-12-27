import { useMemo, useState } from "react";
import { Posed } from "../art/Sprite";
import { ANI } from "../art/bunnies";
import { go, href, openMedia } from "../lib/route";
import { blip } from "../lib/sound";
import { reveal, Spinner } from "../spinner";
import { Cover, Pick, Says, useToast, Window } from "../ui";
import { LISTS, refresh, total, useAni, useAsk, type Item, type List } from "./api";
import { facts, listName, Loading, nice, pic, Trouble, unit, useSave } from "./parts";
import { base, counts, cycle, LENGTHS, narrow, readTags, START, yearOf, type Filter } from "./pick";

const KEEP = "juhilog-ani-wheel";
const saved = (): Filter => { try { return { ...START, ...JSON.parse(localStorage.getItem(KEEP) ?? "{}") }; } catch { return START; } };

export function AniWheel() {
  const { items, me, error } = useAni(), put = useSave(), toast = useToast(), [f, setF] = useState(saved), [skip, setSkip] = useState<number[]>([]), [won, setWon] = useState<Item | null>(null), [look, setLook] = useState("");
  const raw = useAsk<Parameters<typeof readTags>[0]>(me ? "tags" : null, { user: me?.id }), tags = useMemo(() => (raw.data ? readTags(raw.data, me?.options.displayAdultContent ?? false) : new Map<number, string[]>()), [raw.data, me?.options.displayAdultContent]);
  const change = (part: Partial<Filter>) => { const next = { ...f, ...part }; setWon(null); setF(next); try { localStorage.setItem(KEEP, JSON.stringify(next)); } catch { /* fine */ } };
  const some = useMemo(() => base(items, f), [items, f]), pool = useMemo(() => narrow(items, f, tags, skip), [items, f, tags, skip]), words = useMemo(() => counts(some, tags), [some, tags]), slices = useMemo(() => pool.map((i) => ({ id: String(i.mediaId), title: i.media.title.userPreferred })), [pool]);
  const kinds = items.filter((i) => f.kind === "BOTH" || i.media.type === f.kind), formats = [...new Set(kinds.map((i) => i.media.format).filter(Boolean) as string[])].sort(), custom = [...new Set(kinds.flatMap((i) => i.lists ?? []))].sort(), decades = [...new Set(kinds.map((i) => yearOf(i.media)).filter(Boolean).map((y) => Math.floor(y! / 10) * 10))].sort((a, b) => b - a);
  if (!me) return <Window title="Spin the wheel">{error ? <Trouble error={error} again={() => refresh(true)} /> : <Loading />}</Window>;
  const find = look.trim().toLowerCase(), chosen = [...f.yes, ...f.no], many = new Map(words), shown = [...chosen, ...words.map(([t]) => t).filter((t) => !chosen.includes(t) && t.toLowerCase().includes(find)).slice(0, find ? 30 : 16)];
  const kind = f.kind === "MANGA" ? "MANGA" : "ANIME", touched = JSON.stringify({ ...f, kind: START.kind }) !== JSON.stringify(START);
  const start = async (i: Item) => { if (i.status === "CURRENT" || i.status === "REPEATING") return openMedia(i.mediaId); if (await put(i.media, { status: i.status === "COMPLETED" ? "REPEATING" : "CURRENT" })) { toast(`${i.media.title.userPreferred} it is. Clover's making popcorn.`); go(href("ani/home")); } };
  return (
    <div className="columns"><div className="main"><Window title="Spin the wheel">
      <Pick label="Kind" value={f.kind} onPick={(k) => change({ kind: k, format: "", longest: 0, custom: "" })} options={[["ANIME", "Anime"], ["MANGA", "Manga"], ["BOTH", "Both"]]} />
      {pool.length ? <Spinner slices={slices} won={won?.media.title.userPreferred} noun="title" who="clover" onStart={() => setWon(null)} onWon={(id) => setWon(pool.find((i) => String(i.mediaId) === id) ?? null)} />
        : <div className="empty"><Posed pose={ANI.PLANNING} className="bob" /><p>{skip.length && narrow(items, f, tags).length ? "You've said no to all of them. Pixel is impressed." : "Nothing on your lists is all of that. Loosen something?"}</p><div className="row">{skip.length > 0 && <button className="go" onClick={() => setSkip([])}>Give them another chance</button>}{touched && <button onClick={() => change({ ...START, kind: f.kind })}>Clear the filters</button>}</div></div>}
      <div aria-live="assertive">{won && <div className="won" key={won.id} ref={reveal}><Cover game={pic(won.media)} /><div><p>The wheel says</p><h3>{won.media.title.userPreferred}</h3><p className="quiet">{[listName(won.status, won.media.type), facts(won.media), total(won.media) && `${total(won.media)} ${unit(won.media)}${total(won.media) === 1 ? "" : "s"}`].filter(Boolean).join(", ")}</p><p className="quiet">{won.media.genres.slice(0, 4).join(", ")}</p>
        <div className="row"><button className="go" onClick={() => start(won)}>{["CURRENT", "REPEATING"].includes(won.status) ? "Keep going" : won.media.type === "ANIME" ? "Watch this" : "Read this"}</button><button onClick={() => { setWon(null); setSkip([...skip, won.mediaId]); }}>Not today</button><button onClick={() => openMedia(won.mediaId)}>Look</button></div></div></div>}</div>
    </Window></div>
    <div className="aside">
      <Window title="What goes on it" side={<span className="count">{pool.length}</span>}>
        <div className="checks" role="group" aria-label="Lists">{LISTS.map((s: List) => <button key={s} aria-pressed={f.from.includes(s)} onClick={() => { blip(); change({ from: f.from.includes(s) ? f.from.filter((x) => x !== s) : [...f.from, s] }); }}><Posed pose={ANI[s]} />{listName(s, kind)} <small>{kinds.filter((i) => i.status === s).length}</small></button>)}</div>
        <h3>Genres and tags</h3><p className="quiet">Tap for yes, tap again for no.</p>
        <input type="search" value={look} onChange={(e) => setLook(e.target.value)} placeholder="Find a tag, like Royal Affairs" aria-label="Find a genre or tag" />
        <div className="tags" role="group" aria-label="Genres and tags">{shown.map((t) => { const yes = f.yes.includes(t), no = f.no.includes(t); return <button key={t} className={yes ? "yes" : no ? "no" : ""} aria-label={`${t}, ${yes ? "wanted" : no ? "not wanted" : "any"}`} onClick={() => { blip(); change(cycle(f, t)); }}>{yes ? "♥ " : no ? "✕ " : ""}{t} <small>{many.get(t) ?? 0}</small></button>; })}</div>
        {find && !words.some(([t]) => t.toLowerCase().includes(find)) && <p className="quiet">No tag like that on these lists.</p>}
        {!raw.data && <p className="tip">{raw.error ? <>{raw.error} Genres still work. <button className="link" onClick={raw.again}>Try the tags again</button></> : "Fetching tags. Genres work already."}</p>}
        {f.yes.length > 1 && <Pick label="How strict" value={f.every ? "every" : "any"} onPick={(v) => change({ every: v === "every" })} options={[["every", "All of these"], ["any", "Any of these"]]} />}
        <div className="fields">
          {f.kind !== "BOTH" && <label>Length<select value={f.longest} onChange={(e) => change({ longest: Number(e.target.value) })}><option value={0}>Any length</option>{LENGTHS[f.kind].map(([n, t]) => <option key={n} value={n}>{t}</option>)}</select></label>}
          <label>Format<select value={f.format} onChange={(e) => change({ format: e.target.value })}><option value="">Any format</option>{formats.map((x) => <option key={x} value={x}>{nice(x)}</option>)}</select></label>
          <label>From the<select value={f.decade} onChange={(e) => change({ decade: Number(e.target.value) })}><option value={0}>Any year</option>{decades.map((d) => <option key={d} value={d}>{d}s</option>)}</select></label>
          <label>Rated<select value={f.score} onChange={(e) => change({ score: Number(e.target.value) })}><option value={0}>Anything</option>{[60, 70, 75, 80, 85].map((n) => <option key={n} value={n}>{n}% or more</option>)}</select></label>
          <label>Release<select value={f.air} onChange={(e) => change({ air: e.target.value as Filter["air"] })}><option value="out">Out now</option><option value="done">Finished</option><option value="all">Unreleased too</option></select></label>
          {custom.length > 0 && <label>Your own list<select value={f.custom} onChange={(e) => change({ custom: e.target.value })}><option value="">Any</option>{custom.map((c) => <option key={c}>{c}</option>)}</select></label>}
        </div>
        {touched && <div className="row"><button onClick={() => change({ ...START, kind: f.kind })}>Clear the filters</button></div>}
        <Says who="pixel">{pool.length === 1 ? "One title. How suspenseful." : "Whatever it lands on, act surprised."}</Says>
      </Window></div></div>
  );
}
