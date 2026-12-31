import type { Year } from "@/lib/year";

/** Made-up progress for the design preview: day 48, two draws behind, two numbers not saved. */
export const sampleYear: Year = {
  currency: "PHP",
  totalDays: 365,
  today: 48,
  draws: Array.from({ length: 46 }, (_, index) => ({
    day: index + 1,
    // Looks random but never repeats: triangular steps modulo a prime.
    number: (((index + 9) * (index + 10) * 53) / 2) % 359 || 359,
    saved: index !== 20 && index !== 38,
  })),
};
