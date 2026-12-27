import { hide, show } from "./auth.js";
import type { Query, Row } from "./db.js";
import { Bad } from "./games.js";
import type { Prefs } from "../src/lib/types.js";

const put = (q: Query, owner: string, name: string, value: unknown) =>
  value === null ? q(`delete from settings where owner = $1 and name = $2`, [owner, name])
    : q(`insert into settings (owner, name, value) values ($1, $2, $3) on conflict (owner, name) do update set value = excluded.value`, [owner, name, JSON.stringify(value)]);

export async function prefs(q: Query, owner: string): Promise<Prefs> {
  const all = Object.fromEntries((await q(`select name, value from settings where owner = $1`, [owner])).map((r) => [r.name, r.value]));
  return { dayEnds: all.dayEnds ?? 4, anilistClient: all.anilistClient ?? "", anilistToken: all.anilistToken ? show(all.anilistToken) : null };
}

export async function savePrefs(q: Query, owner: string, b: Row) {
  if (b.dayEnds !== undefined) { if (!Number.isInteger(b.dayEnds) || b.dayEnds < 0 || b.dayEnds > 8) throw new Bad("Pick an hour from midnight to 8."); await put(q, owner, "dayEnds", b.dayEnds); }
  if (b.anilistClient !== undefined) { if (!/^\d{0,10}$/.test(String(b.anilistClient))) throw new Bad("The client ID is just a number."); await put(q, owner, "anilistClient", String(b.anilistClient)); }
  if (b.anilistToken !== undefined) { if (b.anilistToken !== null && !/^[\w.-]{20,4000}$/.test(String(b.anilistToken))) throw new Bad("That sign-in didn't look right."); await put(q, owner, "anilistToken", b.anilistToken === null ? null : hide(b.anilistToken)); }
  return prefs(q, owner);
}
