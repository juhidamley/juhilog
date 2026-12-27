import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";

/** Runs the same API as Vercel during `npm run dev`. With no DATABASE_URL it keeps a small Postgres in .local-db. */
const localApi = (): Plugin => ({
  name: "local-api", apply: "serve",
  async configureServer(server) {
    if (process.env.VITEST) return;
    Object.assign(process.env, loadEnv("development", process.cwd(), ""), process.env);
    const { useDatabase } = await server.ssrLoadModule("/server/db.ts");
    if (!process.env.DATABASE_URL && !process.env.JUHILOG_NO_DB) {
      const { PGlite } = await import("@electric-sql/pglite"), db = new PGlite(process.env.JUHILOG_TEST ? "memory://" : ".local-db");
      useDatabase(async (text: string, params: unknown[] = []) => (await db.query(text, params)).rows);
      process.env.JUHILOG_PASSCODE ||= "bunny";
    }
    server.middlewares.use("/api", async (req, res) => {
      const { app } = await server.ssrLoadModule("/server/app.ts"), chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const r: Response = await app(new Request(`http://${req.headers.host}${req.originalUrl}`, { method: req.method, headers: req.headers as Record<string, string>, body: chunks.length ? Buffer.concat(chunks) : undefined }));
      res.statusCode = r.status; r.headers.forEach((v, k) => res.setHeader(k, v)); res.end(Buffer.from(await r.arrayBuffer()));
    });
  },
});

/** Link previews need full addresses, and Vercel knows ours at build time. */
const site = () => (process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "")).replace(/\/$/, "");
const address = (): Plugin => ({ name: "site-address", transformIndexHtml: (html) => html.replaceAll("%SITE%", site()) });

export default defineConfig({
  plugins: [
    react(), localApi(), address(),
    VitePWA({
      registerType: "autoUpdate", injectRegister: null, includeAssets: ["favicon.ico", "favicon.svg", "apple-touch-icon.png"],
      manifest: {
        id: "/", name: "juhilog", short_name: "juhilog", description: "A private garden, guarded by three bunnies.", start_url: "/", scope: "/", display: "standalone", background_color: "#ffdbe8", theme_color: "#ffdbe8", categories: ["lifestyle", "entertainment"],
        icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }, { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }],
        shortcuts: [{ name: "Today", url: "/daily", icons: [{ src: "/icon-192.png", sizes: "192x192" }] }, { name: "Watching", url: "/ani", icons: [{ src: "/icon-192.png", sizes: "192x192" }] }, { name: "Spin the wheel", url: "/otome/wheel", icons: [{ src: "/icon-192.png", sizes: "192x192" }] }],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,woff2}", "icon-192.png"], navigateFallback: "/index.html", navigateFallbackDenylist: [/^\/api\//], cleanupOutdatedCaches: true,
        runtimeCaching: [{ urlPattern: /^https:\/\/(images\.igdb\.com|[a-z0-9]+\.vndb\.org|s4\.anilist\.co)\//, handler: "CacheFirst", options: { cacheName: "covers", expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 60 }, cacheableResponse: { statuses: [0, 200] } } }],
      },
    }),
  ],
});
