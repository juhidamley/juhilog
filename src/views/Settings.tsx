import { useEffect, useState } from "react";
import { Icon } from "../art/Sprite";
import { THEMES, type Look } from "../lib/look";
import { yay } from "../lib/sound";
import { bringBack, forgetStrays, lock, strays, today, unlock, useStore } from "../lib/store";
import { Says, useToast, useTry, Window } from "../ui";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let waiting: InstallEvent | null = null; const heard = new Set<() => void>();
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); waiting = e as InstallEvent; heard.forEach((f) => f()); });
const installed = () => matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

function Install() {
  const [, redraw] = useState(0); useEffect(() => { const f = () => redraw((n) => n + 1); heard.add(f); return () => void heard.delete(f); }, []);
  const apple = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (installed()) return <p>juhilog is on this device. Hello from the inside.</p>;
  if (waiting) return <><p>Put juhilog on this device, with its own icon and window.</p><button className="go" onClick={async () => { const w = waiting!; await w.prompt(); if ((await w.userChoice).outcome === "accepted") { waiting = null; redraw((n) => n + 1); } }}>Add to home screen</button></>;
  if (apple) return <ol><li>Open this page in Safari.</li><li>Tap Share.</li><li>Tap Add to Home Screen.</li></ol>;
  return <p>In Chrome or Edge, open the browser menu and choose Install juhilog, or Add to Home screen. In Safari on a Mac, choose File, then Add to Dock.</p>;
}

export function Settings({ look, onLook }: { look: Look; onLook: (l: Partial<Look>) => void }) {
  const store = useStore(), toast = useToast(), attempt = useTry(), [code, setCode] = useState(""), [busy, setBusy] = useState(false), found = strays();
  const save = () => { const url = URL.createObjectURL(new Blob([JSON.stringify({ juhilog: 1, saved: new Date().toISOString(), games: store.games, entries: store.entries }, null, 2)], { type: "application/json" })), a = document.createElement("a"); a.href = url; a.download = `juhilog-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); };
  const open = async (file?: File) => { if (!file) return; const n = await attempt(async () => { let data; try { data = JSON.parse(await file.text()); } catch { throw new Error("That file isn't a juhilog backup."); } return bringBack(data); }); if (n !== undefined) toast(n ? `${n} game${n === 1 ? "" : "s"} came back.` : "Everything in that file is already here."); };
  return (
    <div className="columns"><div className="main">
      <Window title="The key">
        {store.mode === "device" ? <Says who="clover">No database is connected yet, so everything you add stays on this device. The README has the setup steps.</Says>
          : store.canEdit ? <><Says who="malloc" face="happy">This device is unlocked. You can change anything.</Says><button disabled={busy} onClick={async () => { setBusy(true); await attempt(lock); setBusy(false); }}>Lock this device</button></>
          : !store.hasPasscode ? <Says who="pixel">No passcode has been set, so nobody can edit. Add JUHILOG_PASSCODE in Vercel, then redeploy.</Says>
          : <form onSubmit={async (e) => { e.preventDefault(); setBusy(true); const ok = await attempt(async () => { await unlock(code); return true; }); setBusy(false); if (ok) { setCode(""); yay(); toast("Unlocked. Welcome home."); } }}><p>Anyone can look. Juhi's passcode unlocks editing, once per device.</p><input type="text" name="username" autoComplete="username" value="juhi" readOnly hidden /><label>Passcode<input type="password" name="passcode" autoComplete="current-password" value={code} onChange={(e) => setCode(e.target.value)} required /></label><button className="go" disabled={busy}>Unlock</button></form>}
        {found && store.canEdit && <div className="tip"><p>{found.games.length} game{found.games.length === 1 ? "" : "s"} from before the database are still on this device.</p><div className="row"><button className="go" onClick={async () => { const n = await attempt(() => bringBack(found)); if (n !== undefined) { forgetStrays(); toast(`${n} moved in.`); } }}>Move them in</button><button onClick={forgetStrays}>Forget them</button></div></div>}
      </Window>
      <Window title="Color">
        <div className="flowers" role="group" aria-label="Color">{THEMES.map(([n, accent, deep], i) => <button key={n} aria-pressed={look.color === i} onClick={() => onLook({ color: i })}><span style={{ "--accent": accent, "--deep": deep } as React.CSSProperties}><Icon name="daisy" /></span>{n}</button>)}</div>
        <p className="quiet">{look.color ? "Pink is also available." : "Correct."}</p>
        <div className="row"><button aria-pressed={!look.night} onClick={() => onLook({ night: false })}>Day</button><button aria-pressed={look.night} onClick={() => onLook({ night: true })}>Night</button><button aria-pressed={look.snow} onClick={() => onLook({ snow: !look.snow })}>Snow</button><button aria-pressed={look.sound} onClick={() => onLook({ sound: !look.sound })}>Sound</button></div>
      </Window>
    </div><div className="aside">
      <Window title="Home screen"><Install /></Window>
      {store.canEdit && <Window title="Backups"><p>One file with every game, rating and note.</p><div className="row"><button onClick={save}>Save a backup</button><label className="button">Open a backup<input type="file" accept="application/json,.json" onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ""; }} /></label></div></Window>}
      <Window title="About"><p>juhilog, by Juhi Damley. The bunnies moved here from juhiOS.</p><p className="credit">Game data from <a href="https://www.igdb.com" target="_blank" rel="noreferrer">IGDB</a> and <a href="https://vndb.org" target="_blank" rel="noreferrer">VNDB</a>. <a href="https://github.com/juhidamley/juhilog" target="_blank" rel="noreferrer">Source code</a>.</p></Window>
    </div></div>
  );
}
