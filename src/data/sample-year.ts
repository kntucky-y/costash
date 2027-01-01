import type { Year } from "@/lib/year";

/** Made-up progress for the example coin on the landing page. */
export const sampleYear: Year = {
  id: "sample",
  currency: "PHP",
  timeZone: "Asia/Manila",
  startDate: "2027-01-01",
  totalDays: 365,
  shares: 2,
  ranges: [{ firstDay: 1, size: 365 }],
  today: 121,
  draws: Array.from({ length: 121 }, (_, index) => ({
    day: index + 1,
    // Looks random but never repeats: triangular steps modulo a prime.
    number: (((index + 9) * (index + 10) * 53) / 2) % 359 || 359,
    savedAt: index % 40 === 20 ? null : "2027-05-01T00:00:00Z",
  })),
};
