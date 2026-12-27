import { useMemo, useState } from "react";
import { Mascot } from "../art/Sprite";
import { SHELF } from "../art/bunnies";
import { matches } from "../lib/pick";
import { go, href, openGame } from "../lib/route";
import { change, moved, useStore } from "../lib/store";
import type { Game, Status } from "../lib/types";
import { reveal, Spinner } from "../spinner";
import { Cover, hours, Says, useToast, useTry, Window } from "../ui";

const FROM: Status[] = ["backlog", "hold", "playing", "wishlist"];
export function Wheel() {
  const { games, canEdit } = useStore(), attempt = useTry(), toast = useToast();
  const [from, setFrom] = useState<Status[]>(["backlog", "hold"]), [platform, setPlatform] = useState(""), [longest, setLongest] = useState(0), [skip, setSkip] = useState<string[]>([]), [won, setWon] = useState<Game | null>(null);
  const pool = useMemo(() => matches(games, { from, platform, longest, skip }), [games, from, platform, longest, skip]);
  const platforms = useMemo(() => [...new Set(games.filter((g) => from.includes(g.status)).flatMap((g) => (g.platform ? [g.platform] : g.meta.platforms)))].sort(), [games, from]);

  const again = (without: Game) => { setWon(null); setSkip([...skip, without.id]); };
  const play = async (g: Game) => { if (g.status === "playing") return openGame(g.id); if (await attempt(async () => { await change(g.id, moved(g, "playing")); return true; })) { toast(`${g.title} it is. Have fun!`); go(href("otome/home")); } };
  return (
    <div className="columns">
      <div className="main"><Window title="Spin the wheel">
        {pool.length ? <Spinner slices={pool} won={won?.title} noun="game" onStart={() => setWon(null)} onWon={(id) => setWon(pool.find((g) => g.id === id) ?? null)} />
          : <div className="empty"><Mascot status="backlog" className="bob" /><p>{skip.length ? "You've said no to all of them. Pixel is impressed." : "Nothing matches. Try another shelf, or loosen the filters."}</p>{skip.length > 0 && <button className="go" onClick={() => setSkip([])}>Give them another chance</button>}</div>}
        <div aria-live="assertive">{won && <div className="won" key={won.id} ref={reveal}><Cover game={won} /><div><p>The wheel says</p><h3>{won.title}</h3><p className="quiet">{[SHELF[won.status].name, won.platform, hours(won.meta.minutes) && `about ${hours(won.meta.minutes)}`].filter(Boolean).join(", ")}</p>{won.leftOff && <p className="left-off">{won.leftOff}</p>}
          <div className="row">{canEdit && <button className="go" onClick={() => play(won)}>{won.status === "playing" ? "Keep going" : "Play this"}</button>}<button onClick={() => again(won)}>Not today</button><button onClick={() => openGame(won.id)}>Look</button></div></div></div>}</div>
      </Window></div>
      <div className="aside"><Window title="What goes on it">
        <fieldset><legend>Shelves</legend><div className="checks">{FROM.map((s) => <button key={s} aria-pressed={from.includes(s)} onClick={() => { setWon(null); setFrom(from.includes(s) ? from.filter((x) => x !== s) : [...from, s]); }}><Mascot status={s} />{SHELF[s].short} <small>{games.filter((g) => g.status === s).length}</small></button>)}</div>
          <label>How long have you got?<select value={longest} onChange={(e) => { setWon(null); setLongest(Number(e.target.value)); }}><option value={0}>Any length</option><option value={5}>Under 5 hours</option><option value={12}>Under 12 hours</option><option value={30}>Under 30 hours</option></select></label>
          {platforms.length > 1 && <label>Platform<select value={platform} onChange={(e) => { setWon(null); setPlatform(e.target.value); }}><option value="">Any platform</option>{platforms.map((p) => <option key={p}>{p}</option>)}</select></label>}</fieldset>
        <Says who={pool.length > 30 ? "malloc" : "pixel"}>{pool.length > 30 ? "I packed all of these myself." : "Whatever it lands on, act surprised."}</Says>
      </Window></div>
    </div>
  );
}
