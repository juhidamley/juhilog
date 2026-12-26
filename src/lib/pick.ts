import type { Game, Status } from "./types";

/** A fair whole number from 0 up to (not including) n. */
export function fair(n: number) {
  const limit = Math.floor(2 ** 32 / n) * n, box = new Uint32Array(1);
  do crypto.getRandomValues(box); while (box[0] >= limit);
  return box[0] % n;
}
export function shuffle<T>(list: T[]) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = fair(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export type Filter = { from: Status[]; platform: string; longest: number; skip: string[] };
export const matches = (games: Game[], f: Filter) => games.filter((g) => f.from.includes(g.status) && (!f.platform || g.platform === f.platform || (!g.platform && g.meta.platforms.includes(f.platform))) && (!f.longest || (g.meta.minutes !== undefined && g.meta.minutes <= f.longest * 60)) && !f.skip.includes(g.id));

/** The turn that leaves slice `index` of `count` under the pointer at the top, landing somewhere inside the slice. */
export function landing(from: number, index: number, count: number, turns: number, wobble: number) {
  const slice = 360 / count, target = (((-(index + 0.5) * slice + wobble * slice * 0.8) % 360) + 360) % 360;
  return from - (from % 360) + 360 * turns + target;
}
export const under = (angle: number, count: number) => Math.floor((((-angle % 360) + 360) % 360) / (360 / count)) % count;
