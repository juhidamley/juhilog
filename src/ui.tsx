import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Bunny, Mascot } from "./art/Sprite";
import { FUR, SHELF, type Face, type Who } from "./art/bunnies";
import { blip } from "./lib/sound";
import { STATUSES, type Found, type Game, type Status } from "./lib/types";

/** A juhiOS window. */
export const Window = ({ title, children, className = "", side }: { title: string; children: ReactNode; className?: string; side?: ReactNode }) => (
  <section className={`window ${className}`}><header><h2>{title}</h2>{side}</header><div className="inside">{children}</div></section>
);

/** A window that opens on top of everything. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null), close = useRef(onClose); close.current = onClose;
  useEffect(() => { const d = box.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={box} className="window sheet" aria-label={title} onCancel={(e) => { if (e.target === box.current) { e.preventDefault(); close.current(); } }} onPointerDown={(e) => { if (e.target === box.current) close.current(); }}>
      <header><button className="heart" onClick={() => close.current()} aria-label="Close">♥</button><h2 aria-hidden="true">{title}</h2></header>
      <div className="inside" tabIndex={-1} autoFocus>{children}</div>
    </dialog>
  );
}

export const Says = ({ who, face, children }: { who: Who; face?: Face; children: ReactNode }) => (
  <div className="says"><Bunny who={who} face={face} className="bob" /><p>{children}</p></div>
);

export function Cover({ game, className = "", show }: { show?: boolean; game: Pick<Found, "title" | "cover" | "coverFlag"> & Partial<Pick<Game, "status">>; className?: string }) {
  const [bad, setBad] = useState(false);
  useEffect(() => setBad(false), [game.cover]);
  const hidden = game.coverFlag && game.cover && !show;
  if (game.cover && !bad && !hidden) return <img className={`cover ${className}`} src={game.cover} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBad(true)} />;
  const pick = [...game.title].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7), who = (["malloc", "clover", "pixel"] as const)[pick % 3];
  return <span className={`cover blank ${className}`} style={{ background: `color-mix(in srgb, ${FUR[who]} 38%, #fff)` }}><Bunny who={who} face={hidden ? "shut" : "open"} /></span>;
}

const HEART = "M3 0h4v1h1v1h2V1h1V0h4v1h1v1h1v4h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1H9v-1H8v-1H7v-1H6V9H5V8H4V7H3V6H2V5H1V2h1V1h1z";
export function Hearts({ value, onChange, size = 24 }: { value: number | null; onChange?: (v: number | null) => void; size?: number }) {
  const box = useRef<HTMLSpanElement>(null), [hover, setHover] = useState<number | null>(null), v = hover ?? value ?? 0;
  const at = (x: number) => { const r = box.current!.getBoundingClientRect(); return Math.max(1, Math.min(10, Math.ceil(((x - r.left) / r.width) * 10))); };
  const words = value ? `${value / 2} out of 5 hearts` : "Not rated yet";
  const row = [0, 1, 2, 3, 4].map((i) => {
    const full = Math.max(0, Math.min(1, (v - i * 2) / 2));
    return <svg key={i} viewBox="0 -1 18 16" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true"><path d={HEART} fill="var(--empty)" /><path d={HEART} fill="var(--heart)" style={{ clipPath: `inset(-1px ${100 - full * 100}% -1px 0)` }} /></svg>;
  });
  if (!onChange) return value ? <span className="hearts" role="img" aria-label={words}>{row}</span> : null;
  return (
    <span ref={box} className="hearts live" role="slider" tabIndex={0} aria-label="Rating" aria-valuemin={0} aria-valuemax={5} aria-valuenow={(value ?? 0) / 2} aria-valuetext={words}
      onPointerMove={(e) => e.pointerType === "mouse" && setHover(at(e.clientX))} onPointerLeave={() => setHover(null)}
      onClick={(e) => { const n = at(e.clientX); setHover(null); blip(); onChange(n === value ? null : n); }}
      onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); const n = Math.max(0, Math.min(10, (value ?? 0) + d)); onChange(n || null); } }}>{row}</span>
  );
}

export const Bar = ({ value, label }: { value: number; label: string }) => <span className="bar" role="img" aria-label={`${label}: ${value}%`}><i style={{ width: `${value}%` }} /></span>;

export const Pick = <T extends string | number>({ value, options, onPick, label, className = "" }: { value: T; options: readonly (readonly [T, ReactNode])[]; onPick: (v: T) => void; label: string; className?: string }) => (
  <div className={`tabs ${className}`} role="group" aria-label={label}>{options.map(([v, name]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => { blip(); onPick(v); }}>{name}</button>)}</div>
);

export const Shelves = ({ value, onPick, busy }: { value?: Status; onPick: (s: Status) => void; busy?: boolean }) => (
  <div className="shelves" role="group" aria-label="Shelf">{STATUSES.map((s) => <button key={s} type="button" disabled={busy} aria-pressed={value === s} onClick={() => { blip(); onPick(s); }}><Mascot status={s} /><span>{SHELF[s].short}</span></button>)}</div>
);

type Toast = { text: string; undo?: () => void; bad?: boolean; id: number };
const Toasts = createContext<(text: string, more?: { undo?: () => void; bad?: boolean }) => void>(() => {});
export const useToast = () => useContext(Toasts);
/** Runs something that talks to the server, and says so kindly if it fails. */
export function useTry() {
  const toast = useToast();
  return useCallback(async <T,>(job: () => Promise<T>) => { try { return await job(); } catch (e) { toast(e instanceof Error ? e.message : "Something went wrong.", { bad: true }); return undefined; } }, [toast]);
}
export function ToastHome({ children }: { children: ReactNode }) {
  const [t, set] = useState<Toast | null>(null), timer = useRef(0);
  const show = useCallback((text: string, more = {}) => { clearTimeout(timer.current); set({ text, ...more, id: Date.now() }); timer.current = window.setTimeout(() => set(null), "undo" in more ? 8000 : 4200); }, []);
  // A dialog sits above everything else on the page, so while one is open the message goes inside it.
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = host.current as (HTMLDivElement & { showPopover?: () => void; hidePopover?: () => void }) | null; if (!t || !el?.showPopover) return; try { el.hidePopover?.(); } catch { /* wasn't open */ } try { el.showPopover(); } catch { /* old browser */ } }, [t]);
  return <Toasts.Provider value={show}>{children}{<div ref={host} popover="manual" className="toast-home" role="status">{t && <div key={t.id} className={`toast${t.bad ? " bad" : ""}`}><Bunny who={t.bad ? "pixel" : "clover"} face={t.bad ? "out" : "happy"} /><span>{t.text}</span>{t.undo && <button onClick={() => { t.undo!(); set(null); }}>Undo</button>}</div>}</div>}</Toasts.Provider>;
}

export const year = (g: Pick<Found, "released">) => g.released?.slice(0, 4) ?? "";
export const hours = (minutes?: number) => (minutes ? (minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 60)} h`) : "");
export const when = (iso: string) => { const d = new Date(iso.length === 10 ? `${iso}T12:00` : iso), days = Math.round((new Date().setHours(12, 0, 0, 0) - new Date(d).setHours(12, 0, 0, 0)) / 864e5); return days === 0 ? "today" : days === 1 ? "yesterday" : d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(d.getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}) }); };
