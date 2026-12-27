import { memo, type CSSProperties } from "react";
import { bunny, FUR, SHELF, type Face, type Layer, type Pose, type Who } from "./bunnies";
import { art, COLORS, type ArtName } from "./sprites";
import type { Status } from "../lib/types";

/** Joins neighboring pixels of one color into a single rectangle, so a sprite stays small. */
function rects(layers: Layer[], fur?: string) {
  const out: { x: number; y: number; w: number; c: string }[] = [];
  for (const { rows, x, y } of layers)
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; ) {
        const k = row[i];
        let n = 1;
        while (row[i + n] === k) n++;
        if (k !== "." && k !== " ") out.push({ x: x + i, y: y + j, w: n, c: color(k, fur) });
        i += n;
      }
    });
  return out;
}

const color = (k: string, fur?: string) =>
  fur && k === "P" ? fur : fur && k === "D" ? `color-mix(in srgb, ${fur} 72%, #6a1c50)` : fur && k === "S" ? `color-mix(in srgb, ${fur} 45%, #fff)` : COLORS[k];

type Look = { className?: string; style?: CSSProperties; label?: string };
const a11y = (label?: string) => (label ? { role: "img", "aria-label": label } : { "aria-hidden": true as const });

const Pixels = ({ w, h, layers, fur, label, className = "", style }: Look & { w: number; h: number; layers: Layer[]; fur?: string }) => (
  <svg viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" className={`px ${className}`} style={style} {...a11y(label)}>
    {rects(layers, fur).map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.w} height={1} style={{ fill: r.c }} />)}
  </svg>
);

export const Icon = memo(({ name, ...rest }: Look & { name: ArtName }) => <Pixels w={16} h={16} layers={[{ rows: art[name], x: 0, y: 0 }]} {...rest} />);

export const Bunny = memo(({ who, face, ...rest }: Look & { who: Who; face?: Face }) => {
  const [body, wear] = bunny(who, face);
  // Fur tints the bunny, never what it's wearing.
  return <Stack fur={FUR[who]} body={[body]} extra={[wear]} {...rest} />;
});

export const Posed = memo(({ pose: s, ...rest }: Look & { pose: Pose }) => {
  const [body, wear] = bunny(s.who, s.face);
  return <Stack fur={FUR[s.who]} body={[body]} extra={[wear, ...(s.lie ? [] : s.extra)]} loose={s.lie ? s.extra : []} lie={s.lie} {...rest} />;
});
export const Mascot = ({ status, ...rest }: Look & { status: Status }) => <Posed pose={SHELF[status]} {...rest} />;

const Stack = ({ fur, body, extra, loose = [], lie, label, className = "", style }: Look & { fur: string; body: Layer[]; extra: Layer[]; loose?: Layer[]; lie?: boolean }) => {
  const draw = (l: Layer[], f?: string) => rects(l, f).map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.w} height={1} style={{ fill: r.c }} />);
  return (
    <svg viewBox="0 0 22 22" shapeRendering="crispEdges" className={`px ${className}`} style={style} {...a11y(label)}>
      <g transform={lie ? "translate(1 23) rotate(-90)" : undefined}>{draw(body, fur)}{draw(extra)}</g>
      {draw(loose)}
    </svg>
  );
};
