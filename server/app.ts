import { hasPasscode, keyCookie, tryPasscode, viewer } from "./auth.js";
import { database, type Row } from "./db.js";
import { daily, dropDaily, restoreDaily, saveDaily } from "./daily.js";
import { addGame, addNote, Bad, changeGame, everything, removeGame, removeNote, restore } from "./games.js";
import { hasIgdb, search } from "./search.js";
import { prefs, savePrefs } from "./settings.js";

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
const no = (error: string, status = 400) => json({ error }, status);

// Only our own pages may change anything.
function fromHere(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") !== "cross-site";
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? new URL(req.url).host;
  try { return new URL(origin).host === host; } catch { return false; }
}

async function body(req: Request): Promise<Row> {
  const raw = await req.text();
  if (raw.length > 4_000_000) throw new Bad("That's too big.");
  try { const v = JSON.parse(raw); if (v && typeof v === "object") return v; } catch { /* falls through */ }
  throw new Bad("I couldn't read that.");
}

export async function app(req: Request): Promise<Response> {
  const url = new URL(req.url, "http://localhost"), route = `${req.method} ${url.pathname.replace(/\/+$/, "")}`;
  try {
    if (req.method !== "GET" && !fromHere(req)) return no("That came from somewhere else.", 403);
    const me = viewer(req), q = await database();
    const sources = { igdb: hasIgdb(), vndb: true };

    if (route === "GET /api/state") {
      if (!q) return json({ mode: "device", canEdit: true, hasPasscode: hasPasscode(), sources, games: [], entries: [] });
      // Without the passcode there is nothing to see, not even how many games there are.
      if (!me.canEdit) return json({ mode: "cloud", canEdit: false, hasPasscode: hasPasscode(), sources, games: [], entries: [] });
      return json({ mode: "cloud", canEdit: true, hasPasscode: true, sources, ...(await everything(q, me.owner)), prefs: await prefs(q, me.owner), daily: await daily(q, me.owner) });
    }
    if (route === "GET /api/search") {
      // IGDB allows four requests a second for the whole key, so only Juhi gets to spend them.
      if (q && !me.canEdit) return no("Unlock juhilog first.", 401);
      const words = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
      if (words.length < 2) return json({ igdb: [], vndb: [], trouble: [] });
      return json(await search(words, Boolean(q)));
    }
    if (!q) return no("No database is connected yet.", 503);

    if (route === "POST /api/unlock") {
      if (!hasPasscode()) return no("No passcode has been set yet. Add JUHILOG_PASSCODE in Vercel.", 503);
      const result = await tryPasscode(q, req, String((await body(req)).passcode ?? ""));
      if (result === "slow down") return no("Too many tries. Have some tea and come back in fifteen minutes.", 429);
      if (result === "wrong") return no("That isn't it.", 401);
      return json({ ok: true }, 200, { "Set-Cookie": keyCookie(req, true) });
    }
    if (route === "DELETE /api/unlock") return json({ ok: true }, 200, { "Set-Cookie": keyCookie(req, false) });

    if (!me.canEdit) return no("Unlock juhilog first.", 401);
    const id = url.searchParams.get("id");
    switch (route) {
      case "POST /api/games": return json(await addGame(q, me.owner, await body(req)), 201);
      case "PATCH /api/games": return json(await changeGame(q, me.owner, id, await body(req)));
      case "DELETE /api/games": await removeGame(q, me.owner, id); return json({ ok: true });
      case "POST /api/entries": return json(await addNote(q, me.owner, await body(req)), 201);
      case "DELETE /api/entries": await removeNote(q, me.owner, id); return json({ ok: true });
      case "POST /api/daily": await saveDaily(q, me.owner, url.searchParams.get("what"), await body(req)); return json({ ok: true });
      case "DELETE /api/daily": await dropDaily(q, me.owner, url.searchParams.get("what"), id); return json({ ok: true });
      case "POST /api/settings": return json(await savePrefs(q, me.owner, await body(req)));
      case "POST /api/restore": { const b = await body(req), added = await restore(q, me.owner, b); if (b.daily) await restoreDaily(q, me.owner, b.daily); return json({ added }); }
    }
    return no("There's nothing here.", 404);
  } catch (error) {
    if (error instanceof Bad) return no(error.message);
    console.error(route, error);
    return no("Something broke on my side. Try again in a moment.", 500);
  }
}
