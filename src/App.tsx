import { useEffect } from "react";
import { Garden } from "./art/Garden";
import { Icon } from "./art/Sprite";
import type { ArtName } from "./art/sprites";
import { useLook } from "./lib/look";
import { go, href, useWhere, type View } from "./lib/route";
import { blip, setSound } from "./lib/sound";
import { load, useStore } from "./lib/store";
import { ToastHome, useTry } from "./ui";
import { Add } from "./views/Add";
import { GameSheet } from "./views/GameSheet";
import { Home } from "./views/Home";
import { Lock } from "./views/Lock";
import { Settings } from "./views/Settings";
import { Shelf } from "./views/Shelf";
import { Stats } from "./views/Stats";
import { Wheel } from "./views/Wheel";

const DOCK: [View, string, ArtName][] = [["home", "Home", "house"], ["shelf", "Shelves", "books"], ["wheel", "Wheel", "wheel"], ["add", "Add", "plus"], ["stats", "Stats", "chart"], ["settings", "Settings", "palette"]];

function Pages() {
  const where = useWhere(), store = useStore(), attempt = useTry(), [look, setLook] = useLook();
  useEffect(() => setSound(look.sound), [look.sound]);
  useEffect(() => {
    void attempt(load);
    // Coming back to the tab picks up whatever you changed on your other device.
    let last = Date.now(); const again = () => { if (document.visibilityState === "visible" && Date.now() - last > 20_000) { last = Date.now(); void attempt(load); } };
    document.addEventListener("visibilitychange", again); addEventListener("online", again);
    return () => { document.removeEventListener("visibilitychange", again); removeEventListener("online", again); };
  }, [attempt]);
  const name = DOCK.find((d) => d[0] === where.view)![1];
  useEffect(() => { document.title = where.view === "home" ? "juhilog" : `${name} · juhilog`; }, [where.view, name]);
  const locked = store.mode === "cloud" && !store.canEdit;
  if (!store.loaded || locked) return <><Garden look={look} />{store.loaded && <main><Lock /></main>}</>;
  return <>
    <Garden look={look} />
    <header className="menubar"><a href="/" onClick={(e) => { e.preventDefault(); go("/"); }}><Icon name="daisy" /><h1>juhilog</h1></a>
      <span>{store.offline ? "Offline, showing your last visit" : ""}</span>
    </header>
    <main key={where.view}>
      {where.view === "home" && <Home />}{where.view === "shelf" && <Shelf on={where.shelf} />}{where.view === "wheel" && <Wheel />}{where.view === "add" && <Add />}{where.view === "stats" && <Stats />}{where.view === "settings" && <Settings look={look} onLook={setLook} />}
    </main>
    <nav className="dock" aria-label="Main">{DOCK.map(([v, label, art]) => <a key={v} href={href(v)} aria-current={where.view === v ? "page" : undefined} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); blip(); go(href(v)); }}><Icon name={art} /><span>{label}</span></a>)}</nav>
    {where.game && store.loaded && <GameSheet key={where.game} id={where.game} />}
  </>;
}

export const App = () => <ToastHome><Pages /></ToastHome>;
