import { Mascot } from "../art/Sprite";
import { SHELF } from "../art/bunnies";
import { go, href, openGame } from "../lib/route";
import { change, useStore } from "../lib/store";
import { STATUSES, type Game, type Status } from "../lib/types";
import { Bar, Cover, Says, useTry, when, Window } from "../ui";

const WENT: Record<Status, string> = { playing: "is being played", backlog: "went in the backlog", hold: "went on hold", wishlist: "went on the wishlist", finished: "is finished!", dropped: "was dropped" };

function advice(games: Game[], canEdit: boolean) {
  const n = (s: string) => games.filter((g) => g.status === s).length, back = n("backlog"), play = n("playing"), hold = n("hold");
  if (!canEdit) return { who: "clover" as const, text: "Welcome! This is Juhi's game shelf. Have a look around, but please don't feed Malloc any more games." };
  if (!games.length) return { who: "clover" as const, text: "It's very tidy in here. Add your first game and I'll find it a nice shelf." };
  if (play > 4) return { who: "pixel" as const, text: `${play} games at once? I feel faint just looking at it.` };
  if (hold > 3) return { who: "clover" as const, text: `${hold} games are napping. Shall we wake one up?` };
  if (back > 24) return { who: "malloc" as const, text: `${back} in the backlog. I could carry more.` };
  if (back && !play) return { who: "pixel" as const, text: "Nothing on the go? Spin the wheel. Let fate be dramatic for once." };
  if (back) return { who: "malloc" as const, text: `${back} in the backlog. I'm keeping them. Just in case.` };
  return { who: "malloc" as const, text: "The backlog is empty. Are you all right? Do you need one of mine?" };
}

export function Home() {
  const { games, entries, canEdit, loaded } = useStore(), attempt = useTry();
  if (!loaded) return <Window title="Waking the bunnies"><p className="quiet">One second.</p></Window>;
  const playing = games.filter((g) => g.status === "playing"), say = advice(games, canEdit), names = new Map(games.map((g) => [g.id, g])), recent = entries.filter((e) => names.has(e.gameId)).slice(0, 8);
  return (
    <div className="columns">
      <div className="main">
        <Window title="Now playing">
          {playing.length ? <ul className="now">{playing.map((g) => (
            <li key={g.id}>
              <button className="plain" onClick={() => openGame(g.id)} aria-label={`Open ${g.title}`}><Cover game={g} /></button>
              <div><button className="plain name" onClick={() => openGame(g.id)}>{g.title}</button>
                <p className="quiet">{[g.platform, g.hours ? `${g.hours} h so far` : "", g.startedAt ? `since ${when(g.startedAt)}` : ""].filter(Boolean).join(", ")}</p>
                <div className="line"><Bar value={g.progress} label="Progress" /><b>{g.progress}%</b></div>
                {g.leftOff && <p className="left-off">{g.leftOff}</p>}
                {canEdit && <div className="row">{g.progress < 100 && <button onClick={() => attempt(() => change(g.id, { progress: Math.min(100, g.progress + 10) }))}>+10%</button>}<button onClick={() => openGame(g.id)}>Update</button></div>}
              </div>
            </li>))}</ul>
            : <div className="empty"><Mascot status="playing" className="bob" /><p>{SHELF.playing.empty}</p>{canEdit && <div className="row"><button className="go" onClick={() => go(href("wheel"))}>Spin the wheel</button><button onClick={() => go(href("add"))}>Add a game</button></div>}</div>}
        </Window>
        <Window title="The shelves">
          <div className="tiles">{STATUSES.map((s) => <button key={s} onClick={() => go(href("shelf", { on: s }))}><Mascot status={s} /><b>{games.filter((g) => g.status === s).length}</b><span>{SHELF[s].short}</span><small>{SHELF[s].line}</small></button>)}</div>
        </Window>
      </div>
      <div className="aside">
        <Window title={`${say.who[0].toUpperCase()}${say.who.slice(1)} says`}><Says who={say.who} face={say.who === "pixel" ? "open" : "happy"}>{say.text}</Says></Window>
        <Window title="Lately">
          {recent.length ? <ul className="feed">{recent.map((e) => { const g = names.get(e.gameId)!; return <li key={e.id}><button className="plain" onClick={() => openGame(g.id)}><Mascot status={e.kind === "status" ? (e.body as never) : g.status} /><span><b>{g.title}</b>{e.kind === "status" ? ` ${WENT[e.body as Status] ?? "moved"}` : `: ${e.body.length > 90 ? e.body.slice(0, 88) + "…" : e.body}`}<time dateTime={e.at}>{when(e.at)}</time></span></button></li>; })}</ul>
            : <p className="quiet">Nothing yet. Every move and journal note shows up here.</p>}
        </Window>
      </div>
    </div>
  );
}
