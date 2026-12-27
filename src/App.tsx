import { useEffect } from "react";
import { forget, refresh } from "./ani/api";
import { Arrival, Connect } from "./ani/Connect";
import { MediaSheet } from "./ani/MediaSheet";
import * as Ani from "./ani/Pages";
import { AniWheel } from "./ani/Wheel";
import { Garden as Wallpaper } from "./art/Garden";
import { Icon } from "./art/Sprite";
import type { ArtName } from "./art/sprites";
import { Badges } from "./daily/Badges";
import { Garden } from "./daily/Garden";
import { CheerHome } from "./daily/parts";
import { Plan } from "./daily/Plan";
import { Today } from "./daily/Today";
import { Desk } from "./juhi/Desk";
import { Lock } from "./juhi/Lock";
import { Settings } from "./juhi/Settings";
import { flush, useDaily } from "./lib/daily";
import { useLook } from "./lib/look";
import { go, href, useWhere, type Where } from "./lib/route";
import { blip, setSound } from "./lib/sound";
import { load, useStore } from "./lib/store";
import { Add } from "./otome/Add";
import { GameSheet } from "./otome/GameSheet";
import { Home } from "./otome/Home";
import { Shelf } from "./otome/Shelf";
import { Stats } from "./otome/Stats";
import { Wheel } from "./otome/Wheel";
import { ToastHome, useTry } from "./ui";

type Tab = [place: string, label: string, art: ArtName];
const DESK: Tab = ["", "Desk", "house"];
const TABS: Record<Where["app"], { name: string; tabs: Tab[] }> = {
  juhi: { name: "juhilog", tabs: [["otome", "Otome", "letter"], ["ani", "Ani", "tv"], ["daily", "Daily", "list"], ["settings", "Settings", "palette"]] },
  settings: { name: "settings", tabs: [["otome", "Otome", "letter"], ["ani", "Ani", "tv"], ["daily", "Daily", "list"], ["settings", "Settings", "palette"]] },
  otome: { name: "otomelog", tabs: [["otome/home", "Playing", "pad"], ["otome/shelf", "Shelves", "books"], ["otome/wheel", "Wheel", "wheel"], ["otome/add", "Add", "plus"], ["otome/stats", "Stats", "chart"]] },
  ani: { name: "anilog", tabs: [["ani/home", "Now", "tv"], ["ani/lists", "Lists", "books"], ["ani/find", "Find", "plus"], ["ani/wheel", "Wheel", "wheel"], ["ani/feed", "Feed", "bubble"], ["ani/me", "You", "paw"]] },
  daily: { name: "dailylog", tabs: [["daily/home", "Today", "list"], ["daily/plan", "Plan", "pencil"], ["daily/garden", "Garden", "daisy"], ["daily/badges", "Badges", "trophy"]] },
};

function Screen({ where, look, onLook }: { where: Where } & Parameters<typeof Settings>[0]) {
  const { prefs, mode, offline } = useStore(), { today } = useDaily(), { app, view, q } = where;
  if (app === "settings") return <Settings look={look} onLook={onLook} />;
  if (app === "otome") return view === "shelf" ? <Shelf on={q.get("on") ?? "all"} /> : view === "wheel" ? <Wheel /> : view === "add" ? <Add /> : view === "stats" ? <Stats /> : <Home />;
  if (app === "daily") return view === "plan" ? <Plan /> : view === "garden" ? <Garden /> : view === "badges" ? <Badges /> : <Today day={/^\d{4}-\d\d-\d\d$/.test(q.get("day") ?? "") ? q.get("day")! : today} />;
  if (app === "ani") return !prefs.anilistToken && !(offline && mode === "cloud") ? <Connect /> : view === "lists" ? <Ani.Lists q={q} /> : view === "find" ? <Ani.Find /> : view === "wheel" ? <AniWheel /> : view === "feed" ? <Ani.Feed /> : view === "me" ? <Ani.Profile /> : <Ani.Home />;
  return <Desk />;
}

function Pages() {
  const where = useWhere(), store = useStore(), attempt = useTry(), [look, setLook] = useLook(), locked = store.mode === "cloud" && !store.canEdit, token = store.prefs.anilistToken;
  useEffect(() => setSound(look.sound), [look.sound]);
  useEffect(() => {
    const fetchAll = () => attempt(async () => { await load(); await flush(); });
    void fetchAll();
    // Coming back to the tab picks up whatever you changed on your other device.
    let last = Date.now(); const again = () => { if (document.visibilityState === "visible" && Date.now() - last > 20_000) { last = Date.now(); void fetchAll(); void refresh(); } };
    document.addEventListener("visibilitychange", again); addEventListener("online", again);
    return () => { document.removeEventListener("visibilitychange", again); removeEventListener("online", again); };
  }, [attempt]);
  useEffect(() => { if (store.loaded && locked) forget(); else if (token) void refresh(); }, [store.loaded, locked, token]);
  const { name, tabs } = TABS[where.app], tab = tabs.find(([to]) => to === `${where.app}/${where.view}`)?.[1], inApp = where.app !== "juhi" && where.app !== "settings";
  useEffect(() => { document.title = locked ? "juhilog" : inApp && tab ? `${tab} · ${name}` : name; }, [name, tab, inApp, locked]);
  if (!store.loaded || locked) return <><Wallpaper look={look} />{store.loaded && <main><Lock /></main>}</>;
  const link = (to: string) => ({ href: href(to), onClick: (e: React.MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); blip(); go(href(to)); } });
  const game = where.q.get("game"), media = Number(where.q.get("media"));
  return <>
    <Wallpaper look={look} />
    <header className="menubar"><a {...link("")} aria-label="Back to the desk"><Icon name="daisy" /><h1>{name}</h1></a><span>{store.offline ? "Offline, showing your last visit" : ""}</span></header>
    <main key={`${where.app}/${where.view}`}><Arrival /><Screen where={where} look={look} onLook={setLook} /></main>
    <nav className="dock" aria-label={name}>{(inApp ? [DESK, ...tabs] : tabs).map(([to, label, art]) => <a key={to} {...link(to)} aria-current={to === `${where.app}/${where.view}` || (to === "settings" && where.app === "settings") ? "page" : undefined}><Icon name={art} /><span>{label}</span></a>)}</nav>
    {game && <GameSheet key={game} id={game} />}{media > 0 && <MediaSheet id={media} />}
  </>;
}

export const App = () => <ToastHome><CheerHome><Pages /></CheerHome></ToastHome>;
