import { useEffect, useState } from "react";
import { closeSheet, go, href, openMedia } from "../lib/route";
import { useStore } from "../lib/store";
import { Cover, Sheet, useToast, useTry } from "../ui";
import { drop, find, fuzzy, love, sharp, total, useAni, useAsk, type Full, type Item } from "./api";
import { Face, facts, listName, ListPick, Loading, nice, pic, Prose, Row, Score, Trouble, unit, until, useSave } from "./parts";

function Edit({ m, item }: { m: Full; item: Item }) {
  const put = useSave(), attempt = useTry(), toast = useToast(), { me } = useAni(), [sure, setSure] = useState(false), end = total(m), num = (v: string) => Math.max(0, Math.round(Number(v)) || 0);
  const [at, setAt] = useState(item.progress); useEffect(() => setAt(item.progress), [item.progress]);
  const reach = (n: number) => { const to = Math.max(0, Math.min(end ?? 99999, n)); setAt(to); if (to !== item.progress) void put(m, { progress: to }); };
  return <>
    <Score value={item.score} format={me?.mediaListOptions.scoreFormat ?? "POINT_10"} onChange={(score) => put(m, { score })} />
    <div className="stepper"><span>{m.type === "ANIME" ? "Episode" : "Chapter"}</span><button aria-label="One less" disabled={!at} onClick={() => reach(at - 1)}>−</button><input type="number" inputMode="numeric" aria-label={`${unit(m)}s so far`} min={0} max={end ?? undefined} value={at} onChange={(e) => setAt(num(e.target.value))} onBlur={() => reach(at)} />{end ? <b>of {end}</b> : null}<button className="go" aria-label="One more" disabled={Boolean(end && at >= end)} onClick={() => reach(at + 1)}>+1</button></div>
    <details><summary>Dates, notes and the rest</summary><div className="fields">
      {m.type === "MANGA" && <label>Volumes<input type="number" inputMode="numeric" min={0} key={`v${item.progressVolumes}`} defaultValue={item.progressVolumes ?? 0} onBlur={(e) => num(e.target.value) !== item.progressVolumes && put(m, { progressVolumes: num(e.target.value) })} /></label>}
      <label>Started<input type="date" key={`s${sharp(item.startedAt)}`} defaultValue={sharp(item.startedAt)} onBlur={(e) => e.target.value !== sharp(item.startedAt) && put(m, { startedAt: fuzzy(e.target.value || null) })} /></label><label>Finished<input type="date" key={`f${sharp(item.completedAt)}`} defaultValue={sharp(item.completedAt)} onBlur={(e) => e.target.value !== sharp(item.completedAt) && put(m, { completedAt: fuzzy(e.target.value || null) })} /></label>
      <label>{m.type === "ANIME" ? "Rewatches" : "Rereads"}<input type="number" inputMode="numeric" min={0} key={`r${item.repeat}`} defaultValue={item.repeat} onBlur={(e) => num(e.target.value) !== item.repeat && put(m, { repeat: num(e.target.value) })} /></label></div>
      <label>Notes on AniList<textarea rows={3} key={`n${item.notes}`} defaultValue={item.notes ?? ""} onBlur={(e) => e.target.value !== (item.notes ?? "") && put(m, { notes: e.target.value })} /></label>
      <div className="row"><button aria-pressed={item.private} onClick={() => put(m, { private: !item.private })}>{item.private ? "Hidden from others" : "Visible to others"}</button>{sure ? <button className="danger" onClick={async () => { if (await attempt(async () => { await drop(item); return true; })) toast("Taken off your list."); }}>Really remove it?</button> : <button onClick={() => setSure(true)}>Remove from my list</button>}</div></details>
  </>;
}

export function MediaSheet({ id }: { id: number }) {
  const { prefs } = useStore(), { me, items } = useAni(), { data, error, again } = useAsk<{ Media: Full }>(prefs.anilistToken && me ? "media" : null, { id, format: me?.mediaListOptions.scoreFormat }), put = useSave(), attempt = useTry(), m = data?.Media, mine = find(id) ?? items.find((i) => i.mediaId === id), [fav, setFav] = useState<boolean | null>(null);
  useEffect(() => setFav(null), [id]); const loved = fav ?? m?.isFavourite ?? false;
  return <Sheet title={mine ? listName(mine.status, mine.media.type) : m ? nice(m.type) : "One second"} onClose={closeSheet}>
    {error ? <Trouble error={error} again={again} /> : !m ? (mine ? <div className="hero"><Cover game={pic(mine.media)} /><div><h2>{mine.media.title.userPreferred}</h2><p className="quiet">{facts(mine.media)}</p></div></div> : <Loading />) : <div key={m.id}>
      <div className="hero"><Cover game={pic(m)} /><div><h2>{m.title.userPreferred}</h2><p className="quiet">{[facts(m), m.studios.nodes[0]?.name, total(m) ? `${total(m)} ${unit(m)}s` : nice(m.status)].filter(Boolean).join(", ")}</p>{m.nextAiringEpisode && <p>Episode {m.nextAiringEpisode.episode} {until(m.nextAiringEpisode.airingAt)}</p>}<button className="fav-button" aria-pressed={loved} onClick={async () => { setFav(!loved); const on = await attempt(() => love({ ...m, isFavourite: loved })); setFav(on ?? loved); }}>{loved ? "♥ Favorite" : "♡ Favorite"}</button></div></div>
      <ListPick value={mine?.status} kind={m.type} onPick={(s) => s !== mine?.status && put(m, { status: s })} />
      {mine && <Edit m={m} item={mine} />}
      {m.description && <><h3>What it's about</h3><Prose text={m.description} /></>}
      <p className="quiet">{m.genres.join(", ")}</p>
      {m.relations.edges.length > 0 && <><h3>Related</h3><ul className="scroller">{m.relations.edges.filter((e) => !e.node.isAdult).map((e) => <li key={`${e.node.id}${e.relationType}`}><button className="card" onClick={() => openMedia(e.node.id)}><span className="art"><Cover game={pic(e.node)} /></span><span className="name">{e.node.title.userPreferred}</span><small>{nice(e.relationType)}, {nice(e.node.format)}</small></button></li>)}</ul></>}
      {m.characters.edges.length > 0 && <><h3>Characters</h3><ul className="people">{m.characters.edges.map((c) => <li key={c.node.id}><a href={c.node.siteUrl} target="_blank" rel="noreferrer"><Face src={c.node.image.large} name={c.node.name.userPreferred} /><small>{c.node.name.userPreferred}</small></a></li>)}</ul></>}
      {m.recommendations.nodes.some((r) => r.mediaRecommendation) && <><h3>If you liked this</h3><Row list={m.recommendations.nodes.map((r) => r.mediaRecommendation).filter((x): x is NonNullable<typeof x> => Boolean(x && !x.isAdult))} /></>}
      <div className="row end">{m.externalLinks.filter((l) => l.type === "STREAMING" && l.url?.startsWith("https://")).slice(0, 5).map((l) => <a key={l.id} className="button" href={l.url!} target="_blank" rel="noreferrer">{l.site}</a>)}{m.trailer?.site === "youtube" && <a className="button" href={`https://www.youtube.com/watch?v=${encodeURIComponent(m.trailer.id)}`} target="_blank" rel="noreferrer">Trailer</a>}<a className="button" href={m.siteUrl} target="_blank" rel="noreferrer">On AniList</a></div>
    </div>}
    {!prefs.anilistToken && <button className="go" onClick={() => go(href("ani"))}>Connect AniList</button>}
  </Sheet>;
}
