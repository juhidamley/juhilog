import { useState } from "react";
import { Bunny, Icon } from "../art/Sprite";
import { yay } from "../lib/sound";
import { unlock, useStore } from "../lib/store";
import { useToast, useTry, Window } from "../ui";

/** The only thing anyone sees without the passcode. */
export function Lock() {
  const { hasPasscode, offline } = useStore(), attempt = useTry(), toast = useToast(), [code, setCode] = useState(""), [busy, setBusy] = useState(false), [wrong, setWrong] = useState(false);
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setWrong(false);
    const ok = await attempt(async () => { await unlock(code); return true; });
    setBusy(false); if (ok) { yay(); toast("Welcome home, Juhi."); } else setWrong(true);
  };
  return (
    <div className="lock"><Window title="Who goes there?">
      <div className="guards"><Bunny who="clover" face={busy ? "shut" : "open"} /><Bunny who="malloc" face={wrong ? "out" : busy ? "shut" : "happy"} className="bob" /><Bunny who="pixel" face={wrong ? "out" : "open"} /></div>
      {!hasPasscode && !offline ? <p>No passcode has been set, so nobody can come in. Add JUHILOG_PASSCODE in Vercel, then redeploy.</p>
        : <form onSubmit={go}><p>{offline ? "You're offline, and this device is locked." : wrong ? "Malloc doesn't recognize that one." : "This garden is private. Malloc needs the passcode."}</p>
          <input type="text" name="username" autoComplete="username" value="juhi" readOnly hidden />
          <label>Passcode<input type="password" name="passcode" autoComplete="current-password" value={code} onChange={(e) => setCode(e.target.value)} required autoFocus={matchMedia("(pointer: fine)").matches} /></label>
          <button className="go" disabled={busy || offline}><Icon name="lock" />Unlock</button></form>}
    </Window></div>
  );
}
