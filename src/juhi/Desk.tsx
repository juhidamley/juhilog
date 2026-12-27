import { useAni } from "../ani/api";
import { until } from "../ani/parts";
import { Icon, Posed } from "../art/Sprite";
import { ANI, POSES, SHELF } from "../art/bunnies";
import type { ArtName } from "../art/sprites";
import { Checklist, Meter, useProgress } from "../daily/parts";
import { useDaily } from "../lib/daily";
import { sum } from "../lib/days";
import { go, href, openGame, openMedia } from "../lib/route";
import { blip } from "../lib/sound";
import { useStore } from "../lib/store";
import { Cover, Window } from "../ui";

const hello = () => { const h = new Date().getHours(); return h < 5 ? "Still up, Juhi?" : h < 12 ? "Good morning, Juhi" : h < 18 ? "Good afternoon, Juhi" : "Good evening, Juhi"; };

export function Desk() {
  const { games, prefs } = useStore(), { items } = useAni(), { daily, today } = useDaily(), s = sum(daily, today), p = useProgress(), playing = games.filter((g) => g.status === "playing");
  const watching = items.filter((i) => i.status === "CURRENT"), next = watching.filter((i) => i.media.nextAiringEpisode).sort((a, b) => a.media.nextAiringEpisode!.airingAt - b.media.nextAiringEpisode!.airingAt)[0];
  const apps: [string, ArtName, string, string][] = [["otome", "letter", "otomelog", playing.length ? `${playing.length} on the go` : `${games.length} game${games.length === 1 ? "" : "s"}`], ["ani", "tv", "anilog", !prefs.anilistToken && !items.length ? "Connect AniList" : watching.length ? `${watching.length} on the go` : "Your lists"], ["daily", "list", "dailylog", s.planned ? `${s.done} of ${s.planned} today` : daily.tasks.length ? "Nothing today" : "Make a plan"]];
  const all = s.planned > 0 && s.done === s.planned;
  return <>
    <ul className="apps">{apps.map(([to, art, name, line]) => <li key={to}><button onClick={() => { blip(); go(href(to)); }}><Icon name={art} /><b>{name}</b><small>{line}</small></button></li>)}</ul>
    <div className="columns"><div className="main">
      <Window title={hello()}><div className="says"><Posed pose={all ? POSES.carrot : s.rest ? POSES.nap : POSES.cheer} className="bob" /><p>{all ? "Everything's done. Go play something. You've earned it." : s.rest ? "It's a rest day. I've fluffed the pillows." : s.planned ? (p.streak > 1 ? `${p.streak} days in a row. Shall we make it ${s.done ? "a flower" : p.streak + 1}?` : "Here's what's left today.") : daily.tasks.length ? "Nothing planned today. Do a bunny thing." : "Three apps, one garden. Where to?"}</p></div>
        {s.planned > 0 && <div className="line"><Meter value={s.done} of={s.planned} label="Done today" /><b>{s.done}/{s.planned}</b></div>}{s.planned > 0 && !all && <Checklist day={today} only={5} />}</Window>
    </div><div className="aside">
      <Window title="On the go">{playing.length + watching.length ? <ul className="go-list">
        {playing.slice(0, 4).map((g) => <li key={g.id}><button className="plain" onClick={() => openGame(g.id)}><Cover game={g} /><span><b>{g.title}</b><small>{g.leftOff || `${g.progress}%`}</small></span><Posed pose={SHELF.playing} /></button></li>)}
        {watching.slice(0, 4).map((i) => <li key={i.id}><button className="plain" onClick={() => openMedia(i.mediaId)}><Cover game={{ title: i.media.title.userPreferred, cover: i.media.coverImage.large, coverFlag: false }} /><span><b>{i.media.title.userPreferred}</b><small>{i.media.type === "ANIME" ? "episode" : "chapter"} {i.progress}</small></span><Posed pose={ANI.CURRENT} /></button></li>)}</ul>
        : <div className="empty"><Posed pose={SHELF.playing} className="bob" /><p>Nothing on the go. Pixel is holding a controller and looking at you.</p><button className="go" onClick={() => go(href("otome/wheel"))}>Spin the wheel</button></div>}
        {next && <p className="tip">{next.media.title.userPreferred}, episode {next.media.nextAiringEpisode!.episode}, {until(next.media.nextAiringEpisode!.airingAt)}</p>}</Window>
    </div></div>
  </>;
}
