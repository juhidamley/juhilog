import { useState } from "react";
import { Icon } from "../art/Sprite";
import { dropGoal, dropTask, nextSort, saveGoal, saveTask, useDaily } from "../lib/daily";
import { daysOn, daysText, EVERY, NAMES, reschedule, WEEKDAYS, WEEKENDS } from "../lib/days";
import { yay } from "../lib/sound";
import type { Goal, Task } from "../lib/types";
import { Pick, Says, Sheet, useToast, useTry, Window } from "../ui";
import { GOAL_ICONS, icon } from "./parts";

const STARTERS: [string, string, string, number, number, number][] = [["Homework", "pencil", "Finish homework", WEEKDAYS, 1, 5], ["Class", "school", "Go to class", WEEKDAYS, 1, 0], ["Reading", "books", "Read a little", EVERY, 1, 5], ["Games", "pad", "Play something", EVERY, 1, 3], ["Water", "drop", "Drink water", EVERY, 6, 0], ["Moving", "paw", "Go for a walk", EVERY, 1, 3]];

function TaskForm({ task, days: start, onClose }: { task: Task | null; days: number; onClose: () => void }) {
  const { daily, today } = useDaily(), attempt = useTry(), toast = useToast(), [name, setName] = useState(task?.name ?? ""), [days, setDays] = useState(start), [times, setTimes] = useState(task?.times ?? 1), [goalId, setGoal] = useState(task?.goalId ?? ""), [sure, setSure] = useState(false);
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); const base: Task = task ?? { id: crypto.randomUUID(), goalId: null, name, times, rules: [], once: null, sort: nextSort(daily.tasks), at: new Date().toISOString() };
    if (!task?.once && !days) return toast("Pick at least one day.", { bad: true });
    if (await attempt(async () => { await saveTask({ ...(task?.once ? base : reschedule(base, today, days)), name: name.trim(), times, goalId: goalId || null }); return true; })) onClose();
  };
  return (
    <Sheet title={task ? "Change this" : "Something new"} onClose={onClose}><form onSubmit={save}>
      <label>What is it?<input value={name} maxLength={120} required onChange={(e) => setName(e.target.value)} placeholder="Read ten pages" /></label>
      {!task?.once && <fieldset><legend>Which days?</legend><div className="daypick">{NAMES.map((n, i) => <button key={n} type="button" aria-pressed={Boolean(days & (1 << i))} onClick={() => setDays(days ^ (1 << i))}>{n}</button>)}</div><div className="row"><button type="button" onClick={() => setDays(EVERY)}>Every day</button><button type="button" onClick={() => setDays(WEEKDAYS)}>Weekdays</button><button type="button" onClick={() => setDays(WEEKENDS)}>Weekends</button></div></fieldset>}
      <div className="fields"><label>Goal<select value={goalId} onChange={(e) => setGoal(e.target.value)}><option value="">None</option>{daily.goals.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label><label>Times a day<input type="number" inputMode="numeric" min={1} max={50} value={times} onChange={(e) => setTimes(Math.max(1, Math.min(50, Math.round(Number(e.target.value)) || 1)))} /></label></div>
      {task && !task.once && <p className="quiet">New days start today. Days you've already done stay as they were.</p>}
      <div className="row"><button className="go">Save</button>
        {task && !task.once && daysOn(task, today) > 0 && <button type="button" onClick={async () => { if (await attempt(async () => { await saveTask(reschedule(task, today, 0)); return true; })) { toast(`${task.name} is resting. Its carrots are safe.`); onClose(); } }}>Retire it</button>}
        {task && (sure ? <button type="button" className="danger" onClick={async () => { if (await attempt(async () => { await dropTask(task.id); return true; })) onClose(); }}>Delete it and all its ticks</button> : <button type="button" onClick={() => setSure(true)}>Delete</button>)}</div>
    </form></Sheet>
  );
}

function GoalForm({ goal, onClose }: { goal: Goal | null; onClose: () => void }) {
  const { daily } = useDaily(), attempt = useTry(), [name, setName] = useState(goal?.name ?? ""), [pic, setPic] = useState(goal?.icon ?? "books"), [weekly, setWeekly] = useState(goal?.weekly ?? 0), [sure, setSure] = useState(false);
  return (
    <Sheet title={goal ? "Change this goal" : "A new goal"} onClose={onClose}><form onSubmit={async (e) => { e.preventDefault(); if (await attempt(async () => { await saveGoal({ id: goal?.id ?? crypto.randomUUID(), name: name.trim(), icon: pic, weekly, sort: goal?.sort ?? nextSort(daily.goals), at: goal?.at ?? new Date().toISOString() }); return true; })) onClose(); }}>
      <label>Name<input value={name} required maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="Reading" /></label>
      <fieldset><legend>Picture</legend><div className="icons">{GOAL_ICONS.map((n) => <button key={n} type="button" aria-label={n} aria-pressed={pic === n} onClick={() => setPic(n)}><Icon name={n} /></button>)}</div></fieldset>
      <label>Ticks to aim for each week. Leave it at 0 for no target.<input type="number" inputMode="numeric" min={0} max={200} value={weekly} onChange={(e) => setWeekly(Math.max(0, Math.min(200, Math.round(Number(e.target.value)) || 0)))} /></label>
      <div className="row"><button className="go">Save</button>{goal && (sure ? <button type="button" className="danger" onClick={async () => { if (await attempt(async () => { await dropGoal(goal.id); return true; })) onClose(); }}>Delete it, but keep the checklist</button> : <button type="button" onClick={() => setSure(true)}>Delete</button>)}</div>
    </form></Sheet>
  );
}

export function Plan() {
  const { daily, today } = useDaily(), attempt = useTry(), toast = useToast(), [on, setOn] = useState(-1), [task, setTask] = useState<Task | "new" | null>(null), [goal, setGoal] = useState<Goal | "new" | null>(null);
  const all = daily.tasks.filter((t) => !t.once), active = all.filter((t) => daysOn(t, today)), shown = active.filter((t) => on < 0 || daysOn(t, today) & (1 << on)), retired = all.filter((t) => !daysOn(t, today));
  const move = (i: number, by: number) => { const a = shown[i], b = shown[i + by]; if (a && b) void attempt(async () => { await saveTask({ ...a, sort: b.sort }); await saveTask({ ...b, sort: a.sort }); }); };
  const start = (s: (typeof STARTERS)[number]) => attempt(async () => { const [name, pic, what, days, times, weekly] = s, at = new Date().toISOString(), g = daily.goals.find((x) => x.name === name) ?? { id: crypto.randomUUID(), name, icon: pic, weekly, sort: nextSort(daily.goals), at }; await saveGoal(g); await saveTask({ id: crypto.randomUUID(), goalId: g.id, name: what, times, rules: [{ from: today, days }], once: null, sort: nextSort(daily.tasks), at }); yay(); toast(`${what}, ${daysText(days)}. Tap it to change anything.`); });
  const left = STARTERS.filter(([name]) => !daily.goals.some((g) => g.name === name));
  return (
    <div className="columns"><div className="main">
      <Window title="The plan" side={<span className="count">{shown.length}</span>}>
        <Pick label="Day" value={on} onPick={setOn} options={[[-1, "All"], ...NAMES.map((n, i) => [i, n] as const)]} />
        {shown.length ? <ul className="planned">{shown.map((t, i) => { const g = daily.goals.find((x) => x.id === t.goalId); return <li key={t.id}><button className="plain" onClick={() => setTask(t)}>{g ? <Icon name={icon(g.icon)} /> : <Icon name="carrot" />}<span><b>{t.name}</b><small>{daysText(daysOn(t, today))}{t.times > 1 ? `, ${t.times} times` : ""}</small></span></button><span className="nudge"><button aria-label={`Move ${t.name} up`} disabled={!i} onClick={() => move(i, -1)}>▲</button><button aria-label={`Move ${t.name} down`} disabled={i === shown.length - 1} onClick={() => move(i, 1)}>▼</button></span></li>; })}</ul>
          : <Says who="clover">{on < 0 ? "Nothing planned yet. Start with one small thing." : `${NAMES[on]} is wide open.`}</Says>}
        <div className="row"><button className="go" onClick={() => setTask("new")}>Add to {on < 0 ? "the plan" : NAMES[on]}</button></div>
        {left.length > 0 && <><h3>Quick starts</h3><div className="checks">{left.map((s) => <button key={s[0]} onClick={() => start(s)}><Icon name={icon(s[1])} />{s[2]}</button>)}</div></>}
        {retired.length > 0 && <details><summary>Retired ({retired.length})</summary><ul className="planned">{retired.map((t) => <li key={t.id}><button className="plain" onClick={() => setTask(t)}><Icon name="moon" /><span><b>{t.name}</b><small>Tap to bring it back</small></span></button></li>)}</ul></details>}
      </Window>
    </div><div className="aside">
      <Window title="Goals"><ul className="planned">{daily.goals.map((g) => <li key={g.id}><button className="plain" onClick={() => setGoal(g)}><Icon name={icon(g.icon)} /><span><b>{g.name}</b><small>{g.weekly ? `${g.weekly} a week` : "no target"}</small></span></button></li>)}</ul>
        {!daily.goals.length && <Says who="malloc" face="happy">Goals are baskets for carrots. Reading gets one, homework gets one.</Says>}<div className="row"><button onClick={() => setGoal("new")}>Add a goal</button></div></Window>
    </div>
      {task && <TaskForm task={task === "new" ? null : task} days={task === "new" ? (on < 0 ? EVERY : 1 << on) : daysOn(task, today)} onClose={() => setTask(null)} />}
      {goal && <GoalForm goal={goal === "new" ? null : goal} onClose={() => setGoal(null)} />}
    </div>
  );
}
