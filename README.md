# juhilog

A very pink video game log, run by three bunnies who moved here from juhiOS.

![Three pixel art bunnies in a snowy garden](public/og.png)

- Six shelves: playing, backlog, on hold, wishlist, finished, dropped
- Ratings in half hearts, progress, hours, dates, notes, a journal, and "where I left off"
- A wheel that picks what to play, with filters for shelf, platform and length
- Search across [IGDB](https://www.igdb.com) (games) and [VNDB](https://vndb.org) (visual novels), plus adding by hand
- Installs to a home screen, and shows your last visit when you're offline
- Anyone can look. A passcode unlocks editing, once per device

## Setup on Vercel

Import this repo into Vercel. It works right away in preview mode, where games stay on one device. Then:

1. **Database.** In the project, open Storage, create a Neon database and connect it. This adds `DATABASE_URL`. The app makes its own tables. If you made the database on Neon's own site instead, copy its connection string from Connect and add it as `DATABASE_URL` yourself. `vercel.json` runs the app in Portland (`pdx1`), so change that if your database is somewhere else.
2. **Passcode.** In Settings, Environment Variables, add `JUHILOG_PASSCODE`. Make it long; it's the only thing between the internet and your ratings. Changing it locks every device again.
3. **IGDB.** IGDB belongs to Twitch, so the free key comes from there.
   1. Turn on two-factor authentication for your Twitch account.
   2. Open the [Twitch developer console](https://dev.twitch.tv/console/apps) and register an application. Use `http://localhost` as the redirect URL and choose Confidential as the client type.
   3. Add its Client ID as `IGDB_CLIENT_ID` and a new secret as `IGDB_CLIENT_SECRET`.
4. **Redeploy**, so the new settings take effect.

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
| `src/views/` | The screens |
| `src/art/` | Every sprite, as text |
| `sql/schema.sql` | A readable copy of the tables |

Visitors never receive notes, journal entries or "where I left off". The server leaves them out.

To add sign-in later, change `viewer()` in `server/auth.ts` to return the signed-in person. Every row already has an `owner`.
