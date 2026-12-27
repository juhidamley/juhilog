export const STATUSES = ["playing", "backlog", "hold", "wishlist", "finished", "dropped"] as const;
export type Status = (typeof STATUSES)[number];
export const SOURCES = ["igdb", "vndb", "manual"] as const;
export type Source = (typeof SOURCES)[number];

export type Meta = { platforms: string[]; genres: string[]; developer?: string; summary?: string; url?: string; minutes?: number };

/** What a search result looks like, whichever database it came from. */
export type Found = { source: Source; sourceId: string; title: string; cover: string | null; coverFlag: boolean; released: string | null; meta: Meta };

export type Game = Found & {
  id: string; status: Status;
  /** Half hearts, 1 to 10. */
  rating: number | null;
  platform: string | null; hours: number | null; progress: number;
  leftOff: string; notes: string; favorite: boolean;
  startedAt: string | null; finishedAt: string | null; createdAt: string; updatedAt: string;
};

export type Entry = { id: string; gameId: string; kind: "status" | "note"; body: string; at: string };
export type State = { mode: "cloud" | "device"; canEdit: boolean; hasPasscode: boolean; sources: { igdb: boolean; vndb: boolean }; games: Game[]; entries: Entry[]; prefs?: Prefs; daily?: Daily };

/** The AniList token only ever reaches an unlocked device. */
export type Prefs = { dayEnds: number; anilistClient: string; anilistToken: string | null };

export type Goal = { id: string; name: string; icon: string; /** Ticks to aim for each week. 0 means no target. */ weekly: number; sort: number; at: string };
/** Which weekdays a task falls on, starting from a date. Bit 0 is Sunday. Old rules stay, so the past never changes. */
export type Rule = { from: string; days: number };
export type Task = { id: string; goalId: string | null; name: string; times: number; rules: Rule[]; once: string | null; sort: number; at: string };
export type Daily = { goals: Goal[]; tasks: Task[]; checks: Record<string, Record<string, number>>; rest: string[] };
