import { useMemo, useState } from "react";
import { Mascot } from "../art/Sprite";
import { SHELF } from "../art/bunnies";
import { go, href, openGame } from "../lib/route";
import { useStore } from "../lib/store";
import { STATUSES, type Game, type Status } from "../lib/types";
import { Bar, Cover, Hearts, Window, year } from "../ui";

const SORTS: Record<string, [string, (a: Game, b: Game) => number]> = {
  recent: ["Last touched", (a, b) => b.updatedAt.localeCompare(a.updatedAt)], added: ["Newest here", (a, b) => b.createdAt.localeCompare(a.createdAt)], waiting: ["Waiting longest", (a, b) => a.createdAt.localeCompare(b.createdAt)],
  title: ["Title", (a, b) => a.title.localeCompare(b.title)], rating: ["Most hearts", (a, b) => (b.rating ?? 0) - (a.rating ?? 0)], short: ["Shortest", (a, b) => (a.meta.minutes ?? 1e9) - (b.meta.minutes ?? 1e9)], released: ["Release date", (a, b) => (b.released ?? "").localeCompare(a.released ?? "")],
};

export function Shelf({ on }: { on: string }) {
  const { games, canEdit } = useStore(), [find, setFind] = useState(""), [sort, setSort] = useState("recent"), [platform, setPlatform] = useState("");
  const current = STATUSES.includes(on as Status) ? (on as Status) : null, count = (s: Status | null) => games.filter((g) => !s || g.status === s).length;
  const platforms = useMemo(() => [...new Set(games.map((g) => g.platform).filter(Boolean) as string[])].sort(), [games]);
  const shown = useMemo(() => games.filter((g) => (!current || g.status === current) && (!platform || g.platform === platform) && g.title.toLowerCase().includes(find.trim().toLowerCase())).sort((a, b) => SORTS[sort][1](a, b)), [games, current, platform, find, sort]);
  return (
    <Window title={current ? SHELF[current].name : "Every game"} side={<span className="count">{shown.length}</span>}>
      <div className="tabs" role="group" aria-label="Shelves">{[null, ...STATUSES].map((s) => <button key={s ?? "all"} aria-pressed={s === current} onClick={() => go(href("otome/shelf", s ? { on: s } : {}), true)}>{s && <Mascot status={s} />}{s ? SHELF[s].short : "All"} <small>{count(s)}</small></button>)}</div>
      {games.length > 0 && <div className="filters"><input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a game" aria-label="Find a game on this shelf" />
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by">{Object.entries(SORTS).map(([k, [n]]) => <option key={k} value={k}>{n}</option>)}</select>
        {platforms.length > 1 && <select value={platform} onChange={(e) => setPlatform(e.target.value)} aria-label="Platform"><option value="">Any platform</option>{platforms.map((p) => <option key={p}>{p}</option>)}</select>}</div>}
      {shown.length ? <ul className="grid">{shown.map((g) => (
        <li key={g.id}><button className="card" onClick={() => openGame(g.id)}>
          <span className="art"><Cover game={g} />{!current && <Mascot status={g.status} className="badge" label={SHELF[g.status].name} />}{g.favorite && <span className="fav" role="img" aria-label="Favorite">♥</span>}</span>
          <span className="name">{g.title}</span>
          {g.rating ? <Hearts value={g.rating} size={16} /> : ["playing", "hold"].includes(g.status) ? <Bar value={g.progress} label="Progress" /> : <small>{[g.platform, year(g)].filter(Boolean).join(", ")}</small>}
        </button></li>))}</ul>
        : <div className="empty"><Mascot status={current ?? "backlog"} className="bob" /><p>{find || platform ? "Nothing here matches that." : current ? SHELF[current].empty : "No games yet."}</p>{canEdit && !find && <button className="go" onClick={() => go(href("otome/add"))}>Add a game</button>}</div>}
    </Window>
  );
}
