import { Bunny, Icon } from "../art/Sprite";
import { useStore } from "../lib/store";
import { openGame } from "../lib/route";
import { Hearts, Says, when, Window } from "../ui";

export function Stats() {
  const { games } = useStore(), done = games.filter((g) => g.status === "finished"), rated = games.filter((g) => g.rating), thisYear = new Date().getFullYear();
  const total = Math.round(games.reduce((n, g) => n + (g.hours ?? 0), 0)), mean = rated.length ? rated.reduce((n, g) => n + g.rating!, 0) / rated.length / 2 : 0;
  const byYear = new Map<number, number>(); for (const g of done) if (g.finishedAt) { const y = Number(g.finishedAt.slice(0, 4)); byYear.set(y, (byYear.get(y) ?? 0) + 1); }
  const years = byYear.size ? Array.from({ length: Math.min(8, thisYear - Math.min(...byYear.keys()) + 1) }, (_, i) => thisYear - i) : [], most = Math.max(1, ...byYear.values());
  const score = [5, 4, 3, 2, 1].map((h) => [h, rated.filter((g) => Math.ceil(g.rating! / 2) === h).length] as const), high = Math.max(1, ...score.map((s) => s[1]));
  const back = games.filter((g) => g.status === "backlog"), left = Math.round(back.reduce((n, g) => n + (g.meta.minutes ?? 0), 0) / 60), oldest = [...back].sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0], best = [...rated].sort((a, b) => b.rating! - a.rating! || Number(b.favorite) - Number(a.favorite)).slice(0, 5);
  const genres = new Map<string, number>(); for (const g of games) if (!["wishlist", "backlog"].includes(g.status)) for (const x of g.meta.genres) genres.set(x, (genres.get(x) ?? 0) + 1); const top = [...genres].sort((a, b) => b[1] - a[1])[0];
  if (!games.length) return <Window title="The numbers"><div className="empty"><Icon name="chart" className="bob" /><p>Zero games, zero numbers. Very calm.</p></div></Window>;
  return (
    <div className="columns"><div className="main">
      <Window title="The numbers"><dl className="numbers"><div><dd>{done.filter((g) => g.finishedAt?.startsWith(String(thisYear))).length}</dd><dt>finished in {thisYear}</dt></div><div><dd>{done.length}</dd><dt>finished, ever</dt></div><div><dd>{total.toLocaleString("en-US")}</dd><dt>hours logged</dt></div><div><dd>{mean ? mean.toFixed(1) : "–"}</dd><dt>average hearts</dt></div></dl></Window>
      {years.length > 0 && <Window title="Finished each year"><ul className="bars">{years.map((y) => <li key={y}><span>{y}</span><div>{Array.from({ length: Math.min(40, byYear.get(y) ?? 0) }, (_, i) => <i key={i} style={{ width: `min(22px, ${100 / Math.min(40, most)}%)` }} />)}</div><b>{byYear.get(y) ?? 0}</b></li>)}</ul></Window>}
      {rated.length > 0 && <Window title="How you rate things"><ul className="bars">{score.map(([h, n]) => <li key={h}><Hearts value={h * 2} size={14} /><div><i className="solid" style={{ width: `${(n / high) * 100}%` }} /></div><b>{n}</b></li>)}</ul></Window>}
    </div><div className="aside">
      <Window title="Malloc's report"><Says who="malloc" face="happy">{back.length ? <>There {back.length === 1 ? "is 1 game" : `are ${back.length} games`} in the box.{left > 0 && ` That's about ${left.toLocaleString("en-US")} hours. At an hour a day, you'd be free in ${left < 60 ? `${left} days` : left < 700 ? `${Math.round(left / 30)} months` : `${(left / 365).toFixed(1)} years`}.`}{oldest && ` ${oldest.title} has been waiting since ${when(oldest.createdAt)}.`}</> : "The box is empty. I don't want to talk about it."}</Says></Window>
      {best.length > 0 && <Window title="Best loved"><ol className="best">{best.map((g) => <li key={g.id}><button className="plain" onClick={() => openGame(g.id)}><span>{g.title}</span><Hearts value={g.rating} size={14} /></button></li>)}</ol></Window>}
      {top && top[1] > 1 && <Window title="Your type"><div className="says"><Bunny who="clover" face="happy" /><p>Mostly {top[0].toLowerCase()}. {top[1]} so far.</p></div></Window>}
    </div></div>
  );
}
