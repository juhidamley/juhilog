import { useState } from "react";
import { Icon, Posed } from "../art/Sprite";
import { POSES } from "../art/bunnies";
import { nextSort, saveTask, useDaily } from "../lib/daily";
import { listFor, NAMES, plus, read, sum, sunday } from "../lib/days";
import { go, href } from "../lib/route";
import { Says, useTry, Window } from "../ui";
import { Checklist, Meter, RestButton, useProgress } from "./parts";

export const dayIcon = (s: { planned: number; done: number; rest: boolean }) => (s.planned && s.done === s.planned ? "daisy" : s.rest ? "moon" : s.done ? "sprout" : null);
const long = (day: string) => read(day).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

function chat(planned: number, done: number, resting: boolean, streak: number, when: "past" | "today" | "future") {
  if (when === "future") return ["nap", "That's a problem for a future bunny. You can look, but not tick."] as const;
  if (resting) return ["nap", "Resting counts. Your streak is safe with me."] as const;
  if (!planned) return ["nap", "Nothing planned. Suspicious, but lovely."] as const;
  if (done === planned) return ["carrot", when === "today" ? "Everything! I'm keeping all these carrots. Forever." : "You did everything that day. I still have the carrots."] as const;
  if (when === "past") return ["nap", "It's allowed to be like that. You can still tick things you forgot."] as const;
  if (!done) return ["cheer", streak > 1 ? `${streak} days in a row! Pick the easiest one and go.` : "Pick the easiest one and go. I'll be dramatic about it."] as const;
  return ["cheer", planned - done === 1 ? "ONE LEFT. I can't look." : `${done} down, ${planned - done} to go!`] as const;
}

export function Today({ day }: { day: string }) {
  const { daily, today } = useDaily(), attempt = useTry(), [extra, setExtra] = useState(""), p = useProgress(), s = sum(daily, day), start = sunday(day), show = (d: string) => go(href("daily", d === today ? {} : { day: d }), true);
  const [pose, line] = chat(s.planned, s.done, s.rest, p.streak, day < today ? "past" : day > today ? "future" : "today");
  const add = async (e: React.FormEvent) => { e.preventDefault(); const name = extra.trim(); if (name && (await attempt(async () => { await saveTask({ id: crypto.randomUUID(), goalId: null, name, times: 1, rules: [], once: day, sort: nextSort(daily.tasks), at: new Date().toISOString() }); return true; }))) setExtra(""); };
  return (
    <div className="columns"><div className="main">
      <Window title={day === today ? "Today" : long(day)}>
        <div className="week"><button aria-label="Last week" onClick={() => show(plus(day, -7))}>‹</button>{Array.from({ length: 7 }, (_, i) => { const d = plus(start, i), x = sum(daily, d), pic = dayIcon(x); return <button key={d} aria-pressed={d === day} aria-label={`${long(d)}, ${x.done} of ${x.planned} done`} className={d === today ? "now-day" : ""} onClick={() => show(d)}><small>{NAMES[i]}</small><b>{read(d).getDate()}</b>{pic && d <= today ? <Icon name={pic} /> : <i className="dot" />}</button>; })}<button aria-label="Next week" onClick={() => show(plus(day, 7))}>›</button></div>
        {s.planned > 0 && <div className="line"><Meter value={s.done} of={s.planned} label="Done" /><b>{s.done}/{s.planned}</b></div>}
        {daily.tasks.length === 0 ? <div className="empty"><Posed pose={POSES.carrot} className="bob" /><p>No checklist yet. Tell Malloc what a good day looks like and he'll hand you a carrot for each thing you do.</p><button className="go" onClick={() => go(href("daily/plan"))}>Make a plan</button></div>
          : listFor(daily, day).length ? <Checklist day={day} /> : <p className="quiet">Nothing planned for this day.</p>}
        {daily.tasks.length > 0 && <form className="oneoff" onSubmit={add}><input value={extra} maxLength={120} onChange={(e) => setExtra(e.target.value)} placeholder={day === today ? "Just for today…" : "Just for this day…"} aria-label="Add something just for this day" /><button className="go" disabled={!extra.trim()}>Add</button></form>}
        <div className="row"><RestButton day={day} />{day !== today && <button onClick={() => show(today)}>Back to today</button>}</div>
      </Window>
    </div><div className="aside">
      <Window title={`${POSES[pose].who[0].toUpperCase()}${POSES[pose].who.slice(1)} says`}><div className="says"><Posed pose={POSES[pose]} className="bob" /><p>{line}</p></div></Window>
      <Window title="So far"><dl className="numbers"><div><dd>{p.streak}</dd><dt>{p.streak === 1 ? "day" : "days"} in a row</dt></div><div><dd>{p.ticks}</dd><dt>{p.ticks === 1 ? "carrot" : "carrots"}</dt></div></dl></Window>
      {daily.goals.length > 0 && <Window title="Goals this week"><Goals /></Window>}
    </div></div>
  );
}

export function Goals() {
  const { daily } = useDaily(), p = useProgress();
  if (!daily.goals.length) return <Says who="clover">Goals gather your ticks, so you can watch reading or homework add up.</Says>;
  return <ul className="goals">{daily.goals.map((g) => { const x = p.goals.get(g.id)!, next = p.badges.find((b) => b.goal === g.id && !b.got) ?? null; return <li key={g.id}><Icon name={g.icon as never} /><div><b>{g.name}</b>
    {g.weekly > 0 ? <><div className="line"><Meter value={x.week} of={g.weekly} label={`${g.name} this week`} /><b>{x.week}/{g.weekly}</b></div></> : <p className="quiet">{x.week} this week</p>}
    <small>{x.ticks} ever{next ? `, ${next.need - x.ticks} to the next badge` : ". Every badge earned!"}</small></div></li>; })}</ul>;
}
