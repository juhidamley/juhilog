import { useEffect, useRef, useState } from "react";
import { SHELF } from "../art/bunnies";
import { openGame } from "../lib/route";
import { yay } from "../lib/sound";
import { add, call, useStore } from "../lib/store";
import type { Found, Status } from "../lib/types";
import { Cover, hours, Says, Shelves, useToast, useTry, Window, year } from "../ui";

type Results = { igdb: Found[]; vndb: Found[]; trouble: string[] };

function Result({ found, open, onOpen }: { found: Found; open: boolean; onOpen: () => void }) {
  const { games } = useStore(), toast = useToast(), attempt = useTry(), [busy, setBusy] = useState(false);
  const have = games.find((g) => g.source === found.source && g.sourceId === found.sourceId);
  const put = async (s: Status) => { setBusy(true); const id = await attempt(() => add(found, s)); setBusy(false); if (id) { yay(); toast(`${found.title} is on the ${SHELF[s].name.toLowerCase()} shelf.`); } };
  return (
    <li className={open ? "open" : ""}>
      <button className="plain found" aria-expanded={have ? undefined : open} onClick={() => (have ? openGame(have.id) : onOpen())}>
        <Cover game={found} /><span><b>{found.title}</b><small>{[year(found), found.meta.developer].filter(Boolean).join(", ")}</small><small>{[found.meta.platforms.slice(0, 5).join(", "), hours(found.meta.minutes) && `about ${hours(found.meta.minutes)}`].filter(Boolean).join(", ")}</small></span>
        <em>{have ? SHELF[have.status].short : open ? "Close" : "Add"}</em>
      </button>
      {open && !have && <div className="more">{found.meta.summary && <p>{found.meta.summary.length > 260 ? found.meta.summary.slice(0, 258) + "…" : found.meta.summary}</p>}<p className="quiet">Which shelf?</p><Shelves onPick={put} busy={busy} /></div>}
    </li>
  );
}

export function Add() {
  const { sources, mode, canEdit } = useStore(), attempt = useTry(), toast = useToast();
  const [q, setQ] = useState(""), [found, setFound] = useState<Results | null>(null), [busy, setBusy] = useState(false), [open, setOpen] = useState(""), [hand, setHand] = useState(false), [title, setTitle] = useState(""), [cover, setCover] = useState("");
  const latest = useRef(0);
  useEffect(() => {
    const words = q.trim(), mine = ++latest.current;
    if (words.length < 2) { setFound(null); setBusy(false); return; }
    setBusy(true);
    const t = setTimeout(async () => { const r = await attempt(() => call<Results>(`search?q=${encodeURIComponent(words)}`)); if (mine === latest.current) { setFound(r ?? null); setBusy(false); } }, 420);
    return () => clearTimeout(t);
  }, [q, attempt]);
  if (!canEdit) return <Window title="Add a game"><Says who="clover">Only Juhi can put things on these shelves.</Says></Window>;
  const byHand = async (s: Status) => { const name = title.trim(); if (!name) return toast("It needs a title first.", { bad: true }); const id = await attempt(() => add({ source: "manual", sourceId: crypto.randomUUID(), title: name, cover: cover.trim() || null, coverFlag: false, released: null, meta: { platforms: [], genres: [] } }, s)); if (id) { yay(); setTitle(""); setCover(""); setHand(false); toast(`${name} is on the ${SHELF[s].name.toLowerCase()} shelf.`); } };
  const none = found && !found.igdb.length && !found.vndb.length, group = (name: string, list: Found[]) => list.length > 0 && <section key={name}><h3>{name}</h3><ul className="results">{list.map((f) => { const k = `${f.source}:${f.sourceId}`; return <Result key={k} found={f} open={open === k} onOpen={() => setOpen(open === k ? "" : k)} />; })}</ul></section>;
  return (
    <Window title="Add a game">
      <input className="big" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="What are you playing?" aria-label="Search for a game" autoFocus={matchMedia("(pointer: fine)").matches} enterKeyHint="search" />
      {!sources.igdb && <p className="tip">{mode === "device" ? "Preview mode: searching visual novels only. The rest arrives once the database and IGDB key are connected." : "Searching visual novels only until the IGDB key is added in Vercel."}</p>}
      <div aria-live="polite">{busy ? <Says who="clover">Looking…</Says> : !found ? <Says who="malloc" face="happy">Find a game and I'll carry it home. We have room. We always have room.</Says> : <>
        {found.trouble.length > 0 && <p className="tip">{found.trouble.join(" and ")} didn't answer. Try again in a moment.</p>}
        {none && !found.trouble.length && <Says who="pixel" face="out">Nothing by that name. I looked everywhere.</Says>}
        {group("Games", found.igdb)}{group("Visual novels", found.vndb)}</>}</div>
      <div className="by-hand">{hand ? <><h3>Add it by hand</h3><label>Title<input value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} /></label><label>Cover link, if you have one<input value={cover} type="url" placeholder="https://" onChange={(e) => setCover(e.target.value)} /></label><Shelves onPick={byHand} /><button onClick={() => setHand(false)}>Never mind</button></> : <button onClick={() => { setHand(true); setTitle(q); }}>Can't find it? Add it by hand</button>}</div>
      <p className="credit">Game data from <a href="https://www.igdb.com" target="_blank" rel="noreferrer">IGDB</a> and <a href="https://vndb.org" target="_blank" rel="noreferrer">VNDB</a>.</p>
    </Window>
  );
}
