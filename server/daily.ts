import type { Query, Row } from "./db.js";
import { Bad } from "./games.js";
import type { Daily } from "../src/lib/types.js";

const uuid = (v: unknown) => { if (typeof v !== "string" || !/^[0-9a-f-]{36}$/i.test(v)) throw new Bad("I lost track of which one that is."); return v; };
const day = (v: unknown) => { if (typeof v !== "string" || !/^\d{4}-\d\d-\d\d$/.test(v) || Number.isNaN(Date.parse(v))) throw new Bad("That should be a date."); return v; };
const name = (v: unknown) => { const s = typeof v === "string" ? v.trim() : ""; if (!s) throw new Bad("It needs a name."); return s.slice(0, 120); };
const whole = (v: unknown, low: number, high: number) => { if (!Number.isInteger(v) || (v as number) < low || (v as number) > high) throw new Bad(`That should be a number from ${low} to ${high}.`); return v as number; };
const at = (v: unknown) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : new Date().toISOString());
const rules = (v: unknown) => {
  if (!Array.isArray(v) || v.length > 500) throw new Bad("I couldn't read those days.");
  return JSON.stringify(v.map((r) => ({ from: day(r?.from), days: whole(r?.days, 0, 127) })).sort((a, b) => a.from.localeCompare(b.from)));
};

export async function daily(q: Query, owner: string): Promise<Daily> {
  const [goals, tasks, checks, rest] = await Promise.all([
    q(`select id, name, icon, weekly, sort, created_at as at from daily_goals where owner = $1 order by sort, created_at`, [owner]),
    q(`select id, goal_id as "goalId", name, times, rules, once::text as once, sort, created_at as at from daily_tasks where owner = $1 order by sort, created_at`, [owner]),
    q(`select day::text as day, jsonb_object_agg(task_id, count) as done from daily_checks where owner = $1 group by day`, [owner]),
    q(`select day::text as day from daily_rest where owner = $1`, [owner]),
  ]);
  const tidy = (r: Row) => ({ ...r, at: new Date(r.at).toISOString() });
  return { goals: goals.map(tidy) as Daily["goals"], tasks: tasks.map(tidy) as Daily["tasks"], checks: Object.fromEntries(checks.map((r) => [r.day, r.done])), rest: rest.map((r) => r.day) };
}

/** Every save sends the whole thing, so sending it twice is harmless. That's what lets ticks wait out bad signal. */
export async function saveDaily(q: Query, owner: string, what: string | null, b: Row) {
  switch (what) {
    case "goal":
      await q(`insert into daily_goals (id, owner, name, icon, weekly, sort, created_at) values ($1, $2, $3, $4, $5, $6, $7)
        on conflict (id) do update set name = excluded.name, icon = excluded.icon, weekly = excluded.weekly, sort = excluded.sort where daily_goals.owner = $2`,
        [uuid(b.id), owner, name(b.name), String(b.icon ?? "daisy").slice(0, 20), whole(b.weekly ?? 0, 0, 200), Number(b.sort) || 0, at(b.at)]);
      return;
    case "task":
      await q(`insert into daily_tasks (id, owner, goal_id, name, times, rules, once, sort, created_at)
        values ($1, $2, (select id from daily_goals where id = $3 and owner = $2), $4, $5, $6, $7, $8, $9)
        on conflict (id) do update set goal_id = excluded.goal_id, name = excluded.name, times = excluded.times, rules = excluded.rules, once = excluded.once, sort = excluded.sort where daily_tasks.owner = $2`,
        [uuid(b.id), owner, b.goalId ? uuid(b.goalId) : null, name(b.name), whole(b.times ?? 1, 1, 50), rules(b.rules ?? []), b.once ? day(b.once) : null, Number(b.sort) || 0, at(b.at)]);
      return;
    case "check": {
      const count = whole(b.count, 0, 50), key = [owner, uuid(b.taskId), day(b.day)];
      if (count) await q(`insert into daily_checks (owner, task_id, day, count) select $1, id, $3, $4 from daily_tasks where id = $2 and owner = $1 on conflict (task_id, day) do update set count = excluded.count`, [...key, count]);
      else await q(`delete from daily_checks where owner = $1 and task_id = $2 and day = $3`, key);
      return;
    }
    case "rest":
      if (b.on) await q(`insert into daily_rest (owner, day) values ($1, $2) on conflict do nothing`, [owner, day(b.day)]);
      else await q(`delete from daily_rest where owner = $1 and day = $2`, [owner, day(b.day)]);
      return;
  }
  throw new Bad("I don't know what that is.");
}

export async function dropDaily(q: Query, owner: string, what: string | null, id: unknown) {
  if (what !== "goal" && what !== "task") throw new Bad("I don't know what that is.");
  await q(`delete from ${what === "goal" ? "daily_goals" : "daily_tasks"} where owner = $1 and id = $2`, [owner, uuid(id)]);
}

export async function restoreDaily(q: Query, owner: string, d: Row) {
  for (const g of Array.isArray(d.goals) ? d.goals.slice(0, 200) : []) await saveDaily(q, owner, "goal", g);
  for (const t of Array.isArray(d.tasks) ? d.tasks.slice(0, 2000) : []) await saveDaily(q, owner, "task", t);
  const checks = Object.entries((d.checks ?? {}) as Record<string, Record<string, number>>).flatMap(([on, done]) => Object.entries(done).map(([id, count]) => ({ day: day(on), task_id: uuid(id), count: whole(count, 1, 50) })));
  if (checks.length) await q(`insert into daily_checks (owner, task_id, day, count) select $1, r.task_id, r.day, r.count from jsonb_to_recordset($2::jsonb) as r(task_id uuid, day date, count smallint) join daily_tasks t on t.id = r.task_id and t.owner = $1 on conflict (task_id, day) do nothing`, [owner, JSON.stringify(checks)]);
  for (const on of Array.isArray(d.rest) ? d.rest.slice(0, 5000) : []) await saveDaily(q, owner, "rest", { day: on, on: true });
}
