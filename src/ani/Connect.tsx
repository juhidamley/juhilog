import { useEffect, useState } from "react";
import { savePrefs } from "../lib/daily";
import { useStore } from "../lib/store";
import { Says, useToast, useTry, Window } from "../ui";
import { arrival, connect, disconnect, keep, settle, useAni, whose, type Me } from "./api";
import { Face } from "./parts";

/** Finishes signing in when AniList sends you back. */
export function Arrival() {
  const [back, setBack] = useState(arrival), [me, setMe] = useState<Me | null>(null), attempt = useTry(), toast = useToast();
  useEffect(() => {
    if (!back) return; let live = true;
    void (async () => { const who = await attempt(() => whose(back.token)); if (!live) return; if (!who) { settle(); setBack(null); return; } if (back.expected) { await attempt(() => keep(back.token)); toast(`Hello, ${who.name}!`); if (live) setBack(null); } else setMe(who); })();
    return () => { live = false; };
  }, []); // eslint-disable-line
  if (!back || !me) return null;
  return <Window title="Is this you?"><div className="person"><Face src={me.avatar.large} name={me.name} /><b>{me.name}</b></div><p>An AniList sign-in arrived that this device didn't start. Only say yes if it's yours.</p><div className="row"><button className="go" onClick={async () => { await attempt(() => keep(back.token)); setBack(null); }}>Yes, that's me</button><button onClick={() => { settle(); setBack(null); }}>No, throw it away</button></div></Window>;
}

export function Connect() {
  const { prefs } = useStore(), { me } = useAni(), attempt = useTry(), toast = useToast(), [id, setId] = useState(prefs.anilistClient), back = `${location.origin}/ani`;
  if (prefs.anilistToken) return <Window title="AniList"><div className="person">{me && <Face src={me.avatar.large} name={me.name} />}<p>Connected{me ? <> as <b>{me.name}</b></> : ""}, on every device you unlock.</p></div><button onClick={() => attempt(disconnect)}>Disconnect</button></Window>;
  return (
    <Window title="Connect AniList"><Says who="clover" face="happy">Two minutes, one time only. Then your lists live here too.</Says>
      <ol className="steps"><li>Sign in to AniList, then open its <a href="https://anilist.co/settings/developer" target="_blank" rel="noreferrer">developer settings</a> and create a new client.</li><li>Name it anything, like <b>juhilog for AniList</b>.</li><li>Use this as the redirect URL, exactly:<br /><code>{back}</code> <button onClick={async () => { try { await navigator.clipboard.writeText(back); toast("Copied."); } catch { toast("Press and hold the address to copy it.", { bad: true }); } }}>Copy</button></li><li>Save it, then paste the client <b>ID</b> here. Not the secret; juhilog doesn't need it.</li></ol>
      <form onSubmit={async (e) => { e.preventDefault(); if (await attempt(async () => { await savePrefs({ anilistClient: id.trim() }); return true; })) connect(id.trim()); }}><label>Client ID<input value={id} inputMode="numeric" pattern="\s*\d{1,10}\s*" required onChange={(e) => setId(e.target.value)} placeholder="12345" /></label><button className="go">Sign in with AniList</button></form>
    </Window>
  );
}
