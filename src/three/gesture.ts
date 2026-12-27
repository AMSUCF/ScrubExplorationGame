type Point = { x: number; y: number };

/** A pinch and a two-finger drag can happen at the same time. Compare the
 * midpoints, so fingers moving equally apart don't also turn the camera. */
export function pair(a: Point, b: Point) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, span: Math.max(12, Math.hypot(b.x - a.x, b.y - a.y)) };
}
