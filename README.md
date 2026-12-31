# Alkansya

Draw a number each day, save that amount, and fill your coin in a year. Astro, Tailwind and Supabase.

## Run it on your computer

Needs Node 22.23.4 or newer and Docker.

```bash
npm install
npx supabase start
npm run env:local
npm run dev
```

Google sign-in needs a real Supabase project, set up below.

## Put it online

1. **Supabase:** create a project in the Singapore region, close to the `sin1` region in `vercel.json`.
2. **Database:** run `npx supabase login`, `npx supabase link`, then `npx supabase db push`.
3. **Google Cloud:** set up the consent screen, publish it, and create an OAuth client of type "Web
   application". Its redirect URI is `https://<project-ref>.supabase.co/auth/v1/callback`.
4. **Supabase > Authentication:** turn on Google with that client's ID and secret, and turn Email off.
   Set the site URL to the live address, and add `<live address>/auth/callback` to the redirect URLs.
5. **Vercel:** import the repository and add the four variables from `.env.example`. The build needs
   them too.

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run test:db   # needs `npx supabase start`
npm run test:e2e  # needs `npx supabase start`
```
