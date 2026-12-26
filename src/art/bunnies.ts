import type { Status } from "../lib/types";
import { art, type Rows } from "./sprites";

// Malloc never frees anything. Clover looks after things. Pixel is dramatic.
export type Who = "malloc" | "clover" | "pixel";
export type Layer = { rows: Rows; x: number; y: number };
export const FUR: Record<Who, string> = { malloc: "#ff8fb8", clover: "#c9a4f5", pixel: "#ffb48c" };

const swap = (rows: Rows, changes: { readonly [row: number]: string | undefined }): Rows => rows.map((r, i) => changes[i] ?? r);

const FACE = {
  open: {}, shut: { 8: ".PPPPPPPPPPPP...", 9: ".PKKKPPPPKKKP..." },
  happy: { 8: ".PPKPPPPPPKPP...", 9: ".PKPKPPPPKPKP..." },
  out: { 8: ".PKPKPPPPKPKP...", 9: ".PPKPPPPPPKPP...", 10: ".PKPKPKKPKPKP..." },
} as const satisfies Record<string, Record<number, string>>;
export type Face = keyof typeof FACE;

const FLOPPY = { 0: "...PP...........", 1: "..PSSP..........", 2: "..PSSP..PPPP....", 3: "..PSSP.PPSSSPP..", 4: "..PSPP.PP..DDP.." };

export function bunny(who: Who, face: Face = "open"): Layer[] {
  const rows = swap(art.bunny, { ...(who === "pixel" ? FLOPPY : {}), ...FACE[face] }), at = { x: 3, y: 4 };
  const wear: Record<Who, Layer> = {
    malloc: { rows: ["RRRRRRRRRR", ".RRRRRRRR.", ".......RR.", ".......RS."], x: at.x + 2, y: at.y + 12 },
    clover: { rows: [".W.W.", "WWYWW", ".WWW.", "W.W.W"], x: at.x - 1, y: at.y + 3 },
    pixel: { rows: ["llllllllll", "....YY....", "....YY...."], x: at.x + 2, y: at.y + 12 },
  };
  return [{ rows, ...at }, wear[who]];
}

const CROWN = ["Y..YY..Y", "YY.YY.YY", "YYYYYYYY", "YRYYYYRY"], ZZZ = ["lll.....", "..l.....", ".l...ll.", "lll...l.", ".....ll."];
const PAD = [".DDDDDDDDDD.", "DDWDDDDDDYDD", "DWWWDDDDBDGD", "DDWDDDDDDRDD", "DDDD....DDDD"], STAR = ["..Y..", ".YYY.", "YYYYY", ".YYY.", ".Y.Y."];
const BOX = ["..O..W...B....", ".OO.WWW..BB.N.", "NNNNNNNNNNNNNN", "NOOOOOOOOOOOON", "NOOORROORROOON", "NOOORRRRRROOON", "NOOOORRRROOOON", "NOOOOORROOOOON", "NNNNNNNNNNNNNN"];
const BROKEN = ["RR.RR..", "RRR.RRR", "RR.RRRR", ".RR.RR.", "..R.R..", "...R..."];

export const SHELF: Record<Status, { name: string; short: string; who: Who; face: Face; extra: Layer[]; lie?: boolean; line: string; empty: string }> = {
  playing: { name: "Currently playing", short: "Playing", who: "pixel", face: "open", extra: [{ rows: PAD, x: 3, y: 15 }], line: "On the go right now", empty: "Nothing on the go. Pixel is holding a controller and looking at you." },
  backlog: { name: "Backlog", short: "Backlog", who: "malloc", face: "happy", extra: [{ rows: BOX, x: 2, y: 13 }], line: "Just in case", empty: "The box is empty. Malloc is worried." },
  hold: { name: "On hold", short: "On hold", who: "clover", face: "shut", extra: [{ rows: ZZZ, x: 13, y: 1 }], line: "Having a nap", empty: "Nobody is napping." },
  wishlist: { name: "Wishlist", short: "Wishlist", who: "clover", face: "happy", extra: [{ rows: STAR, x: 14, y: 2 }], line: "One day", empty: "Nothing wished for yet. Clover saved you a star." },
  finished: { name: "Finished", short: "Finished", who: "malloc", face: "happy", extra: [{ rows: CROWN, x: 5, y: 5 }], line: "Freed at last", empty: "Nothing finished yet. The crown is ready when you are." },
  dropped: { name: "Dropped", short: "Dropped", who: "pixel", face: "out", extra: [{ rows: BROKEN, x: 13, y: 1 }], lie: true, line: "It's not you, it's the controls", empty: "Nothing dropped. Pixel has nobody to faint for." },
};
