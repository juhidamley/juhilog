import { useSyncExternalStore } from "react";

export const VIEWS = ["home", "shelf", "wheel", "add", "stats", "settings"] as const;
export type View = (typeof VIEWS)[number];
export type Where = { view: View; shelf: string; game: string | null };

const subs = new Set<() => void>();
const read = () => location.pathname + location.search;
addEventListener("popstate", () => subs.forEach((f) => f()));

export function go(to: string, replace = false) {
  if (to === read()) return;
  history[replace ? "replaceState" : "pushState"](history.state, "", to);
  if (!to.includes("game=") && !replace) scrollTo(0, 0);
  subs.forEach((f) => f());
}
export const href = (view: View, params: Record<string, string> = {}) => { const q = new URLSearchParams(params).toString(); return (view === "home" ? "/" : `/${view}`) + (q ? `?${q}` : ""); };

export function useWhere(): Where {
  const at = useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), read), u = new URL(at, location.origin), v = u.pathname.slice(1) as View;
  return { view: VIEWS.includes(v) ? v : "home", shelf: u.searchParams.get("on") ?? "all", game: u.searchParams.get("game") };
}

let opened = false;
export function openGame(id: string) { opened = true; const u = new URL(location.href); u.searchParams.set("game", id); go(u.pathname + u.search); }
export function closeGame() { if (opened) { opened = false; history.back(); } else { const u = new URL(location.href); u.searchParams.delete("game"); go(u.pathname + u.search, true); } }
