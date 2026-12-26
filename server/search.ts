import type { Found } from "../src/lib/types.js";

const MONTH = 86400 * 30;
const day = (unix?: number) => (unix ? new Date(unix * 1000).toISOString().slice(0, 10) : null);

export const hasIgdb = () => Boolean(process.env.IGDB_CLIENT_ID && process.env.IGDB_CLIENT_SECRET);

// ---- IGDB: nearly every game. Needs a Twitch key, which must stay on the server. ----
let token: { value: string; until: number } | null = null;

async function igdbToken(fresh = false) {
  if (!fresh && token && token.until > Date.now()) return token.value;
  const body = new URLSearchParams({ client_id: process.env.IGDB_CLIENT_ID!, client_secret: process.env.IGDB_CLIENT_SECRET!, grant_type: "client_credentials" });
  const r = await fetch("https://id.twitch.tv/oauth2/token", { method: "POST", body, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`Twitch said no to the IGDB key (${r.status})`);
  const t = (await r.json()) as { access_token: string; expires_in: number };
  token = { value: t.access_token, until: Date.now() + Math.min(t.expires_in - 300, MONTH) * 1000 };
  return token.value;
}

async function igdb(path: string, query: string, again = true): Promise<any[]> {
  const r = await fetch(`https://api.igdb.com/v4/${path}`, {
    method: "POST", body: query, signal: AbortSignal.timeout(8000),
    headers: { "Client-ID": process.env.IGDB_CLIENT_ID!, Authorization: `Bearer ${await igdbToken(!again)}`, Accept: "application/json" },
  });
  if (r.status === 401 && again) return igdb(path, query, false);
  if (!r.ok) throw new Error(`IGDB answered ${r.status}`);
  return (await r.json()) as any[];
}

export function fromIgdb(g: any, minutes?: number): Found {
  return {
    source: "igdb", sourceId: String(g.id), title: g.name,
    cover: g.cover?.image_id ? `https://images.igdb.com/igdb/image/upload/t_cover_big_2x/${g.cover.image_id}.jpg` : null,
    coverFlag: false, released: day(g.first_release_date),
    meta: {
      platforms: (g.platforms ?? []).map((p: any) => p.abbreviation || p.name), genres: (g.genres ?? []).map((x: any) => x.name),
      developer: (g.involved_companies ?? []).find((c: any) => c.developer)?.company?.name, summary: g.summary, url: g.url, minutes,
    },
  };
}

async function searchIgdb(q: string) {
  const words = q.replace(/["\\;]/g, " ");
  const games = await igdb("games", `search "${words}"; fields name, cover.image_id, first_release_date, platforms.name, platforms.abbreviation, genres.name, involved_companies.developer, involved_companies.company.name, summary, url; where version_parent = null; limit 24;`);
  if (!games.length) return [];
  // How long it takes to beat is a nice extra. If it fails, the search still works.
  const times = await igdb("game_time_to_beats", `fields game_id, normally, hastily; where game_id = (${games.map((g) => g.id).join(",")}); limit 50;`).catch(() => []);
  const by = new Map(times.map((t) => [t.game_id, t.normally || t.hastily]));
  return games.map((g) => fromIgdb(g, by.has(g.id) ? Math.round(by.get(g.id) / 60) : undefined));
}

// ---- VNDB: visual novels. No key needed. ----
const VN: Record<string, string> = { win: "PC", lin: "Linux", mac: "Mac", web: "Web", and: "Android", ios: "iOS", swi: "Switch", sw2: "Switch 2", ps3: "PS3", ps4: "PS4", ps5: "PS5", psp: "PSP", psv: "PS Vita", xb3: "Xbox 360", xbo: "Xbox One", xxs: "Xbox Series", nds: "DS", n3d: "3DS", ps2: "PS2", ps1: "PS1", drc: "Dreamcast", wii: "Wii", wiu: "Wii U", gba: "GBA" };
const LENGTH = [0, 90, 360, 1200, 2400, 3300]; // VNDB's own 1 to 5 scale, in minutes

export function fromVndb(v: any): Found {
  return {
    source: "vndb", sourceId: v.id, title: v.title, cover: v.image?.url ?? null,
    coverFlag: (v.image?.sexual ?? 0) >= 0.8 || (v.image?.violence ?? 0) >= 1.2,
    released: /^\d{4}/.test(v.released ?? "") ? v.released : null,
    meta: {
      platforms: (v.platforms ?? []).map((p: string) => VN[p]).filter(Boolean), genres: ["Visual novel"], developer: v.developers?.[0]?.name,
      summary: v.description?.replace(/\[url=[^\]]*\]|\[\/?[a-z]+\]/gi, "").trim() || undefined, url: `https://vndb.org/${v.id}`, minutes: v.length_minutes || LENGTH[v.length ?? 0] || undefined,
    },
  };
}

async function searchVndb(q: string) {
  const r = await fetch("https://api.vndb.org/kana/vn", {
    method: "POST", signal: AbortSignal.timeout(8000), headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filters: ["search", "=", q], sort: "searchrank", results: 16, fields: "title, image.url, image.sexual, image.violence, released, length, length_minutes, platforms, developers.name, description" }),
  });
  if (!r.ok) throw new Error(`VNDB answered ${r.status}`);
  return ((await r.json()) as { results: any[] }).results.map(fromVndb);
}

export async function search(q: string, useIgdb: boolean) {
  const [a, b] = await Promise.allSettled([useIgdb && hasIgdb() ? searchIgdb(q) : Promise.resolve([]), searchVndb(q)]);
  const trouble = [a.status === "rejected" && "IGDB", b.status === "rejected" && "VNDB"].filter(Boolean) as string[];
  for (const r of [a, b]) if (r.status === "rejected") console.error("search:", r.reason?.message ?? r.reason);
  return { igdb: a.status === "fulfilled" ? a.value : [], vndb: b.status === "fulfilled" ? b.value : [], trouble };
}
