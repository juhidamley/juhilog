import { Icon, Posed } from "../art/Sprite";
import { POSES } from "../art/bunnies";
import { useDaily } from "../lib/daily";
import type { Badge } from "../lib/days";
import { when, Window } from "../ui";
import { icon, Meter, useProgress } from "./parts";

const One = ({ b }: { b: Badge }) => <li className={b.got ? "got" : ""}><Icon name={b.got ? icon(b.icon) : "lock"} /><b>{b.name}</b><small>{b.line}</small>{b.got ? <small className="date">{when(b.got)}</small> : b.need > 1 && <span className="line"><Meter value={b.have} of={b.need} label={b.name} /><small>{b.have}/{b.need}</small></span>}</li>;

export function Badges() {
  const { daily } = useDaily(), p = useProgress(), got = p.badges.filter((b) => b.got).length, main = p.badges.filter((b) => !b.goal);
  const next = p.badges.filter((b) => !b.got && b.need > 1).sort((a, b) => b.have / b.need - a.have / a.need)[0];
  return <>
    <div className="columns"><div className="main"><Window title="Badges" side={<span className="count">{got}/{p.badges.length}</span>}><ul className="badges">{main.map((b) => <One key={b.id} b={b} />)}</ul></Window></div>
    <div className="aside"><Window title="Malloc's collection"><div className="says"><Posed pose={got ? POSES.crown : POSES.carrot} className="bob" /><p>{got ? `${got} badge${got === 1 ? "" : "s"}. I polish them at night.` : "The shelf is ready. I dusted it."}{next && ` Closest: ${next.name}, with ${next.need - next.have} to go.`}</p></div></Window>
      {daily.goals.map((g) => <Window key={g.id} title={g.name}><ul className="badges small">{p.badges.filter((b) => b.goal === g.id).map((b) => <One key={b.id} b={{ ...b, name: `${b.need} times`, line: "" }} />)}</ul></Window>)}</div></div>
  </>;
}
