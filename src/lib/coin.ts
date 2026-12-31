/** The coin is drawn in a square of this size, with its center in the middle. */
export const COIN_SIZE = 200;

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const round = (value: number) => Math.round(value * 100) / 100;

/** Places numbers 1 to `total` in a sunflower spiral, from the center out to the rim. */
export function layCoin(total: number) {
  const spacing = COIN_SIZE / 2 / (Math.sqrt(total) + 1);
  const dots = Array.from({ length: total }, (_, index) => {
    const distance = spacing * Math.sqrt(index + 0.5);
    const angle = index * GOLDEN_ANGLE;
    return {
      number: index + 1,
      x: round(COIN_SIZE / 2 + distance * Math.cos(angle)),
      y: round(COIN_SIZE / 2 + distance * Math.sin(angle)),
    };
  });
  return { radius: round(spacing * 0.68), dots };
}
