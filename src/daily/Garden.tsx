import { useState } from "react";
import { Icon } from "../art/Sprite";
import { useDaily } from "../lib/daily";
import { NAMES, plus, read, sum, weekday, write } from "../lib/days";
import { go, href } from "../lib/route";
import { Says, Window } from "../ui";
import { useProgress } from "./parts";
import { dayIcon, Goals } from "./Today";

export function Garden() {
  const { daily, today } = useDaily(), p = useProgress(), [month, setMonth] = useState(today.slice(0, 7)), first = `${month}-01`, shift = (n: number) => { const d = read(first); setMonth(write(new Date(d.getFullYear(), d.getMonth() + n, 1, 12)).slice(0, 7)); };
  const size = new Date(read(first).getFullYear(), read(first).getMonth() + 1, 0).getDate(), days = Array.from({ length: size }, (_, i) => plus(first, i)), sums = days.map((d) => sum(daily, d)), flowers = days.filter((d, i) => d <= today && dayIcon(sums[i]) === "daisy").length;
  return (
    <div className="columns"><div className="main">
      <Window title={read(first).toLocaleDateString("en-US", { month: "long", year: "numeric" })}>
        <div className="row between"><button onClick={() => shift(-1)}>‹ Earlier</button><button disabled={month >= today.slice(0, 7)} onClick={() => shift(1)}>Later ›</button></div>
        <div className="month">{NAMES.map((n) => <small key={n}>{n}</small>)}{Array.from({ length: weekday(first) }, (_, i) => <span key={i} />)}
          {days.map((d, i) => { const s = sums[i], pic = d <= today ? dayIcon(s) : null; return <button key={d} className={d === today ? "now-day" : ""} disabled={d > today} aria-label={`${read(d).toLocaleDateString("en-US", { month: "long", day: "numeric" })}, ${s.done} of ${s.planned} done${s.rest ? ", rest day" : ""}`} onClick={() => go(href("daily", d === today ? {} : { day: d }))}><b>{i + 1}</b>{pic && <Icon name={pic} />}</button>; })}</div>
        <p className="key"><Icon name="daisy" /> everything <Icon name="sprout" /> something <Icon name="moon" /> resting</p>
        <Says who="clover" face="happy">{flowers ? `${flowers} flower${flowers === 1 ? "" : "s"} this month. I water them.` : "A flower grows on every day you finish everything. Sprouts count too."}</Says>
      </Window>
    </div><div className="aside">
      <Window title="All together"><dl className="numbers"><div><dd>{p.ticks}</dd><dt>carrots</dt></div><div><dd>{p.perfect}</dd><dt>flowers</dt></div><div><dd>{p.streak}</dd><dt>days in a row</dt></div><div><dd>{p.best}</dd><dt>longest streak</dt></div></dl></Window>
      <Window title="Goals"><Goals /></Window>
    </div></div>
  );
}
