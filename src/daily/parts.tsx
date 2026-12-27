import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { Icon, Posed } from "../art/Sprite";
import { POSES } from "../art/bunnies";
import { art, type ArtName } from "../art/sprites";
import { count, done, listFor, progress, type Badge } from "../lib/days";
import { rest, tick, useDaily } from "../lib/daily";
import { blip, note, yay } from "../lib/sound";
import type { Task } from "../lib/types";
import { Sheet, useTry } from "../ui";

export const GOAL_ICONS: ArtName[] = ["pencil", "school", "books", "pad", "drop", "paw", "heart", "carrot", "music", "moon", "house", "palette", "letter", "tv", "chart", "daisy", "tulip", "sprout"];
export const icon = (name: string): ArtName => (name in art ? (name as ArtName) : "daisy");

const Cheer = createContext<(b: Badge[]) => void>(() => {});
/** Stops everything and makes a fuss of you. */
export function CheerHome({ children }: { children: ReactNode }) {
  const [won, setWon] = useState<Badge[]>([]), cheer = useCallback((b: Badge[]) => { if (b.length) { setWon(b); yay(); [84, 88, 91, 96].forEach((n, i) => note(n, 0.6, 0.04, 0.5 + i * 0.1)); } }, []);
  return <Cheer.Provider value={cheer}>{children}{won.length > 0 && <Sheet title={won.length > 1 ? `${won.length} new badges!` : "New badge!"} onClose={() => setWon([])}>
    <div className="cheer"><div className="rain" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <Icon key={i} name={(["carrot", "heart", "daisy", "tulip"] as const)[i % 4]} style={{ left: `${(i * 37) % 96}%`, animationDelay: `${(i * 0.23) % 1.9}s` }} />)}</div>
      <Posed pose={POSES.crown} className="bob" />{won.map((b) => <div key={b.id}><h3><Icon name={icon(b.icon)} />{b.name}</h3><p>{b.line}</p></div>)}<button className="go" onClick={() => setWon([])}>Hooray</button></div>
  </Sheet>}</Cheer.Provider>;
}

export const useProgress = () => { const { daily, today } = useDaily(); return useMemo(() => progress(daily, today), [daily, today]); };

function Item({ task, day, future }: { task: Task; day: string; future: boolean }) {
  const { daily } = useDaily(), cheer = useContext(Cheer), n = count(daily, task, day), full = done(daily, task, day), goal = daily.goals.find((g) => g.id === task.goalId);
  const set = (to: number) => { const before = listFor(daily, day).filter((t) => t.id !== task.id).every((t) => done(daily, t, day)); if (to >= task.times && !full) { if (before) yay(); else note(79, 0.35, 0.05); } else blip(); cheer(tick(task.id, day, to)); };
  return (
    <li className={full ? "done" : ""}>
      <button className="plain check" disabled={future} role="checkbox" aria-checked={full ? true : n ? "mixed" : false} aria-label={`${task.name}${task.times > 1 ? `, ${n} of ${task.times}` : ""}`} onClick={() => set(full ? 0 : n + 1)}>
        <span className="tickbox">{full ? <Icon name="carrot" /> : task.times > 1 && n > 0 ? <b>{n}</b> : null}</span>
        <span className="what"><b>{task.name}</b><small>{[goal?.name, task.once ? "just this once" : ""].filter(Boolean).join(", ")}</small></span>
        {goal && <Icon name={icon(goal.icon)} />}
      </button>
      {task.times > 1 && <span className="pips" aria-hidden="true">{task.times <= 12 ? Array.from({ length: task.times }, (_, i) => <i key={i} className={i < n ? "on" : ""} />) : `${n} / ${task.times}`}</span>}
      {n > 0 && !full && task.times > 1 && <button className="link less" onClick={() => set(n - 1)} aria-label={`One less ${task.name}`}>−1</button>}
    </li>
  );
}
export function Checklist({ day, only }: { day: string; only?: number }) {
  const { daily, today } = useDaily(), list = listFor(daily, day), left = list.filter((t) => !done(daily, t, day)), shown = only ? left.slice(0, only) : list;
  return <><ul className="checklist">{shown.map((t) => <Item key={t.id} task={t} day={day} future={day > today} />)}</ul>{only !== undefined && left.length > only && <p className="quiet">And {left.length - only} more.</p>}</>;
}

export function RestButton({ day }: { day: string }) {
  const { daily } = useDaily(), cheer = useContext(Cheer), attempt = useTry(), on = daily.rest.includes(day), first = !daily.rest.length;
  return <button aria-pressed={on} onClick={async () => { blip(); await attempt(() => rest(day, !on)); if (!on && first) cheer([{ id: "nap", name: "Bunny nap", line: "Take a rest day on purpose.", icon: "moon", need: 1, have: 1, got: day }]); }}><Icon name="moon" />{on ? "Resting" : "Rest day"}</button>;
}

export const Meter = ({ value, of, label }: { value: number; of: number; label: string }) => <span className="bar" role="img" aria-label={`${label}: ${value} of ${of}`}><i style={{ width: `${of ? Math.min(100, (value / of) * 100) : 0}%` }} /></span>;
