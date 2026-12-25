import * as T from 'three';
import { contact } from './shapes';

/**
 * Use the very same triangles as the sand. A flat disk clips through sloping
 * ground, and even sampling the height function misses the mesh between vertices.
 * The parent is an unrotated group in field coordinates.
 */
export function groundShade(
  sand: T.PlaneGeometry, parent: T.Object3D, map: T.Texture,
  width: number, depth: number, opacity: number, dx = 0, dz = 0,
) {
  const { widthSegments, heightSegments } = sand.parameters;
  const sx = sand.parameters.width / widthSegments;
  const sz = sand.parameters.height / heightSegments;
  const cols = Math.ceil(width / sx) + 1, rows = Math.ceil(depth / sz) + 1;
  const shade = contact(parent, map, width, depth, opacity, cols, rows);
  shade.rotation.x = 0;
  shade.position.y = 0.002;
  const ground = sand.attributes.position;
  const { position, uv } = shade.geometry.attributes;
  const last = new T.Vector3(Infinity, Infinity, Infinity);

  function place(center = parent.position) {
    if (last.equals(center)) return;
    last.copy(center);
    const x = center.x + dx - width / 2, z = center.z + dz - depth / 2;
    const col = T.MathUtils.clamp(Math.floor((x - ground.getX(0)) / sx), 0, widthSegments - cols);
    const row = T.MathUtils.clamp(Math.floor((z - ground.getZ(0)) / sz), 0, heightSegments - rows);
    for (let j = 0, i = 0; j <= rows; j++) {
      for (let k = 0; k <= cols; k++, i++) {
        const index = (row + j) * (widthSegments + 1) + col + k;
        const u = ground.getX(index), v = ground.getZ(index);
        position.setXYZ(i, u - parent.position.x, ground.getY(index) - parent.position.y, v - parent.position.z);
        uv.setXY(i, (u - x) / width, 1 - (v - z) / depth);
      }
    }
    position.needsUpdate = uv.needsUpdate = true;
    shade.geometry.computeBoundingSphere();
  }
  // Lightweight devices use a second soft footprint for the moving cast
  // shadow. Shift it away from the sun, shortening it under high noon light.
  const projected = new T.Vector3();
  function cast(direction: T.Vector3, strength: number, height: number) {
    shade.material.opacity = opacity * T.MathUtils.smoothstep(strength, 0.25, 3);
    const length = -height * 0.42 / Math.max(0.01, direction.y);
    projected.copy(parent.position);
    projected.x += direction.x * length;
    projected.z += direction.z * length;
    if (last.distanceToSquared(projected) > 0.0001) place(projected);
  }
  place();
  return Object.assign(place, { cast });
}
