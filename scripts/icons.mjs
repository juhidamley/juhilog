// Draws the favicon, app icons and link preview from the same sprites the app uses.
// Needs Playwright: npx playwright install chromium, then npm run icons.
import { writeFileSync } from "node:fs";
import { createServer } from "vite";
const { chromium } = await import("playwright").catch(() => import(process.env.PLAYWRIGHT ?? "playwright"));

const server = await createServer({ configFile: false, server: { middlewareMode: true }, appType: "custom" });
const { bunny, FUR, SHELF } = await server.ssrLoadModule("/src/art/bunnies.ts"), { art, COLORS } = await server.ssrLoadModule("/src/art/sprites.ts");
const theme = { P: "#ff7fb0", D: "#b02a66", S: "#ffdbe8" }, furs = { malloc: { P: "#ff8fb8", D: "#d5648f", S: "#ffd0e0" }, clover: { P: "#c9a4f5", D: "#a67acb", S: "#e8d8fb" }, pixel: { P: "#ffb48c", D: "#d8877a", S: "#ffdfce" } };
const px = (rows, x, y, fur) => rows.flatMap((r, j) => [...r].map((k, i) => k === "." ? "" : `<rect x="${x + i}" y="${y + j}" width="1.03" height="1.03" fill="${(fur ?? theme)[k] ?? COLORS[k]}"/>`)).join("");
const who = (name, face, x = 0, y = 0) => { const [b, w] = bunny(name, face); return px(b.rows, b.x + x, b.y + y, furs[name]) + px(w.rows, w.x + x, w.y + y); };
const crown = SHELF.finished.extra[0], svg = (box, inside, bg = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" shape-rendering="crispEdges">${bg}${inside}</svg>`;
void FUR; void crown;

const face = svg("2 3 16 16", who("malloc", "open"));
writeFileSync("public/favicon.svg", face);
const b = await chromium.launch(), p = await b.newPage();
const shot = async (html, w, h, path, clear = false) => { await p.setViewportSize({ width: w, height: h }); await p.setContent(`<style>*{margin:0}body{width:${w}px;height:${h}px;overflow:hidden}svg{display:block}</style>${html}`); await p.waitForTimeout(150); const o = await p.screenshot({ omitBackground: clear }); if (path) writeFileSync(path, o); return o; };
const tile = (size, pad) => `<div style="width:${size}px;height:${size}px;background:#ffdbe8;position:relative"><div style="position:absolute;inset:auto 0 0;height:22%;background:#8fcf9f"></div><div style="position:absolute;inset:${pad ? "21%" : "11%"}">${svg("2 3 16 19", who("malloc", "happy") )}</div></div>`;
await shot(tile(192, false), 192, 192, "public/icon-192.png"); await shot(tile(512, false), 512, 512, "public/icon-512.png"); await shot(tile(512, true), 512, 512, "public/icon-maskable-512.png"); await shot(tile(180, true).replace("21%", "13%"), 180, 180, "public/apple-touch-icon.png");

// favicon.ico: a small folder of PNGs
const sizes = [16, 32, 48], pngs = []; for (const s of sizes) pngs.push(await shot(face.replace("<svg", `<svg width="${s}" height="${s}"`), s, s, null, true));
const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4); let at = head.length;
pngs.forEach((d, i) => { const o = 6 + i * 16; head[o] = head[o + 1] = sizes[i]; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(d.length, o + 8); head.writeUInt32LE(at, o + 12); at += d.length; });
writeFileSync("public/favicon.ico", Buffer.concat([head, ...pngs]));

const font = (await import("node:fs")).readFileSync("node_modules/@fontsource/pixelify-sans/files/pixelify-sans-latin-600-normal.woff2").toString("base64");
const flowers = Array.from({ length: 13 }, (_, i) => `<g transform="translate(${i * 9 - 5} ${50 + (i % 3)}) scale(.55)">${px(i % 3 ? art.daisy : art.tulip, 0, 0, i % 2 ? { P: "#c9b0f2", D: "#8f74c8", S: "#fff" } : undefined)}</g>`).join("");
const flakes = Array.from({ length: 40 }, (_, i) => `<rect x="${(i * 37.7) % 120}" y="${(i * 23.3) % 46}" width="${i % 3 ? 0.6 : 0.9}" height="${i % 3 ? 0.6 : 0.9}" fill="#fff"/>`).join("");
const scene = svg("0 0 120 63", `${flakes}<rect y="45" width="120" height="18" fill="#8fcf9f"/><rect y="45" width="120" height="2" fill="#fff"/>${who("clover", "happy", 20, 29)}${who("malloc", "happy", 49, 29)}${who("pixel", "open", 78, 29)}${flowers}`, `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#c4cbff"/><stop offset=".45" stop-color="#ffd3e6"/><stop offset=".8" stop-color="#fff1df"/></linearGradient></defs><rect width="120" height="63" fill="url(#s)"/>`);
await shot(`<style>@font-face{font-family:P;src:url(data:font/woff2;base64,${font})}</style><div style="position:relative">${scene.replace("<svg", '<svg width="1200" height="630"')}<div style="position:absolute;inset:44px 0 auto;text-align:center;font:600 190px/1 P;color:#b02a66;text-shadow:0 8px 0 #fff,8px 0 0 #fff,-8px 0 0 #fff,0 -8px 0 #fff">juhilog</div></div>`, 1200, 630, "public/og.png");
await b.close(); await server.close();
