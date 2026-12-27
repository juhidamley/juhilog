import type { Daily, Goal, Task } from "./types";

// Everything about days, streaks and badges is worked out from the ticks themselves, so un-ticking something always undoes it properly.
const pad = (n: number) => String(n).padStart(2, "0");
const parts = (day: string) => day.split("-").map(Number) as [number, number, number];
export const write = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Noon keeps daylight saving from nudging anything into the wrong day. */
export const read = (day: string) => { const [y, m, d] = parts(day); return new Date(y, m - 1, d, 12); };
export const plus = (day: string, n: number) => { const [y, m, d] = parts(day); return write(new Date(y, m - 1, d + n, 12)); };
export const weekday = (day: string) => read(day).getDay();
export const between = (a: string, b: string) => Math.round((read(b).getTime() - read(a).getTime()) / 864e5);
/** 1 AM still belongs to last night, until `ends`. */
export const now = (ends: number, at = new Date()) => { const d = new Date(at); return write(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getHours() < ends ? 1 : 0), 12)); };
export const sunday = (day: string) => plus(day, -weekday(day));

export const EVERY = 127, WEEKDAYS = 62, WEEKENDS = 65, NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export function daysText(days: number) {
  if (days === EVERY) return "every day"; if (days === WEEKDAYS) return "weekdays"; if (days === WEEKENDS) return "weekends"; if (!days) return "resting";
  return NAMES.filter((_, i) => days & (1 << i)).join(", ");
}
export const daysOn = (t: Task, day: string) => { let days = 0; for (const r of t.rules) if (r.from <= day) days = r.days; return days; };
export const falls = (t: Task, day: string) => (t.once ? t.once === day : Boolean(daysOn(t, day) & (1 << weekday(day))));
/** Changes a task's days from `day` on, and leaves everything before it alone. */
export const reschedule = (t: Task, day: string, days: number) => ({ ...t, rules: [...t.rules.filter((r) => r.from < day), { from: day, days }].filter((r, i, all) => !i || r.days !== all[i - 1].days) });

export const count = (d: Daily, t: Task, day: string) => d.checks[day]?.[t.id] ?? 0;
export const done = (d: Daily, t: Task, day: string) => count(d, t, day) >= t.times;
/** What's planned, plus anything you ticked that day even if the plan has changed since. */
export const listFor = (d: Daily, day: string) => d.tasks.filter((t) => falls(t, day) || count(d, t, day) > 0);
export type Sum = { planned: number; done: number; rest: boolean };
export function sum(d: Daily, day: string): Sum {
  const list = listFor(d, day);
  return { planned: list.length, done: list.filter((t) => done(d, t, day)).length, rest: d.rest.includes(day) };
}

export type Badge = { id: string; name: string; line: string; icon: string; need: number; have: number; got: string | null; goal?: string };
const TICKS: [number, string, string][] = [[1, "First hop", "Tick one thing."], [10, "Pocketful", "Tick 10 things."], [50, "Just in case", "Tick 50 things. Malloc approves."], [100, "Hundred carrots", "Tick 100 things."], [250, "Whole burrow", "Tick 250 things."], [500, "Malloc's heap", "Tick 500 things. None were freed."], [1000, "Out of memory", "Tick 1,000 things."], [2500, "Legendary hoard", "Tick 2,500 things."]];
const PERFECT: [number, string, string][] = [[1, "Clean plate", "Finish everything in a day."], [7, "Tidy burrow", "Finish everything on 7 days."], [30, "In full bloom", "Finish everything on 30 days."], [100, "Secret garden", "Finish everything on 100 days."]];
const STREAK: [number, string, string][] = [[3, "Hop, hop, hop", "Show up 3 days in a row."], [7, "Whole week", "Show up 7 days in a row."], [14, "Two weeks", "Show up 14 days in a row."], [30, "Moon and back", "Show up 30 days in a row."], [60, "Seasoned", "Show up 60 days in a row."], [100, "Triple digits", "Show up 100 days in a row."], [365, "Once around the sun", "Show up every day for a year."]];
const WEEKS: [number, string, string][] = [[1, "On target", "Hit a goal's weekly target."], [10, "Sharpshooter", "Hit weekly targets 10 times."], [50, "Never misses", "Hit weekly targets 50 times."]];
export const STEPS = [5, 25, 50, 100, 250, 500, 1000];

export type Progress = { ticks: number; perfect: number; streak: number; best: number; goals: Map<string, { ticks: number; week: number; streak: number }>; badges: Badge[]; days: number };

