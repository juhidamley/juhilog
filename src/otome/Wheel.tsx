import { useEffect, useMemo, useRef, useState } from "react";
import { Bunny, Mascot } from "../art/Sprite";
import { SHELF } from "../art/bunnies";
import { calm } from "../lib/look";
import { fair, landing, matches, shuffle, under } from "../lib/pick";
import { go, href, openGame } from "../lib/route";
import { note, yay } from "../lib/sound";
import { change, moved, useStore } from "../lib/store";
import type { Game, Status } from "../lib/types";
import { Cover, hours, Says, useToast, useTry, Window } from "../ui";

const FROM: Status[] = ["backlog", "hold", "playing", "wishlist"];
const SLICE = ["#ff9fc4", "#d5bdf7", "#ffdf80", "#a9dcb4", "#bfe6f8", "#ffc3a1", "#ffd3e4", "#e6d8fb"];

const FONT = (px: number) => `600 ${px}px Digits, "Pixelify Sans", sans-serif`;
const reveal = (el: HTMLElement | null) => el?.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" });
function drawWheel(c: HTMLCanvasElement, games: Game[]) {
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

export function Wheel() {
  const { games, canEdit } = useStore(), attempt = useTry(), toast = useToast();
  const [from, setFrom] = useState<Status[]>(["backlog", "hold"]), [platform, setPlatform] = useState(""), [longest, setLongest] = useState(0), [skip, setSkip] = useState<string[]>([]), [spinning, setSpinning] = useState(false), [won, setWon] = useState<Game | null>(null);
  const pool = useMemo(() => matches(games, { from, platform, longest, skip }), [games, from, platform, longest, skip]);
  const key = pool.map((g) => g.id).sort().join();
  const on = useMemo(() => shuffle(pool), [key]); // eslint-disable-line
  const canvas = useRef<HTMLCanvasElement>(null), hat = useRef<HTMLDivElement>(null), angle = useRef(0), raf = useRef(0), passing = useRef<HTMLParagraphElement>(null);
  useEffect(() => { let live = true; const paint = () => live && canvas.current && on.length && drawWheel(canvas.current, on); paint(); void Promise.all([document.fonts.load('600 30px "Pixelify Sans"'), document.fonts.load("600 30px Digits", "5")]).then(paint, () => {}); return () => { live = false; }; }, [on]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const platforms = useMemo(() => [...new Set(games.filter((g) => from.includes(g.status)).flatMap((g) => (g.platform ? [g.platform] : g.meta.platforms)))].sort(), [games, from]);

  function spin() {
    if (spinning || !on.length) return;
    const i = fair(on.length), start = angle.current, end = landing(start, i, on.length, 5 + fair(3), Math.random() - 0.5), took = calm() ? 1 : 4600; let t0 = 0, ticked = 0, last = under(start, on.length);
    setWon(null); setSpinning(true);
    const step = (t: number) => {
      t0 ||= t; const k = Math.min(1, (t - t0) / took), a = start + (end - start) * (1 - (1 - k) ** 3.4), now = under(a, on.length); angle.current = a;
      if (canvas.current) canvas.current.style.transform = `rotate(${a}deg)`;
      if (now !== last && passing.current) passing.current.textContent = on[now].title;
      if (now !== last && t - ticked > 45) { ticked = t; note(74 + (now % 5) * 2, 0.09, 0.035); hat.current?.animate([{ transform: "translateY(0) rotate(0)" }, { transform: "translateY(-6px) rotate(-7deg)" }, { transform: "translateY(0) rotate(0)" }], 120); }
      last = now;
      if (k < 1) raf.current = requestAnimationFrame(step); else { setSpinning(false); setWon(on[i]); yay(); }
    };
    raf.current = requestAnimationFrame(step);
  }
  const again = (without: Game) => { setWon(null); setSkip([...skip, without.id]); };
  const play = async (g: Game) => { if (g.status === "playing") return openGame(g.id); if (await attempt(async () => { await change(g.id, moved(g, "playing")); return true; })) { toast(`${g.title} it is. Have fun!`); go(href("otome/home")); } };
  return (
    <div className="columns">
      <div className="main"><Window title="Spin the wheel">
        {on.length ? <div className="wheel">
          <p className="passing" ref={passing} aria-hidden="true">{won?.title ?? (spinning ? "" : `${on.length} game${on.length === 1 ? "" : "s"} on the wheel`)}</p>
          <div className="pointer" ref={hat}><Bunny who="malloc" face={spinning ? "shut" : "happy"} /><i /></div>
          <canvas ref={canvas} role="img" aria-label={`A wheel with ${on.length} games: ${on.map((g) => g.title).join(", ")}`} onClick={spin} />
          <button className="go hub" onClick={spin} disabled={spinning}>{spinning ? "…" : "Spin"}</button></div>
          : <div className="empty"><Mascot status="backlog" className="bob" /><p>{skip.length ? "You've said no to all of them. Pixel is impressed." : "Nothing matches. Try another shelf, or loosen the filters."}</p>{skip.length > 0 && <button className="go" onClick={() => setSkip([])}>Give them another chance</button>}</div>}
        <div aria-live="assertive">{won && <div className="won" key={won.id} ref={reveal}><Cover game={won} /><div><p>The wheel says</p><h3>{won.title}</h3><p className="quiet">{[SHELF[won.status].name, won.platform, hours(won.meta.minutes) && `about ${hours(won.meta.minutes)}`].filter(Boolean).join(", ")}</p>{won.leftOff && <p className="left-off">{won.leftOff}</p>}
          <div className="row">{canEdit && <button className="go" onClick={() => play(won)}>{won.status === "playing" ? "Keep going" : "Play this"}</button>}<button onClick={() => again(won)}>Not today</button><button onClick={() => openGame(won.id)}>Look</button></div></div></div>}</div>
      </Window></div>
      <div className="aside"><Window title="What goes on it">
        <fieldset disabled={spinning}><legend>Shelves</legend><div className="checks">{FROM.map((s) => <button key={s} aria-pressed={from.includes(s)} onClick={() => { setWon(null); setFrom(from.includes(s) ? from.filter((x) => x !== s) : [...from, s]); }}><Mascot status={s} />{SHELF[s].short} <small>{games.filter((g) => g.status === s).length}</small></button>)}</div>
          <label>How long have you got?<select value={longest} onChange={(e) => { setWon(null); setLongest(Number(e.target.value)); }}><option value={0}>Any length</option><option value={5}>Under 5 hours</option><option value={12}>Under 12 hours</option><option value={30}>Under 30 hours</option></select></label>
          {platforms.length > 1 && <label>Platform<select value={platform} onChange={(e) => { setWon(null); setPlatform(e.target.value); }}><option value="">Any platform</option>{platforms.map((p) => <option key={p}>{p}</option>)}</select></label>}</fieldset>
        <Says who={pool.length > 30 ? "malloc" : "pixel"}>{pool.length > 30 ? "I packed all of these myself." : "Whatever it lands on, act surprised."}</Says>
      </Window></div>
    </div>
  );
}
