import { expect, it } from "vitest";
import { bunny, SHELF } from "../src/art/bunnies";
import { art, COLORS } from "../src/art/sprites";

it("has no wobbly rows or unknown colors in any sprite", () => {
  for (const [name, rows] of Object.entries(art)) { expect(rows.length, name).toBe(16); for (const r of rows) { expect(r.length, `${name}: ${r}`).toBe(16); for (const k of r) expect(k === "." || k in COLORS, `${name}: ${k}`).toBe(true); } }
  for (const who of ["malloc", "clover", "pixel"] as const) for (const face of ["open", "shut", "happy", "out"] as const) for (const l of bunny(who, face)) for (const r of l.rows) expect(new Set(l.rows.map((x) => x.length)).size, `${who} ${face} ${r}`).toBe(1);
  for (const s of Object.values(SHELF)) for (const l of s.extra) expect(new Set(l.rows.map((x) => x.length)).size).toBe(1);
});
