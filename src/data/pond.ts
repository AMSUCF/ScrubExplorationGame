/** A rain-fed cypress depression at the east end of the home trail.
 * Use the same footprint for terrain, trail routing, and the fire simulation. */
export const POND = { x: 39.5, z: 34.5, rx: 4.75, rz: 4.22, water: -0.18, deck: 0.223, crossing: 35.5 };
export const pondRadius = (x: number, z: number) => Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz);
export const onDeck = (x: number, z: number) => Math.abs(z - POND.crossing) < 0.77 && Math.abs(x - POND.x) <= 5.65;
export const pondTile = (tx: number, ty: number) =>
  Math.abs(tx - 39) <= 5 &&
  Math.abs(ty - 34) <= 4 &&
  (onDeck(tx + 0.5, ty + 0.5) || pondRadius(tx + 0.5, ty + 0.5) < 1.055);
export function pondSurface(tx: number, ty: number) {
  if (!pondTile(tx, ty)) return;
  return ty === Math.floor(POND.crossing) ? 'boardwalk' : 'pond';
}
export const flooded = (tx: number, ty: number) => pondSurface(tx, ty) === 'pond';

// Since the crossing is a single row, keep its approaches free of new obstacles.
export const trailTile = (tx: number, ty: number) =>
  pondTile(tx, ty) || (ty === 35 && tx >= 33 && tx <= 45) || (tx === 33 && ty === 34);

/** Compress blocked tiles into short strips for arcade physics and the fallback view. */
export function pondRows() {
  const rows: { x: number; y: number; width: number }[] = [];
  for (let y = 30; y <= 38; y++) {
    let width = 0;
    while (flooded(39 + width, y)) width++;
    if (width) rows.push({ x: 40 - width, y, width: width * 2 - 1 });
  }
  return rows;
}
