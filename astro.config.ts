import vercel from "@astrojs/vercel";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, envField, fontProviders } from "astro/config";

const server = { context: "server", access: "secret" } as const;

export default defineConfig({
  output: "server",
  adapter: vercel(),
  devToolbar: { enabled: false },
  env: {
    schema: {
      SITE_URL: envField.string({ ...server, url: true }),
      SUPABASE_URL: envField.string({ ...server, url: true }),
      SUPABASE_PUBLISHABLE_KEY: envField.string(server),
      SUPABASE_SECRET_KEY: envField.string(server),
    },
  },
  fonts: [
    {
      provider: fontProviders.fontsource(),
      name: "Bricolage Grotesque",
      cssVariable: "--font-bricolage",
      weights: ["200 800"],
      styles: ["normal"],
      subsets: ["latin", "latin-ext"],
      fallbacks: ["ui-sans-serif", "sans-serif"],
    },
  ],
  vite: {
    plugins: [tailwindcss()],
    // Keeps scripts in files, which the security policy in vercel.json relies on.
    build: { assetsInlineLimit: 0 },
  },
});
