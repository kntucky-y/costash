<div align="center">

<img src=".github/readme/banner.webp" width="100%" alt="costash: draw a number each day, save it together, and fill your coin" />

<br />

<img alt="Astro 7" src="https://img.shields.io/badge/Astro-7-ff5d01?style=flat-square&labelColor=17303a&logo=astro&logoColor=white" />
<img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&labelColor=17303a&logo=typescript&logoColor=white" />
<img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-38bdf8?style=flat-square&labelColor=17303a&logo=tailwindcss&logoColor=white" />
<img alt="Neon Postgres" src="https://img.shields.io/badge/Neon-Postgres-a8d9ba?style=flat-square&labelColor=17303a&logo=postgresql&logoColor=white" />
<img alt="MIT license" src="https://img.shields.io/badge/license-MIT-b7d9ee?style=flat-square&labelColor=17303a" />

</div>

<br />

**costash**, short for "couple's stash", is a free, open-source saving tracker for two. Draw a number
each day, put that amount away, and watch your coin fill up. Draw from one month's numbers at a time, or
from the whole year's. Both phones share the same coin and history, opened with one passphrase.

It only keeps track, and **never holds or moves money**. There's no public costash to sign up for: each
couple [runs their own copy](#run-your-own-copy), so your savings stay in your own database.

## Screenshots

<img src=".github/readme/screens.webp" width="100%" alt="Opening the coin with a passphrase, setting up the year, the number drawn today, and the savings calendar" />

<p align="center">
  <img src=".github/readme/today.webp" width="50%" alt="The Today page in the light theme, with a line from the drawn number to its dot in the coin" /><!--
  --><img src=".github/readme/pick.webp" width="50%" alt="The Today page in the dark theme after a full month, offering the next month's numbers or the rest of the year's" />
</p>

<img src=".github/readme/history.webp" width="100%" alt="The History page in the light theme, with a December calendar where saved days are green and one unsaved day is not" />

<p align="center"><sub>All the savings shown are made up.</sub></p>

## Features

| Saving                                                                           | Looking back                                                        | All around                                                   |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------ |
| Draw from a month's numbers, such as 1 to 31, or from the whole year's, 1 to 365 | A coin with one dot for each number, which fills in as you save     | One coin and history on both phones, with no accounts        |
| Save each number once together, or once each                                     | A calendar of each month, where saved days turn green               | Light and dark themes that follow your device, with a toggle |
| Start the day you set it up, or on January 1                                     | Tap a drawn day to mark it saved, or find the oldest one that isn't | Eight currencies, always at face value                       |
| Missed days wait, so you can catch up any time                                   | Your total for the year, next to what your coins so far add up to   | Still versions of every animation for reduced motion         |

**Which numbers you draw.** Each number in a range comes up once. After a month, you pick again: the next
month's numbers, or one for every day left in the year. Draw 1 to 31 in January, for example, and the rest
of a 365-day year is 1 to 334. Drawing 1 to 365 from the start adds up to 66,795 in your currency, or
133,590 if you each save every number. Smaller ranges add up to less.

**How the draw works.** The database picks a random number from the ones you haven't drawn, then stores
it before you see it. Refreshing, or tapping on both phones at once, gives the same number. The next draw
opens at midnight in your time zone.

**How your savings stay private.**

- Every page except the first one is locked until a device enters the passphrase.
- Devices keep a scrambled key in a secure cookie, never the passphrase itself.
- Each visitor gets 20 passphrase tries an hour, counted without storing their address.
- `vercel.json` asks search engines not to list the site.

> [!NOTE]
> Anyone with the passphrase can see and change your savings, so share it only with each other.

## Tech stack

| Layer   | Tools                                                       |
| ------- | ----------------------------------------------------------- |
| App     | Astro 7 (server-rendered, Astro Actions), strict TypeScript |
| UI      | Tailwind CSS 4, SVG, Bricolage Grotesque                    |
| Data    | Postgres on Neon, with the draw rules in database functions |
| Access  | One shared passphrase                                       |
| Tests   | Vitest, Playwright, axe                                     |
| Hosting | Vercel                                                      |

## Run your own copy

You need free accounts on GitHub, [Neon](https://neon.com) for the database and
[Vercel](https://vercel.com) for the site. Both have limits on their free plans, so check the current
terms. Vercel's is for personal, non-commercial use.

1. **Copy the code:** fork this repository on GitHub.
2. **Create the database:** make a project in Neon, in the region closest to you.
3. **Add the tables:** open Neon's SQL editor, paste all of
   [`database/schema.sql`](database/schema.sql) and run it once.
4. **Copy the address:** in Neon, choose Connect, keep connection pooling on, and copy the connection
   string. It holds a password, so only paste it into Vercel.
5. **Match the region:** `vercel.json` runs the site in Singapore (`sin1`). If your database is
   somewhere else, change it to the
   [Vercel region](https://vercel.com/docs/regions) closest to it.
6. **Put it online:** import your fork in Vercel and add these two settings before the first deploy.
   The build needs both.

   | Name           | Value                                          |
   | -------------- | ---------------------------------------------- |
   | `DATABASE_URL` | The connection string from Neon                |
   | `PASSPHRASE`   | At least 16 characters, not used anywhere else |

7. **Pick a private address:** Vercel names your site after the project, which makes it easy to guess.
   In Vercel, open Settings > Domains, add another address ending in `.vercel.app` that only you two
   would know, check that it loads, then remove the first one.
8. **Keep it out of GitHub:** Vercel can add your site's link to your fork's page. Open the gear next
   to About and put your fork's own link in the website field. Don't leave it empty, because Vercel
   fills it in again when it deploys. Forks of a public repository are public, so never commit your
   address, passphrase or connection string.
9. **Start saving:** open the site on both phones, enter the passphrase and add it to your home
   screens. One of you then starts the year. Check the choices first, because they can't be changed
   later.

> [!WARNING]
> The passphrase is what protects your savings. A private address only makes the site harder to find.
> Never use the passphrase from `.env.example`, because everyone can read it.

Changing the passphrase or the database password locks every device until you enter the passphrase
again. A full year takes about 71 KB of storage.

<details>
<summary><b>Updating your copy</b></summary>

<br />

When you sync your fork, look for new files in [`database/updates`](database/updates). Run each new
one once in Neon's SQL editor, in order, **before** you sync. A database made from the latest
`schema.sql` already has them.

A local database needs the new ones too. Run each once, with its own file name:

```bash
docker compose exec -T database psql -U postgres -d costash < database/updates/003-monthly-draws.sql
```

</details>

## Getting started

To run it on your computer, you need **Node.js 22.23.4** or newer and **Docker**.

```bash
npm install
cp .env.example .env.local
npm run db:start     # local database on :5433
npm run dev          # http://localhost:4321
```

The local passphrase is `only-for-local-testing`.

To stop, press Ctrl + C where the site is running, then stop the database. Your local data is kept.

```bash
docker compose stop
```

<details>
<summary><b>Scripts</b></summary>

<br />

| Command             | What it does                                                                      |
| ------------------- | --------------------------------------------------------------------------------- |
| `npm run dev`       | Development server                                                                |
| `npm run build`     | Production build                                                                  |
| `npm run lint`      | Biome                                                                             |
| `npm run typecheck` | `astro check`                                                                     |
| `npm test`          | The coin's layout, the year's rules and the lock                                  |
| `npm run test:db`   | Drawing, saving and passphrase limits. Needs the local database                   |
| `npm run test:e2e`  | A saving year in real browsers. Also needs `npx playwright install chromium` once |

Tests make their own `test_` databases and never touch your local data.

</details>

## Project structure

```text
src/pages/          passphrase, setup, Today, History and Menu
src/actions/        everything a form or button can ask the server to do
src/components/     the coin, the draw panel and the header
src/lib/            the year's rules, coin layout, dates, money and the lock
src/middleware.ts   keeps every page locked by default
database/           tables and functions, plus updates for older copies
tests/              unit, database and browser tests
```

## Contributing

This is a personal project, so replies and fixes aren't guaranteed. You're welcome to change your own
copy however you like.

## License

costash is open source under the [MIT License](LICENSE). You can use, change and share it for free, even in
your own projects, as long as you keep the copyright and license notice. It comes without any warranty.

<br />

<p align="center"><sub>Built by <a href="https://github.com/kntucky-y">@kntucky-y</a></sub></p>
