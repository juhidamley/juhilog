import { useEffect, useRef } from "react";
import { FUR } from "./bunnies";
import { art, COLORS, type Rows } from "./sprites";
import { calm, type Look } from "../lib/look";

type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const mix = (a: RGB, b: RGB, t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as RGB;
const css = (c: RGB) => `rgb(${c.join()})`;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** The juhiOS wallpaper, painted in the browser instead of the kernel. */
function paint(canvas: HTMLCanvasElement, look: Look, theme: Record<"P" | "D" | "S", string>) {
  const W = canvas.width, H = canvas.height, g = canvas.getContext("2d")!, night = look.night, snow = look.snow;
  let seed = 2028;
  const rand = (n: number) => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 16) % Math.max(1, Math.floor(n));
  const top = hex(night ? "#2a1a4c" : "#c4cbff"), mid = hex(night ? "#7a3f86" : "#ffd3e6"), low = hex(night ? "#f08cae" : "#fff1df"), gy = Math.floor(H * 0.54);
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    const t = Math.floor((Math.min(y, gy) * 14 * 16) / gy);
    for (let x = 0; x < W; x++) {
      const q = Math.min(14, (t + BAYER[(y & 3) * 4 + (x & 3)]) >> 4), c = q < 8 ? mix(top, mid, q / 8) : mix(mid, low, (q - 8) / 6), i = (y * W + x) * 4;
      img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const box = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
  const disc = (cx: number, cy: number, r: number, c: string) => { for (let y = -r; y <= r; y++) { const x = Math.floor(Math.sqrt(r * r + r / 2 - y * y)); box(cx - x, cy + y, 2 * x + 1, 1, c); } };
  const sprite = (rows: Rows, x: number, y: number, k: number, tint?: string, flip = false) => rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) { const l = row[flip ? row.length - 1 - i : i]; if (l === ".") continue;
      const c = l === "P" ? (tint ?? theme.P) : l === "D" ? (tint ? css(mix(hex(tint), [58, 16, 48], 0.35)) : theme.D) : l === "S" ? (tint ? css(mix(hex(tint), [255, 255, 255], 0.55)) : theme.S) : COLORS[l]; box(x + i * k, y + j * k, k, k, c); }
  });

  if (night) for (let i = 0; i < (W * gy) / 2200; i++) { const x = rand(W), y = rand(gy * 0.75), big = rand(8), c = big ? "#ffe9f4" : "#ffdf80"; box(x, y, 1, 1, c); if (big < 2) { box(x - 1, y, 3, 1, c); box(x, y - 1, 1, 3, c); } }
  const r = Math.floor(Math.min(W, H) / 9), ox = Math.floor(W * 0.74), oy = Math.floor(gy * 0.36);
  g.globalAlpha = night ? 0.12 : 0.22;
  for (let k = 3; k; k--) for (let y = -r - k * 7; y <= r + k * 7; y++) for (let x = -r - k * 7; x <= r + k * 7; x++) if (x * x + y * y < (r + k * 7) ** 2 && (x + y) & 1) box(ox + x, oy + y, 1, 1, "#fff0d8");
  g.globalAlpha = 1;
  disc(ox, oy, r, night ? "#fff3dc" : "#fffdf4");
  if (night) { disc(ox - Math.floor(r / 3), oy - Math.floor(r / 4), Math.floor(r / 5), "#f6dfcf"); disc(ox + Math.floor(r / 3), oy + Math.floor(r / 5), Math.floor(r / 7), "#f6dfcf"); }

  const hill = (x: number, a: number, f: number, p: number, base: number) => Math.floor(base + a * Math.sin(x * f + p) + a * 0.45 * Math.sin(x * f * 2.3 + p * 1.7));
  const white = hex(night ? "#f3e6fb" : "#ffffff"), h1 = hex(night ? "#8a5aa6" : "#dcc8f4"), h2 = mix(hex(theme.P), hex(night ? "#7a3a78" : "#ffffff"), 0.45), h3 = hex(night ? "#5e8f86" : "#aedfb4"), h4 = hex(night ? "#2f4f63" : "#7cc48e");
  const y1 = (x: number) => hill(x, 14, 0.021, 1, gy), y2 = (x: number) => hill(x, 11, 0.026, 3.4, gy + H * 0.06), y3 = (x: number) => hill(x, 7, 0.016, 0.5, gy + H * 0.14);
  for (let x = 0; x < W; x++) { box(x, y1(x), 1, H, css(h1)); if (snow) box(x, y1(x), 1, 4 + rand(3), css(mix(h1, white, 0.66))); box(x, y2(x), 1, H, css(h2)); if (snow) box(x, y2(x), 1, 5 + rand(4), css(mix(h2, white, 0.78))); }
  sprite(art.house, W * 0.13, y2(Math.floor(W * 0.13) + 16) - 26, 2);
  for (let x = 0; x < W; x++) { const y = y3(x); for (let j = y; j < H; j += 6) box(x, j, 1, 6, css(mix(h3, h4, (j - y) / (H - y + 1)))); if (snow) box(x, y, 1, 6 + rand(5), css(white)); }
  const sx = Math.floor(W * 0.72);
  if (snow) sprite(art.snowman, sx, y3(sx + 16) - 24, 2); else sprite(art.bunny, sx, y3(sx + 16) - 24, 2, FUR.clover);
  const tints = [undefined, "#c9b0f2", "#ffb893", "#ffffff", "#ff9fc4", "#ffdf80"], y0 = gy + H * 0.2;
  for (let row = 0; row < 8; row++) { const y = y0 + (row * (H - y0)) / 8, k = row < 4 ? 1 : 2, step = k * 15;
    for (let x = -rand(step); x < W; x += step + rand(step)) { const t = tints[rand(6)]; sprite(rand(3) ? art.daisy : art.tulip, x, y + rand(8) - 6 * k, k, t && night ? "#" + mix(hex(t), [90, 58, 128], 0.2).map((v) => v.toString(16).padStart(2, "0")).join("") : t, Boolean(rand(2))); } }
}