export function progress(d: Daily, today: string): Progress {
  const first = Object.keys(d.checks).filter((k) => Object.keys(d.checks[k]).length).sort()[0], got = new Map<string, string>(), win = (id: string, day: string) => { if (!got.has(id)) got.set(id, day); };
  const rest = new Set(d.rest), tasks = new Map(d.tasks.map((t) => [t.id, t])), goals = new Map(d.goals.map((g) => [g.id, { ticks: 0, week: 0, streak: 0 }]));
  let ticks = 0, perfect = 0, streak = 0, best = 0, hits = 0, idle = 0, fullWeeks = 0, weekPlanned = 0, weekPerfect = 0, days = 0;
  if (d.rest.length) win("nap", [...d.rest].sort()[0]);
  if (first) for (let day = first < today ? first : today; day <= today; day = plus(day, 1)) {
    if (weekday(day) === 0) { goals.forEach((g) => { g.week = 0; }); weekPlanned = weekPerfect = 0; }
    const list = listFor(d, day), finished = list.filter((t) => done(d, t, day)), touched = Object.entries(d.checks[day] ?? {}).filter(([id, n]) => n > 0 && tasks.has(id)).length;
    ticks += finished.length; if (touched) days++;
    for (const t of finished) {
      const g = t.goalId && goals.get(t.goalId), goal = g && d.goals.find((x) => x.id === t.goalId); if (!g || !goal) continue;
      g.ticks++; g.week++;
      for (const s of STEPS) if (g.ticks === s) win(`goal:${goal.id}:${s}`, day);
      if (goal.weekly && g.week === goal.weekly) { hits++; for (const [n] of WEEKS) if (hits >= n) win(`week:${n}`, day); }
    }
    if (d.goals.length > 2 && new Set(finished.map((t) => t.goalId).filter(Boolean)).size === d.goals.length) win("all", day);
    for (const [n] of TICKS) if (ticks >= n) win(`tick:${n}`, day);
    const full = list.length > 0 && finished.length === list.length;
    if (full) { perfect++; for (const [n] of PERFECT) if (perfect >= n) win(`perfect:${n}`, day); }
    if (list.length && !rest.has(day)) { weekPlanned++; if (full) weekPerfect++; }
    if (weekday(day) === 6 && weekPlanned >= 5 && weekPlanned === weekPerfect) { fullWeeks++; win("fullweek", day); }
    // Resting, or a day with nothing planned, never breaks a streak. Neither does today, until it's over.
    if (touched) { streak++; if (idle >= 7) win("back", day); idle = 0; best = Math.max(best, streak); for (const [n] of STREAK) if (streak >= n) win(`streak:${n}`, day); }
    else { idle++; if (list.length && !rest.has(day) && day !== today) streak = 0; }
  }
  const row = (kind: string, icon: string, have: number) => ([need, name, line]: [number, string, string]): Badge => ({ id: `${kind}:${need}`, name, line, icon, need, have: Math.min(have, need), got: got.get(`${kind}:${need}`) ?? null });
  const one = (id: string, name: string, line: string, icon: string): Badge => ({ id, name, line, icon, need: 1, have: got.has(id) ? 1 : 0, got: got.get(id) ?? null });
  const badges = [
    ...TICKS.map(row("tick", "carrot", ticks)), ...STREAK.map(row("streak", "paw", best)), ...PERFECT.map(row("perfect", "daisy", perfect)), ...WEEKS.map(row("week", "trophy", hits)),
    one("fullweek", "Spotless week", "Finish everything, Sunday to Saturday.", "trophy"), one("all", "Bit of everything", "Tick something for every goal in one day. Needs three goals or more.", "tulip"),
    one("back", "Welcome back", "Come back after a week away. Nobody was cross.", "house"), one("nap", "Bunny nap", "Take a rest day on purpose.", "moon"),
    ...d.goals.flatMap((g: Goal) => { const have = goals.get(g.id)!.ticks, next = STEPS.findIndex((s) => have < s); return STEPS.slice(0, next < 0 ? STEPS.length : next + 1).map((need): Badge => ({ id: `goal:${g.id}:${need}`, name: `${g.name}, ${need}`, line: `Tick ${g.name} ${need} times.`, icon: g.icon, need, have: Math.min(have, need), got: got.get(`goal:${g.id}:${need}`) ?? null, goal: g.id })); }),
  ];
  return { ticks, perfect, streak, best, goals, badges, days };
}
