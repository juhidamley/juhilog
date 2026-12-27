import { now, progress, type Badge } from "./days";
import { call, Oops, peek, set, setWaiting, touch, useStore, waiting } from "./store";
import type { Daily, Goal, Prefs, Task } from "./types";

const put = (daily: Daily) => { touch(); set({ daily }); };
export const today = () => now(peek().prefs.dayEnds);
/** Changes the screen first, then the server. If the server says no, puts it back. */
async function save(next: Daily, path: string, method: string, body?: unknown) {
  const before = peek().daily; put(next);
  if (peek().mode === "device") return;
  try { await call(path, method, body); } catch (e) { put(before); throw e; }
}
const swap = <T extends { id: string }>(list: T[], one: T) => (list.some((x) => x.id === one.id) ? list.map((x) => (x.id === one.id ? one : x)) : [...list, one]);
const order = <T extends { sort: number }>(list: T[]) => [...list].sort((a, b) => a.sort - b.sort);

export const saveGoal = (g: Goal) => { const d = peek().daily; return save({ ...d, goals: order(swap(d.goals, g)) }, "daily?what=goal", "POST", g); };
export const saveTask = (t: Task) => { const d = peek().daily; return save({ ...d, tasks: order(swap(d.tasks, t)) }, "daily?what=task", "POST", t); };
export const dropGoal = (id: string) => { const d = peek().daily; return save({ ...d, goals: d.goals.filter((g) => g.id !== id), tasks: d.tasks.map((t) => (t.goalId === id ? { ...t, goalId: null } : t)) }, `daily?what=goal&id=${id}`, "DELETE"); };
export const dropTask = (id: string) => { const d = peek().daily; return save({ ...d, tasks: d.tasks.filter((t) => t.id !== id), checks: Object.fromEntries(Object.entries(d.checks).map(([k, v]) => { const { [id]: _, ...rest } = v; return [k, rest]; })) }, `daily?what=task&id=${id}`, "DELETE"); };
export const rest = (day: string, on: boolean) => { const d = peek().daily; return save({ ...d, rest: on ? [...d.rest, day] : d.rest.filter((x) => x !== day) }, "daily?what=rest", "POST", { day, on }); };
export const nextSort = (list: { sort: number }[]) => Math.max(0, ...list.map((x) => x.sort)) + 1;

/** Sets how many times something is ticked on a day. Works offline. Returns any badges this just earned. */
export function tick(taskId: string, day: string, n: number): Badge[] {
  const d = peek().daily, at = today(), before = new Set(progress(d, at).badges.filter((b) => b.got).map((b) => b.id)), on = { ...d.checks[day] };
  if (n) on[taskId] = n; else delete on[taskId];
  const next = { ...d, checks: { ...d.checks, [day]: on } }; put(next);
  if (peek().mode === "cloud") { setWaiting({ ...waiting(), [`${day}|${taskId}`]: n }); void flush(); }
  return progress(next, at).badges.filter((b) => b.got && !before.has(b.id));
}

let busy = false;
export async function flush() {
  if (busy || peek().mode !== "cloud" || !peek().canEdit) return;
  busy = true;
  try {
    for (let k; (k = Object.keys(waiting())[0]); ) {
      const count = waiting()[k], [day, taskId] = k.split("|");
      // A refused tick (say, its task was deleted on another device) is let go. Anything else waits for a better moment.
      try { await call("daily?what=check", "POST", { taskId, day, count }); } catch (e) { if (!(e instanceof Oops) || e.status !== 400) return; }
      touch(); const w = waiting(); if (w[k] === count) { delete w[k]; setWaiting(w); }
    }
  } finally { busy = false; }
}
addEventListener("online", () => void flush());

export async function savePrefs(part: Partial<Prefs>) {
  touch();
  if (peek().mode === "device") return set({ prefs: { ...peek().prefs, ...part } });
  set({ prefs: await call<Prefs>("settings", "POST", part) });
}
export const useDaily = () => { const { daily, prefs } = useStore(); return { daily, today: now(prefs.dayEnds) }; };
