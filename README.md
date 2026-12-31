# Alkansya

A saving tracker for two. Draw a number each day, each save that amount, and fill your coin in a year.
Both phones open the same coin and history with one shared passphrase. Astro, Tailwind and Supabase.

## Run it on your computer

Needs Node 22.23.4 or newer and Docker.

```bash
npm install
npx supabase start
npm run env:local
npm run dev
```

The local passphrase is `only-for-local-testing`.

## Put it online

1. **Supabase:** create a project in the Singapore region, close to the `sin1` region in `vercel.json`.
2. **Database:** run `npx supabase login`, `npx supabase link`, then `npx supabase db push`.
3. **Vercel:** import the repository and add the three variables from `.env.example`. The build needs
   them too. Pick a passphrase of at least 16 characters that you don't use anywhere else.

Changing the passphrase locks every device until the new one is entered.

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run test:db   # needs `npx supabase start`
npm run test:e2e  # needs `npx supabase start`
```

The last two empty the local database, so run them one at a time.
