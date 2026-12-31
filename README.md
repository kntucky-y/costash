# Cosav

Short for "couples saving", a saving tracker for two. Draw a number each day, each save that amount, and fill your coin in a year.
Both phones open the same coin and history with one shared passphrase. Astro, Tailwind and
Postgres on Neon.

## Run it on your computer

Needs Node 22.23.4 or newer and Docker.

```bash
npm install
cp .env.example .env.local
npm run db:start
npm run dev
```

The local passphrase is `only-for-local-testing`.

## Put it online

1. **Neon:** create a project, in Singapore if it's offered, since `vercel.json` runs the site there
   (`sin1`).
2. **Tables:** open the SQL editor in Neon, paste all of `database/schema.sql` and run it once.
3. **Address:** in Neon, choose Connect, keep connection pooling on, and copy the connection string.
   It holds a password, so only paste it into Vercel.
4. **Vercel:** import the repository, then add `DATABASE_URL` (the connection string) and
   `PASSPHRASE`. Pick a passphrase of at least 16 characters that you don't use anywhere else. The
   build needs both.

A full year takes about 71 KB, so the free plan has far more room than this needs.

Changing the passphrase locks every device until the new one is entered.

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run test:db   # needs `npm run db:start`
npm run test:e2e  # needs `npm run db:start`
```

Tests make their own `test_` databases and never touch your local data.
