import tailwindcss from "@tailwindcss/vite";
import { defineConfig, fontProviders } from "astro/config";

export default defineConfig({
  devToolbar: { enabled: false },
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
    // Keeps scripts in files, so the site can use a strict security policy.
    build: { assetsInlineLimit: 0 },
  },
});
