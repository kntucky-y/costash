import { describe, expect, it } from "vitest";
import { COIN_SIZE, layCoin } from "@/lib/coin";

describe.each([28, 31, 365, 366])("a coin of %i", (total) => {
  const { radius, dots } = layCoin(total);

  it("has one dot per number", () => {
    expect(dots.map((dot) => dot.number)).toEqual(Array.from({ length: total }, (_, i) => i + 1));
  });

  it("keeps every dot apart and inside the edge", () => {
    for (const [index, a] of dots.entries()) {
      const reach = Math.hypot(a.x - COIN_SIZE / 2, a.y - COIN_SIZE / 2) + radius;
      expect(reach).toBeLessThan(COIN_SIZE / 2);
      for (const b of dots.slice(index + 1)) {
        // Room for the outline, and about 1px on a 327px coin.
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(radius * 2 + 0.9);
      }
    }
  });
});
