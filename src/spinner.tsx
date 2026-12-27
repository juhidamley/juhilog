import { useEffect, useMemo, useRef, useState } from "react";
import { Bunny } from "./art/Sprite";
import type { Who } from "./art/bunnies";
import { calm } from "./lib/look";
import { fair, landing, shuffle, under } from "./lib/pick";
import { note, yay } from "./lib/sound";

export type Slice = { id: string; title: string };
const SLICE = ["#ff9fc4", "#d5bdf7", "#ffdf80", "#a9dcb4", "#bfe6f8", "#ffc3a1", "#ffd3e4", "#e6d8fb"];

const FONT = (px: number) => `600 ${px}px Digits, "Pixelify Sans", sans-serif`;
/** Scrolls the winner into view. */
export const reveal = (el: HTMLElement | null) => el?.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" });
function drawWheel(c: HTMLCanvasElement, games: Slice[]) {
  const n = games.length, S = 1280, g = c.getContext("2d")!, R = S / 2, low = document.createElement("canvas"), k = n > 60 ? 4 : 8, s = S / k, r = s / 2;
  c.width = c.height = S; low.width = low.height = s;
  // On a very full wheel the lines between slices would cover the slices.
  const lines = (Math.PI * s) / n > 5;
  // The slices are drawn small and scaled up, so the edges come out as chunky pixels.
  const p = low.getContext("2d")!, img = p.createImageData(s, s), rgb = SLICE.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))), ink = [74, 28, 58];
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const dx = x + 0.5 - r, dy = y + 0.5 - r, d = Math.hypot(dx, dy); if (d > r - 0.5) continue;
    const a = ((Math.atan2(dx, -dy) / Math.PI) * 180 + 360) % 360, i = Math.floor(a / (360 / n)) % n, past = a % (360 / n), edge = n > 1 && lines && past < 90 && d * Math.sin((past * Math.PI) / 180) < 0.95;
    const which = i === n - 1 && n % SLICE.length === 1 && n > 1 ? 3 : i % SLICE.length, col = d > r - 17.6 / k || edge ? ink : d > r - 48 / k ? (Math.floor(a / 7.5) % 2 ? [255, 255, 255] : [255, 127, 176]) : rgb[which], o = (y * s + x) * 4;
    img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
  }
  p.putImageData(img, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(low, 0, 0, S, S);
  // Names shrink to fit their slice. Past the point where they'd be specks, the line above the wheel does the reading.
  const size = Math.min(60, ((2 * Math.PI * (R - 90)) / n) * 0.85); if (size < 9) return;
  g.fillStyle = "#4a1c3a"; g.textAlign = "right"; g.textBaseline = "middle";
  games.forEach((game, i) => { g.save(); g.translate(R, R); g.rotate((((i + 0.5) * 360) / n - 90) * (Math.PI / 180)); let t = game.title; const room = R - 236; g.font = FONT(size); if (g.measureText(t).width > room) g.font = FONT(Math.max(size * 0.65, (size * room) / g.measureText(t).width)); if (g.measureText(t).width > room) { while (t.length > 1 && g.measureText(t + "…").width > room) t = t.slice(0, -1); t = t.trimEnd() + "…"; } g.fillText(t, R - 68, 0); g.restore(); });
}

/** The wheel itself. Give it slices, and it tells you who won. */
export function Spinner({ slices, won, noun, who = "malloc", onStart, onWon }: { slices: Slice[]; won?: string; noun: string; who?: Who; onStart: () => void; onWon: (id: string) => void }) {
  const key = slices.map((s) => s.id).sort().join(), on = useMemo(() => shuffle(slices), [key]); // eslint-disable-line
  const [spinning, setSpinning] = useState(false), busy = useRef(false), canvas = useRef<HTMLCanvasElement>(null), hat = useRef<HTMLDivElement>(null), angle = useRef(0), raf = useRef(0), passing = useRef<HTMLParagraphElement>(null);
  useEffect(() => { let live = true; const paint = () => live && canvas.current && on.length && drawWheel(canvas.current, on); paint(); void Promise.all([document.fonts.load('600 30px "Pixelify Sans"'), document.fonts.load("600 30px Digits", "5")]).then(paint, () => {}); return () => { live = false; }; }, [on]);
  // If the games change mid-spin, the old spin no longer means anything.
  useEffect(() => () => { cancelAnimationFrame(raf.current); busy.current = false; setSpinning(false); }, [on]);

  function spin() {
    if (busy.current || !on.length) return;
    const i = fair(on.length), start = angle.current, end = landing(start, i, on.length, 5 + fair(3), Math.random() - 0.5), took = calm() ? 1 : 4600; let t0 = 0, ticked = 0, last = under(start, on.length);
    onStart(); busy.current = true; setSpinning(true);
    const step = (t: number) => {
      t0 ||= t; const k = Math.min(1, (t - t0) / took), a = start + (end - start) * (1 - (1 - k) ** 3.4), now = under(a, on.length); angle.current = a;
      if (canvas.current) canvas.current.style.transform = `rotate(${a}deg)`;
      if (now !== last && passing.current) passing.current.textContent = on[now].title;
      if (now !== last && t - ticked > 45) { ticked = t; note(74 + (now % 5) * 2, 0.09, 0.035); hat.current?.animate([{ transform: "translateY(0) rotate(0)" }, { transform: "translateY(-6px) rotate(-7deg)" }, { transform: "translateY(0) rotate(0)" }], 120); }
      last = now;
      if (k < 1) raf.current = requestAnimationFrame(step); else { busy.current = false; setSpinning(false); onWon(on[i].id); yay(); }
    };
    raf.current = requestAnimationFrame(step);
  }
  return (
    <div className="wheel">
      <p className="passing" ref={passing} aria-hidden="true">{won ?? (spinning ? "" : `${on.length} ${noun}${on.length === 1 ? "" : "s"} on the wheel`)}</p>
      <div className="pointer" ref={hat}><Bunny who={who} face={spinning ? "shut" : "happy"} /><i /></div>
      <canvas ref={canvas} role="img" aria-label={`A wheel with ${on.length} ${noun}s${on.length <= 60 ? `: ${on.map((g) => g.title).join(", ")}` : ""}`} onClick={spin} />
      <button className="go hub" onClick={spin} disabled={spinning}>{spinning ? "…" : "Spin"}</button>
    </div>
  );
}
