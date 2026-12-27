import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../server/app";
import { databaseUrl, useDatabase } from "../server/db";

const game = (more = {}) => ({ id: crypto.randomUUID(), source: "igdb", sourceId: "1", title: "Carrot Quest", cover: "https://images.igdb.com/x.jpg", coverFlag: false, released: "2020-01-02", meta: { platforms: ["PC"], genres: ["Puzzle"], minutes: 600 }, status: "backlog", ...more });
let key = "";
const send = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
  const r = await app(new Request(`http://log.test/api/${path}`, { method, headers: { host: "log.test", origin: "http://log.test", ...(key ? { cookie: key } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined }));
  return { status: r.status, body: (await r.json()) as any, cookie: r.headers.get("set-cookie") };
};
const unlock = async () => { const r = await send("POST", "unlock", { passcode: "carrots forever" }); key = r.cookie!.split(";")[0]; return r; };

beforeEach(() => { key = ""; const db = new PGlite(); process.env.JUHILOG_PASSCODE = "carrots forever"; useDatabase(async (t, p = []) => (await db.query(t, p)).rows as any[]); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); delete process.env.IGDB_CLIENT_ID; delete process.env.IGDB_CLIENT_SECRET; });

describe("the key", () => {
  it("keeps visitors from changing or searching anything", async () => {
    for (const [m, p] of [["POST", "daily?what=task"], ["DELETE", "daily?what=goal&id=x"], ["POST", "settings"], ["POST", "games"], ["PATCH", "games?id=x"], ["DELETE", "games?id=x"], ["POST", "entries"], ["POST", "restore"], ["GET", "search?q=zelda"]]) expect((await send(m, p, m === "GET" ? undefined : {})).status).toBe(401);
  });
  it("opens with the right passcode and stays shut otherwise", async () => {
    expect((await send("POST", "unlock", { passcode: "nope" })).status).toBe(401);
    const r = await unlock();
    expect(r.cookie).toMatch(/HttpOnly; SameSite=Lax/);
    expect((await send("GET", "state")).body.canEdit).toBe(true);
    key = key.slice(0, -3) + "abc";
    expect((await send("GET", "state")).body.canEdit).toBe(false);
  });
  it("locks every device when the passcode changes", async () => {
    await unlock(); process.env.JUHILOG_PASSCODE = "something else";
    expect((await send("GET", "state")).body.canEdit).toBe(false);
  });
  it("never opens when no passcode is set", async () => {
    process.env.JUHILOG_PASSCODE = "";
    expect((await send("POST", "unlock", { passcode: "" })).status).toBe(503);
  });
  it("slows guessing down, even if the last guess is right", async () => {
    for (let i = 0; i < 8; i++) await send("POST", "unlock", { passcode: `guess ${i}` });
    expect((await send("POST", "unlock", { passcode: "carrots forever" })).status).toBe(429);
  });
  it("refuses changes from other websites", async () => {
    await unlock();
    expect((await send("POST", "games", game(), { origin: "https://evil.test" })).status).toBe(403);
  });
});

