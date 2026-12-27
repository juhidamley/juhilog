import { useSyncExternalStore } from "react";

export const APPS = { otome: ["home", "shelf", "wheel", "add", "stats"], ani: ["home", "lists", "find", "wheel", "feed", "me"], daily: ["home", "plan", "garden", "badges"] } as const;
export type App = keyof typeof APPS;
export type Where = { app: App | "juhi" | "settings"; view: string; q: URLSearchParams };

const subs = new Set<() => void>(), tell = () => subs.forEach((f) => f());
const here = () => location.pathname + location.search;
addEventListener("popstate", tell);

export function go(to: string, replace = false, sheet = 0) {
  if (to === here()) return;
  history[replace ? "replaceState" : "pushState"]({ sheet: replace ? (history.state?.sheet ?? 0) : sheet }, "", to);
  if (!sheet && !replace) scrollTo(0, 0);
  tell();
}
/** href("otome/shelf", { on: "backlog" }) */
export const href = (place: string, params: Record<string, string> = {}) => { const q = new URLSearchParams(params).toString(); return `/${place.replace(/\/home$/, "")}${q ? `?${q}` : ""}`; };

export function useWhere(): Where {
  const u = new URL(useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), here), location.origin), [a = "", v = "home"] = u.pathname.split("/").filter(Boolean), q = u.searchParams;
  if (a === "settings") return { app: "settings", view: "home", q };
  if (a in APPS) { const app = a as App; return { app, view: (APPS[app] as readonly string[]).includes(v) ? v : "home", q }; }
  // Addresses from before there were apps.
  if ((APPS.otome as readonly string[]).includes(a)) return { app: "otome", view: a, q };
  return { app: "juhi", view: "home", q };
}

/** Sheets live in the address, so the back button closes them. Opening one from inside another remembers how deep you are. */
export function openSheet(what: "game" | "media", id: string | number) { const u = new URL(location.href); u.searchParams.set(what, String(id)); go(u.pathname + u.search, false, (history.state?.sheet ?? 0) + 1); }
export function closeSheet() {
  const deep = history.state?.sheet ?? 0; if (deep) return history.go(-deep);
  const u = new URL(location.href); u.searchParams.delete("game"); u.searchParams.delete("media"); go(u.pathname + u.search, true);
}
export const openGame = (id: string) => openSheet("game", id);
export const closeGame = closeSheet;
export const openMedia = (id: number) => openSheet("media", id);
