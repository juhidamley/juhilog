import { useEffect, useRef, useState } from "react";
import { SHELF } from "../art/bunnies";
import { closeGame } from "../lib/route";
import { yay } from "../lib/sound";
import { change, erase, moved, remove, useStore, write } from "../lib/store";
import type { Game, Status } from "../lib/types";
import { Bar, Cover, Hearts, hours, Shelves, useToast, useTry, when, year } from "../ui";

/** An input that saves when you leave it, not on every key. */
function Field({ label, value, onSave, area, ...rest }: { label: string; value: string; onSave: (v: string) => void; area?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  const [v, set] = useState(value), typing = useRef(false), latest = useRef({ v, value, onSave });
  latest.current = { v, value, onSave };
  useEffect(() => { if (!typing.current) set(value); }, [value]);
  // Closing the window while still typing shouldn't lose what was typed.
  useEffect(() => () => { const l = latest.current; if (typing.current && l.v !== l.value) l.onSave(l.v); }, []);
  const props = { value: v, onFocus: () => { typing.current = true; }, onChange: (e: { target: { value: string } }) => set(e.target.value), onBlur: () => { typing.current = false; if (v !== value) onSave(v); } };
  return <label>{label}{area ? <textarea rows={3} {...props} /> : <input {...rest} {...props} />}</label>;
}

function Body({ g }: { g: Game }) {
  const { canEdit, entries } = useStore(), toast = useToast(), attempt = useTry(), [note, setNote] = useState(""), [slide, setSlide] = useState(g.progress), [sure, setSure] = useState(false), [show, setShow] = useState(false);
  useEffect(() => setSlide(g.progress), [g.progress]);
  const save = (p: Partial<Game>) => attempt(() => change(g.id, p)), log = entries.filter((e) => e.gameId === g.id);
  const move = async (s: Status) => { if (s === g.status) return; await save(moved(g, s)); if (s === "finished") { yay(); toast(`${g.title} is free! Malloc is so proud.`); } };
  const num = (v: string) => (v.trim() === "" ? null : Number(v)), facts = [year(g), g.meta.developer, g.meta.genres.slice(0, 3).join(", "), hours(g.meta.minutes) && `about ${hours(g.meta.minutes)} to finish`].filter(Boolean);
  return <>
    <div className="hero"><div><Cover game={g} show={show} />{g.coverFlag && g.cover && canEdit && <button className="link" onClick={() => setShow(!show)}>{show ? "Hide cover" : "Show cover"}</button>}</div><div><h2 id="sheet-title">{g.title}</h2><p className="quiet">{facts.join(", ")}</p><Hearts value={g.rating} size={34} onChange={canEdit ? (rating) => save({ rating }) : undefined} />
      {canEdit ? <button className="fav-button" aria-pressed={g.favorite} onClick={() => save({ favorite: !g.favorite })}>{g.favorite ? "♥ Favorite" : "♡ Favorite"}</button> : <p>{SHELF[g.status].name}</p>}</div></div>
    {canEdit ? <>
      <Shelves value={g.status} onPick={move} />
      <label className="slide"><span>Progress <b>{slide}%</b></span><input type="range" min={0} max={100} step={5} value={slide} onChange={(e) => setSlide(Number(e.target.value))} onPointerUp={() => slide !== g.progress && save({ progress: slide })} onKeyUp={() => slide !== g.progress && save({ progress: slide })} onBlur={() => slide !== g.progress && save({ progress: slide })} /></label>
      <Field label="Where I left off" value={g.leftOff} maxLength={300} placeholder="In front of the big door" onSave={(leftOff) => save({ leftOff })} />
      <div className="fields"><Field label="Hours" type="number" inputMode="decimal" min={0} step="any" value={g.hours?.toString() ?? ""} onSave={(v) => save({ hours: num(v) })} /><Field label="Platform" list="platforms" maxLength={40} value={g.platform ?? ""} onSave={(v) => save({ platform: v.trim() || null })} /><datalist id="platforms">{g.meta.platforms.map((p) => <option key={p} value={p} />)}</datalist>
        <Field label="Started" type="date" value={g.startedAt ?? ""} onSave={(v) => save({ startedAt: v || null })} /><Field label="Finished" type="date" value={g.finishedAt ?? ""} onSave={(v) => save({ finishedAt: v || null })} /></div>
      <Field label="Notes, just for you" area value={g.notes} onSave={(notes) => save({ notes })} />
      <h3>Journal</h3>
      <p className="quiet">Visitors can't see your journal, your notes or where you left off.</p>
      <form className="write" onSubmit={async (e) => { e.preventDefault(); if (note.trim() && (await attempt(async () => { await write(g.id, note); return true; }))) setNote(""); }}><textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What happened today?" aria-label="New journal entry" /><button className="go" disabled={!note.trim()}>Write it down</button></form>
    </> : <>{["playing", "hold", "dropped"].includes(g.status) && <div className="line"><Bar value={g.progress} label="Progress" /><b>{g.progress}%</b></div>}<p className="quiet">{[g.platform, g.hours && `${g.hours} hours`, g.startedAt && `started ${when(g.startedAt)}`, g.finishedAt && `finished ${when(g.finishedAt)}`].filter(Boolean).join(", ")}</p></>}
    {log.length > 0 && <ul className="journal">{log.map((e) => <li key={e.id} className={e.kind}><time dateTime={e.at}>{when(e.at)}</time><p>{e.kind === "status" ? `Moved to ${SHELF[e.body as Status]?.name.toLowerCase() ?? "a shelf"}` : e.body}</p>{canEdit && e.kind === "note" && <button className="link" onClick={() => attempt(() => erase(e.id))} aria-label="Erase this entry">Erase</button>}</li>)}</ul>}
    {g.meta.summary && <details><summary>What it's about</summary><p>{g.meta.summary}</p></details>}
    <div className="row end">{g.meta.url && <a className="button" href={g.meta.url} target="_blank" rel="noreferrer">{g.source === "vndb" ? "On VNDB" : "On IGDB"}</a>}
      {canEdit && (sure ? <><span>Really remove it?</span><button className="danger" onClick={async () => { const back = await attempt(() => remove(g.id)); if (back) { closeGame(); toast(`${g.title} is gone.`, { undo: () => void attempt(back) }); } }}>Remove</button><button onClick={() => setSure(false)}>Keep</button></> : <button onClick={() => setSure(true)}>Remove from juhilog</button>)}</div>
  </>;
}

export function GameSheet({ id }: { id: string }) {
  const { games } = useStore(), box = useRef<HTMLDialogElement>(null), g = games.find((x) => x.id === id);
  useEffect(() => { const d = box.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={box} className="window sheet" aria-labelledby="sheet-title" onCancel={(e) => { e.preventDefault(); closeGame(); }} onPointerDown={(e) => { if (e.target === box.current) closeGame(); }}>
      <header><button className="heart" onClick={closeGame} aria-label="Close">♥</button><h2 aria-hidden="true">{g ? SHELF[g.status].name : "Hm"}</h2></header>
      <div className="inside" tabIndex={-1} autoFocus>{g ? <Body key={g.id} g={g} /> : <p id="sheet-title">That game isn't here anymore.</p>}</div>
    </dialog>
  );
}