describe("games", () => {
  it("adds, changes and removes, and writes the moves down", async () => {
    await unlock(); const g = game();
    const made = await send("POST", "games", g);
    expect(made.status).toBe(201); expect(made.body.game).toMatchObject({ title: "Carrot Quest", meta: { minutes: 600 }, rating: null });
    const r = await send("PATCH", `games?id=${g.id}`, { status: "finished", rating: 9, hours: 12.5, finishedAt: "2026-12-26" });
    expect(r.body.game).toMatchObject({ status: "finished", rating: 9, hours: 12.5, finishedAt: "2026-12-26" });
    expect(r.body.entries.map((e: any) => e.body)).toEqual(["finished", "backlog"]);
    await send("DELETE", `games?id=${g.id}`);
    expect((await send("GET", "state")).body).toMatchObject({ games: [], entries: [] });
  });
  it("won't add the same game twice", async () => {
    await unlock(); await send("POST", "games", game());
    expect((await send("POST", "games", game())).body.error).toMatch(/already/);
  });
  it("tells visitors nothing at all", async () => {
    await unlock(); const g = game({ notes: "secret feelings" });
    await send("POST", "games", g); await send("POST", "entries", { id: crypto.randomUUID(), gameId: g.id, body: "secret diary" });
    expect(JSON.stringify((await send("GET", "state")).body)).toContain("secret diary");
    key = "";
    expect((await send("GET", "state")).body).toMatchObject({ canEdit: false, games: [], entries: [] });
  });
  it.each([[{ rating: 11 }], [{ progress: -1 }], [{ status: "lost" }], [{ cover: "javascript:alert(1)" }], [{ title: " " }], [{ finishedAt: "yesterday" }], [{ hours: "many" }]])("turns down %j", async (bad) => {
    await unlock(); const g = game(); await send("POST", "games", g);
    expect((await send("PATCH", `games?id=${g.id}`, bad)).status).toBe(400);
  });
  it("puts a backup back without doubling anything", async () => {
    await unlock(); const a = game(), b = game({ sourceId: "2", title: "Second" });
    await send("POST", "games", a); await send("POST", "games", b); await send("PATCH", `games?id=${b.id}`, { rating: 7, startedAt: "2026-01-05" });
    const { games, entries } = (await send("GET", "state")).body; await send("DELETE", `games?id=${b.id}`);
    expect((await send("POST", "restore", { games, entries })).body.added).toBe(1);
    const after = (await send("GET", "state")).body;
    expect(after.games).toHaveLength(2); expect(after.entries).toHaveLength(entries.length); expect(after.games.find((g: any) => g.id === b.id)).toMatchObject({ rating: 7, startedAt: "2026-01-05" });
  });
});

describe("search", () => {
  it("asks both databases, keeps the Twitch key on the server, and hides grown-up covers", async () => {
    process.env.IGDB_CLIENT_ID = "id"; process.env.IGDB_CLIENT_SECRET = "shh"; await unlock(); const asked: [string, any][] = [];
    vi.stubGlobal("fetch", async (u: string, o: any) => { asked.push([u, o]);
      if (u.includes("twitch")) return Response.json({ access_token: "tok", expires_in: 5000000 });
      if (u.endsWith("/games")) return Response.json([{ id: 7, name: "Hollow Knight", cover: { image_id: "abc" }, first_release_date: 1487894400, platforms: [{ name: "PC (Microsoft Windows)", abbreviation: "PC" }], involved_companies: [{ developer: true, company: { name: "Team Cherry" } }] }]);
      if (u.endsWith("/game_time_to_beats")) return Response.json([{ game_id: 7, normally: 97200 }]);
      return Response.json({ results: [{ id: "v2", title: "A VN", image: { url: "https://t.vndb.org/cv/1.jpg", sexual: 1.9, violence: 0 }, released: "TBA", length: 2, platforms: ["win", "swi"], developers: [], description: "[b]Hi[/b] [url=/c1]there[/url]" }] }); });
    const { body } = await send("GET", `search?q=${encodeURIComponent('hollow"; fields *;')}`);
    expect(body.igdb[0]).toMatchObject({ sourceId: "7", released: "2017-02-24", cover: "https://images.igdb.com/igdb/image/upload/t_cover_big_2x/abc.jpg", meta: { developer: "Team Cherry", minutes: 1620 } });
    expect(body.vndb[0]).toMatchObject({ coverFlag: true, released: null, meta: { platforms: ["PC", "Switch"], summary: "Hi there", minutes: 360 } });
    expect(asked.find((a) => a[0].endsWith("/games"))![1].body).toMatch(/^search "hollow   fields \* "; fields name/); expect(JSON.stringify(body)).not.toContain("shh");
  });
  it("still answers when one database is down", async () => {
    await unlock(); vi.spyOn(console, "error").mockImplementation(() => {}); vi.stubGlobal("fetch", async () => { throw new Error("down"); });
    expect((await send("GET", "search?q=anything")).body).toEqual({ igdb: [], vndb: [], trouble: ["VNDB"] });
  });
});

it("works before a database exists", async () => {
  const url = process.env.DATABASE_URL; delete process.env.DATABASE_URL; useDatabase(null);
  expect((await send("GET", "state")).body).toMatchObject({ mode: "device", canEdit: true }); if (url) process.env.DATABASE_URL = url;
});

