import { expect, it } from "vitest";
import { daysOn, daysText, falls, now, plus, progress, reschedule, sum, sunday, weekday } from "../src/lib/days";
import type { Daily, Task } from "../src/lib/types";

const task = (id: string, days: number, more: Partial<Task> = {}): Task => ({ id, goalId: null, name: id, times: 1, rules: [{ from: "2026-01-01", days }], once: null, sort: 0, at: "2026-01-01T00:00:00Z", ...more });
const daily = (d: Partial<Daily>): Daily => ({ goals: [], tasks: [], checks: {}, rest: [], ...d });
const run = (from: string, n: number, ids: string[]) => Object.fromEntries(Array.from({ length: n }, (_, i) => [plus(from, i), Object.fromEntries(ids.map((x) => [x, 1]))]));
const got = (d: Daily, today: string) => progress(d, today).badges.filter((b) => b.got).map((b) => b.id);

it("keeps late nights on the day before", () => {
  expect(now(4, new Date(2026, 11, 27, 1, 30))).toBe("2026-12-26"); expect(now(4, new Date(2026, 11, 27, 4, 0))).toBe("2026-12-27"); expect(now(0, new Date(2026, 11, 27, 0, 1))).toBe("2026-12-27"); expect(now(4, new Date(2027, 0, 1, 2))).toBe("2026-12-31");
});
it("walks through daylight saving and leap days", () => {
  let d = "2026-01-01"; const seen = new Set<string>(); for (let i = 0; i < 1200; i++) { seen.add(d); d = plus(d, 1); } expect(seen.size).toBe(1200); expect(plus("2028-02-28", 1)).toBe("2028-02-29"); expect(weekday("2026-12-27")).toBe(0); expect(sunday("2026-12-30")).toBe("2026-12-27");
});
it("changes the plan without rewriting the past", () => {
  const t = reschedule(task("a", 127), "2026-06-01", 2);
  expect(daysOn(t, "2026-05-31")).toBe(127); expect(daysOn(t, "2026-06-01")).toBe(2); expect(daysOn(t, "2025-12-31")).toBe(0); expect(falls(t, "2026-06-02")).toBe(false);
  expect(reschedule(t, "2026-06-01", 127).rules).toHaveLength(1); expect(daysText(62)).toBe("weekdays"); expect(daysText(10)).toBe("Mon, Wed");
});
it("counts streaks kindly", () => {
  const weekdays = daily({ tasks: [task("a", 62)], checks: Object.fromEntries(["2026-06-04", "2026-06-05", "2026-06-08"].map((d) => [d, { a: 1 }])) });
  expect(progress(weekdays, "2026-06-08").streak).toBe(3); // the weekend had nothing planned
  expect(progress(weekdays, "2026-06-09").streak).toBe(3); // today isn't over yet
  expect(progress(weekdays, "2026-06-10").streak).toBe(0);
  expect(progress({ ...weekdays, rest: ["2026-06-09"] }, "2026-06-10").streak).toBe(3); expect(progress(weekdays, "2026-06-10").best).toBe(3);
});
it("gives badges, and takes them back when a tick was a mistake", () => {
  const d = daily({ tasks: [task("a", 127), task("b", 127)], checks: run("2026-06-07", 7, ["a", "b"]) });
  expect(got(d, "2026-06-13")).toEqual(expect.arrayContaining(["tick:10", "streak:7", "perfect:7", "fullweek"])); expect(progress(d, "2026-06-13").ticks).toBe(14);
  const less = { ...d, checks: { ...d.checks, "2026-06-10": { a: 1 } } }; expect(got(less, "2026-06-13")).not.toContain("perfect:7"); expect(got(less, "2026-06-13")).not.toContain("fullweek");
});
it("needs every glass of water", () => {
  const d = daily({ tasks: [task("w", 127, { times: 3 })], checks: { "2026-06-07": { w: 2 } } });
  expect(sum(d, "2026-06-07")).toEqual({ planned: 1, done: 0, rest: false }); expect(progress(d, "2026-06-07")).toMatchObject({ ticks: 0, streak: 1 });
});
it("tracks goals by the week", () => {
  const g = (id: string, weekly: number) => ({ id, name: id, icon: "books", weekly, sort: 0, at: "" }), d = daily({ goals: [g("read", 3), g("hw", 0), g("play", 0)], tasks: [task("a", 127, { goalId: "read" }), task("b", 127, { goalId: "hw" }), task("c", 127, { goalId: "play" })], checks: { ...run("2026-06-07", 3, ["a"]), "2026-06-14": { a: 1, b: 1, c: 1 } } });
  expect(progress(d, "2026-06-09").goals.get("read")).toMatchObject({ ticks: 3, week: 3 }); expect(progress(d, "2026-06-14").goals.get("read")).toMatchObject({ ticks: 4, week: 1 }); expect(got(d, "2026-06-14")).toEqual(expect.arrayContaining(["week:1", "all"]));
});
it("stays quick after years of ticks", () => {
  const tasks = Array.from({ length: 15 }, (_, i) => task(`t${i}`, 127)), d = daily({ tasks, checks: run("2020-01-01", 2500, tasks.map((t) => t.id)) }), t0 = performance.now(); progress(d, "2026-11-04"); expect(performance.now() - t0).toBeLessThan(500);
});
