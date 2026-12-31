# costash

Short for "couple's stash": a saving tracker for two. Draw a number each day, each save that amount,
and fill your coin in a year.

- Every number from 1 to 365 comes up once, or to 366 when the year has a February 29.
- Save each number once, together, or once each. A 365-day year adds up to 66,795 or 133,590 in your
  currency.
- Start the day you set it up, or on January 1.
- Missed days wait for you. Catch up whenever you like.
- Both phones share one coin and history, opened with one passphrase.

costash only keeps track. It never holds or moves money.

There's no public costash to sign up for. Each couple runs their own copy, so your savings stay in your
own database. Built with Astro, Tailwind and Postgres.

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

The passphrase is what protects your savings. A private address only makes the site harder to find,
and `vercel.json` asks search engines not to list it.

Never use the passphrase from `.env.example`, because everyone can read it. Changing the passphrase
or the database password locks every device until you enter the passphrase again.

A full year takes about 71 KB of storage.

## Update your copy

When you sync your fork, look for new files in [`database/updates`](database/updates). Run each new
one once in Neon's SQL editor, in order, **before** you sync. A database made from the latest
`schema.sql` already has them.

## Run it on your computer

Needs Node 22.23.4 or newer and Docker.

```bash
npm install
cp .env.example .env.local
npm run db:start
npm run dev
```

The local passphrase is `only-for-local-testing`.

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run test:db   # needs `npm run db:start`
npm run test:e2e  # also needs `npx playwright install chromium` once
```

Tests make their own `test_` databases and never touch your local data.

## Contributing

This is a personal project, so replies and fixes aren't guaranteed. You're welcome to change your own
copy however you like.

## License

[MIT](LICENSE)