export function Garden({ look }: { look: Look }) {
  const back = useRef<HTMLCanvasElement>(null), front = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const size = () => { const k = innerWidth < 700 ? 2 : 3; return [Math.ceil(innerWidth / k), Math.ceil(Math.max(innerHeight, 480) / k)]; };
    let [w, h] = size(), timer = 0;
    const draw = () => {
      const s = getComputedStyle(document.documentElement), v = (n: string) => s.getPropertyValue(n).trim();
      for (const c of [back.current!, front.current!]) { c.width = w; c.height = h; }
      paint(back.current!, look, { P: v("--accent"), D: v("--deep"), S: v("--soft") });
    };
    draw();
    // Phones resize the page whenever the address bar moves. Only repaint for real changes.
    const onResize = () => { clearTimeout(timer); timer = window.setTimeout(() => { const [a, b] = size(); if (a !== w || Math.abs(b - h) > h * 0.2) { [w, h] = [a, b]; draw(); } }, 200); };
    addEventListener("resize", onResize);
    return () => { removeEventListener("resize", onResize); clearTimeout(timer); };
  }, [look.color, look.night, look.snow]);

  useEffect(() => {
    const c = front.current!, g = c.getContext("2d")!;
    if (!look.snow || calm()) { g.clearRect(0, 0, c.width, c.height); return; }
    const flakes = Array.from({ length: innerWidth < 700 ? 34 : 60 }, () => ({ x: Math.random(), y: Math.random(), s: 1 + Math.floor(Math.random() * 2), v: 0.02 + Math.random() * 0.03 }));
    let id = 0, last = 0;
    const step = (t: number) => {
      id = requestAnimationFrame(step);
      if (t - last < 50) return;
      const dt = Math.min(0.1, (t - last) / 1000); last = t;
      g.clearRect(0, 0, c.width, c.height); g.fillStyle = "#fff";
      flakes.forEach((f, i) => { f.y += f.v * dt * 2; if (f.y > 1) { f.y = -0.02; f.x = Math.random(); } g.fillRect(Math.round(f.x * c.width + Math.sin(f.y * 14 + i) * 5), Math.round(f.y * c.height), f.s, f.s); });
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [look.snow, look.color, look.night]);

  return <div className="garden" aria-hidden="true"><canvas ref={back} /><canvas ref={front} /></div>;
}
