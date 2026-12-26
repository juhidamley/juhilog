import { expect, it } from "vitest";
import { fair, landing, matches, shuffle, under } from "../src/lib/pick";
import type { Game } from "../src/lib/types";

it("always stops on the game it chose", () => {
  for (const n of [1, 2, 3, 7, 9, 16, 121, 500]) for (let i = 0; i < n; i++) for (const w of [-0.5, 0, 0.499]) for (const from of [0, 123.4, 4000]) { const end = landing(from, i, n, 5, w); expect(under(end, n)).toBe(i); expect(end - from).toBeGreaterThan(1000); }
});
it("gives every game the same chance", () => {
  const n = 6, times = 30000, hits = Array(n).fill(0); for (let i = 0; i < times; i++) hits[fair(n)]++;
  for (const h of hits) expect(Math.abs(h - times / n)).toBeLessThan(400);
  const first = Array(20).fill(0); for (let i = 0; i < 20000; i++) for (const x of shuffle([...first.keys()]).slice(0, 5)) first[x]++;
  for (const h of first) expect(Math.abs(h - 5000)).toBeLessThan(400);
});
it("filters by shelf, platform, length and 'not today'", () => {
  const g = (id: string, status: string, platform: string | null, minutes?: number) => ({ id, status, platform, meta: { platforms: ["PC", "Switch"], genres: [], minutes } }) as unknown as Game, all = [g("a", "backlog", "PC", 200), g("b", "backlog", null, 9000), g("c", "hold", "Switch"), g("d", "finished", "PC", 100)], base = { from: ["backlog", "hold"] as never, platform: "", longest: 0, skip: [] as string[] }, ids = (f = {}) => matches(all, { ...base, ...f }).map((x) => x.id).join("");
  expect(ids()).toBe("abc"); expect(ids({ platform: "Switch" })).toBe("bc"); expect(ids({ longest: 5 })).toBe("a"); expect(ids({ skip: ["a"] })).toBe("bc");
});
