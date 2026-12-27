import { expect, it } from "vitest";
import type { Item } from "../src/ani/api";
import { base, counts, cycle, narrow, readTags, START } from "../src/ani/pick";

const item = (id: number, status: string, genres: string[], m = {}) => ({ id, mediaId: id, status, lists: id === 1 ? ["Comfort"] : [], media: { id, type: "ANIME", format: "TV", status: "FINISHED", episodes: 12, chapters: null, seasonYear: 2015, averageScore: 75, genres, title: { userPreferred: `t${id}` }, ...m } }) as unknown as Item;
const items = [item(1, "PLANNING", ["Romance"]), item(2, "PLANNING", ["Romance", "Fantasy"], { episodes: 24, seasonYear: 2003 }), item(3, "PAUSED", ["Horror"], { averageScore: null }), item(4, "COMPLETED", ["Romance"]), item(5, "PLANNING", ["Romance"], { status: "NOT_YET_RELEASED", episodes: null }), item(6, "PLANNING", ["Romance"], { type: "MANGA", format: "MANGA", episodes: null, chapters: 40, seasonYear: null, startDate: { year: 1998 } })];
const tag = (name: string, rank = 90, more = {}) => ({ name, rank, isMediaSpoiler: false, isAdult: false, ...more });
const tags = readTags({ anime: { lists: [{ entries: [{ media: { id: 1, tags: [tag("School"), tag("Tragedy", 90, { isMediaSpoiler: true }), tag("Barely", 20), tag("Lewd", 90, { isAdult: true })] } }, { media: { id: 2, tags: [tag("Royal Affairs"), tag("School")] } }] }] }, manga: null }, false);
const ids = (f = {}, skip: number[] = []) => narrow(items, { ...START, ...f }, tags, skip).map((i) => i.id).join("");

it("keeps spoilers, weak tags and adult tags out", () => { expect(tags.get(1)).toEqual(["School"]); });
it("narrows by list, kind, length, year, score and release", () => {
  expect(ids()).toBe("123"); expect(ids({ from: ["COMPLETED"] })).toBe("4"); expect(ids({ kind: "MANGA" })).toBe("6"); expect(ids({ kind: "BOTH", longest: 13 })).toBe("1236"); expect(ids({ longest: 13 })).toBe("13"); expect(ids({ longest: 26, air: "all" })).toBe("123");
  expect(ids({ decade: 2000 })).toBe("2"); expect(ids({ kind: "MANGA", decade: 1990 })).toBe("6"); expect(ids({ score: 70 })).toBe("12"); expect(ids({ air: "all" })).toBe("1235"); expect(ids({ custom: "Comfort" })).toBe("1"); expect(ids({}, [1, 3])).toBe("2");
});
it("mixes genres and tags, wanted and unwanted", () => {
  expect(ids({ yes: ["School"] })).toBe("12"); expect(ids({ yes: ["School", "Fantasy"] })).toBe("2"); expect(ids({ yes: ["Horror", "Fantasy"], every: false })).toBe("23"); expect(ids({ no: ["Royal Affairs"] })).toBe("13"); expect(ids({ yes: ["Romance"], no: ["Royal Affairs"] })).toBe("1");
  expect(counts(base(items, START), tags)[0]).toEqual(["Romance", 2]);
});
it("cycles a tag through yes, no and forgotten", () => { const a = cycle(START, "X"), b = cycle(a, "X"); expect([a.yes, b.no, b.yes, cycle(b, "X")]).toEqual([["X"], ["X"], [], START]); });
