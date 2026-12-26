import { useCallback, useState } from "react";

export const THEMES = [
  ["Pink", "#ff7fb0", "#b02a66", "#ffdbe8"], ["Cherry", "#f0667f", "#a8203f", "#ffd6dc"], ["Lilac", "#c58af0", "#6f38ab", "#ecdcff"], ["Peach", "#ff9a76", "#b1431f", "#ffe3d6"],
  ["Mint", "#5cc7a8", "#176b54", "#d3f3e8"], ["Sky", "#6fb1f5", "#23599f", "#d8eaff"], ["Butter", "#e8b430", "#7d5806", "#fff0c4"], ["Serious", "#a497a5", "#4c414d", "#e9e4ea"],
] as const;

export type Look = { color: number; night: boolean; snow: boolean; sound: boolean };
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const winter = () => [11, 0, 1].includes(new Date().getMonth()), dark = () => { const h = new Date().getHours(); return h < 7 || h >= 17; };
const read = (): Look => { try { return { color: 0, night: dark(), snow: winter(), sound: true, ...JSON.parse(localStorage.getItem("juhilog-look") ?? "{}") }; } catch { return { color: 0, night: dark(), snow: winter(), sound: true }; } };

export function wear(look: Look) {
  const [, accent, deep, soft] = THEMES[look.color] ?? THEMES[0], s = document.documentElement.style;
  s.setProperty("--accent", accent); s.setProperty("--deep", deep); s.setProperty("--soft", soft);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", soft);
}

export function useLook() {
  const [look, set] = useState(() => { const l = read(); wear(l); return l; });
  const change = useCallback((part: Partial<Look>) => set((old) => {
    const next = { ...old, ...part }; wear(next);
    // Night and snow follow the real world until you choose them yourself.
    try { localStorage.setItem("juhilog-look", JSON.stringify({ ...JSON.parse(localStorage.getItem("juhilog-look") ?? "{}"), ...part })); } catch { /* private window */ }
    return next;
  }), []);
  return [look, change] as const;
}
