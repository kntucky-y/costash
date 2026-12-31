interface Point {
  x: number;
  y: number;
}

/** A line that leaves level and bends once at 45 degrees. Straight when there's no room to bend. */
export function connect(from: Point, to: Point) {
  const bend = to.x - Math.abs(to.y - from.y);
  const middle = bend > from.x ? `H${bend}` : "";
  return `M${from.x} ${from.y}${middle}L${to.x} ${to.y}`;
}