it("finds the database under a prefixed name", () => {
  expect(databaseUrl({ STORAGE_DATABASE_URL_UNPOOLED: "postgres://no", STORAGE_DATABASE_URL: "postgres://yes" })).toBe("postgres://yes");
  expect(databaseUrl({ OTHER_DATABASE_URL: "mysql://no" })).toBeUndefined();
});

describe("daily", () => {
  const goal = { id: crypto.randomUUID(), name: "Read", icon: "books", weekly: 3, sort: 1 }, task = { id: crypto.randomUUID(), goalId: goal.id, name: "Ten pages", times: 2, rules: [{ from: "2026-01-01", days: 62 }], once: null, sort: 1 };
  const setUp = async () => { await unlock(); await send("POST", "daily?what=goal", goal); await send("POST", "daily?what=task", task); await send("POST", "daily?what=check", { taskId: task.id, day: "2026-06-01", count: 2 }); await send("POST", "daily?what=rest", { day: "2026-06-02", on: true }); };
  it("saves goals, tasks, ticks and rest days", async () => {
    await setUp(); await send("POST", "daily?what=check", { taskId: task.id, day: "2026-06-01", count: 1 });
    let d = (await send("GET", "state")).body.daily; expect(d).toMatchObject({ goals: [goal], tasks: [task], checks: { "2026-06-01": { [task.id]: 1 } }, rest: ["2026-06-02"] });
    await send("POST", "daily?what=check", { taskId: task.id, day: "2026-06-01", count: 0 }); await send("POST", "daily?what=rest", { day: "2026-06-02", on: false }); await send("DELETE", `daily?what=goal&id=${goal.id}`);
    d = (await send("GET", "state")).body.daily; expect(d).toMatchObject({ goals: [], checks: {}, rest: [] }); expect(d.tasks[0].goalId).toBeNull();
  });
  it("comes back from a backup", async () => {
    await setUp(); const { games, entries, daily } = (await send("GET", "state")).body; await send("DELETE", `daily?what=task&id=${task.id}`); await send("DELETE", `daily?what=goal&id=${goal.id}`);
    expect((await send("POST", "restore", { games, entries, daily })).status).toBe(200); expect((await send("GET", "state")).body.daily).toEqual(daily);
  });
  it.each([["task", { ...task, times: 0 }], ["task", { ...task, rules: [{ from: "2026-01-01", days: 200 }] }], ["goal", { ...goal, name: " " }], ["check", { taskId: "x", day: "2026-06-01", count: 1 }], ["check", { taskId: task.id, day: "soon", count: 1 }], ["cake", {}]])("turns down a bad %s", async (what, b) => { await unlock(); expect((await send("POST", `daily?what=${what}`, b)).status).toBe(400); });
});

describe("the AniList sign-in", () => {
  const token = "eyJhbGciOi.abc_DEF-123.signature";
  it("is scrambled in the database and only opens for an unlocked device", async () => {
    const db = new PGlite(); useDatabase(async (t, p = []) => (await db.query(t, p)).rows as any[]); await unlock();
    expect((await send("POST", "settings", { anilistClient: "1234", anilistToken: token, dayEnds: 3 })).body).toEqual({ dayEnds: 3, anilistClient: "1234", anilistToken: token });
    expect(JSON.stringify((await db.query("select * from settings")).rows)).not.toContain("abc_DEF");
    const mine = key; key = ""; expect(JSON.stringify((await send("GET", "state")).body)).not.toContain("abc_DEF"); key = mine;
    process.env.JUHILOG_PASSCODE = "changed"; await send("POST", "unlock", { passcode: "changed" }).then((r) => { key = r.cookie!.split(";")[0]; });
    expect((await send("GET", "state")).body.prefs).toMatchObject({ anilistToken: null, anilistClient: "1234" });
  });
  it("turns down nonsense", async () => { await unlock(); for (const b of [{ anilistClient: "abc" }, { anilistToken: "<script>" }, { dayEnds: 20 }]) expect((await send("POST", "settings", b)).status).toBe(400); });
});
