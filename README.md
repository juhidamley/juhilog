# juhilog

A very pink home for keeping track of things, run by three bunnies who moved here from juhiOS. There are three little apps inside, all behind one passcode.

![Three pixel art bunnies in a snowy garden](public/og.png)

**otomelog** is a game shelf: playing, backlog, on hold, wishlist, finished, dropped. It has half-heart ratings, a journal, search across [VNDB](https://vndb.org) and [IGDB](https://www.igdb.com), and a wheel that picks what to play.

**anilog** is an unofficial client for [AniList](https://anilist.co): your lists, +1 buttons, scores in your own scoring style, what's airing, search, the activity feed, notifications, and a wheel of its own that you can narrow down by genre, tag, length, year and score.

**dailylog** is a checklist for each day of the week. Ticks feed goals, streaks, a garden that grows a flower on every finished day, and badges. Rest days never break a streak.

It installs to a home screen, shows your last visit offline, and dailylog ticks made offline are sent later.

## Setup on Vercel

Import this repo into Vercel. It works right away in preview mode, where games stay on one device. Then:

1. **Database.** In the project, open Storage, create a Neon database and connect it. This adds `DATABASE_URL`. The app makes its own tables. If you made the database on Neon's own site instead, copy its connection string from Connect and add it as `DATABASE_URL` yourself. `vercel.json` runs the app in Portland (`pdx1`), so change that if your database is somewhere else.
2. **Passcode.** In Settings, Environment Variables, add `JUHILOG_PASSCODE`. Make it long; it's the only thing between the internet and everything in here. Changing it locks every device again.
3. **IGDB.** IGDB belongs to Twitch, so the free key comes from there.
   1. Turn on two-factor authentication for your Twitch account.
   2. Open the [Twitch developer console](https://dev.twitch.tv/console/apps) and register an application. Use `http://localhost` as the redirect URL and choose Confidential as the client type.
   3. Add its Client ID as `IGDB_CLIENT_ID` and a new secret as `IGDB_CLIENT_SECRET`.
4. **AniList.** Open anilog and follow the steps there. It needs a client ID (not the secret) from AniList's developer settings, with `https://your-address/ani` as the redirect URL.
5. **Redeploy**, so the new settings take effect.

VNDB needs no key. IGDB and VNDB data are both free for non-commercial use.

## Running it locally

```sh
npm install
npm run dev
```

With no `DATABASE_URL`, this keeps a small Postgres in `.local-db`, and the passcode is `bunny`. Copy `.env.example` to `.env` to use real keys.

```sh
npm run check   # types and tests
npm run build
npm run icons   # redraw the favicon, app icons and link preview (needs Playwright)
```

## How it fits together

| Where | What |
| --- | --- |
| `api/` | One thin file per Vercel Function |
| `server/` | Routes, database, passcode, game search |
| `src/juhi/` | The desk, the lock and settings |
| `src/otome/`, `src/ani/`, `src/daily/` | The three apps |
| `src/ani/queries.ts` | Everything juhilog ever asks AniList |
| `src/lib/days.ts` | Streaks, goals and badges, worked out from the ticks |
| `src/art/` | Every sprite, as text |
| `sql/schema.sql` | A readable copy of the tables |

Without the passcode, the server sends nothing at all about what's inside.

AniList requests go straight from your browser to AniList. The sign-in is stored encrypted with a key made from your passcode, only reaches unlocked devices, and is never saved on them.

To add sign-in later, change `viewer()` in `server/auth.ts` to return the signed-in person. Every row already has an `owner`.
