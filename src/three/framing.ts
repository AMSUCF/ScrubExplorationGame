import { MathUtils, type Box3, type Mesh, type Vector3 } from 'three';
import type { tree } from './branches';

/** Keep the robot large in a narrow window. The high view still takes in the
 * whole clearing, so a player can find the pod or plan a longer drive. */
export function fieldCamera(aspect: number, zoom: number) {
  const portrait = MathUtils.clamp(.96 - aspect, 0, .65);
  const normal = 9.55 + portrait * 5;
  const wide = MathUtils.smoothstep(zoom, 1, 1.42);
  const close = 1 - MathUtils.smoothstep(zoom, .58, .96);
  const distance = zoom * (normal + (2.15 + portrait * 2.9) * wide + .95 * close);
  const pitch = MathUtils.clamp(.545 + (zoom - 1) * .895, .19, 1.16);
  return { distance, pitch, close };
}

/** Show the grass to the left of the pod and the robot on its right.
 * The narrower the screen, the closer to straight ahead we need to look.
 * The slide is a fraction of the screen width, independent of device DPR. */
export function clearingView(aspect: number) {
  return {
    yaw: MathUtils.clamp(.25 - aspect, -.51, 0),
    slide: MathUtils.clamp((1.12 - aspect) * .67, 0, .235),
  };
}

/** A small turn separates overlapping silhouettes. Lock the choice of side
 * on arrival so a moving animal cannot swing the camera back and forth. */
export function sideAngle(dx: number, dz: number, yaw: number) {
  if (dx * dx + dz * dz < .12) return 0;
  const angle = Math.atan2(dx, dz) - yaw;
  // The nearest side-on orbit is always within a quarter turn.
  const turn = .5 * Math.atan2(-Math.sin(2 * angle), -Math.cos(2 * angle));
  return MathUtils.clamp(turn, -1.23, 1.23);
}

/** Look towards the host from the vine's side. The closest side-on
 * angle alone may put the entire tree between us and the vine. */
export function vineTurn(bot: Vector3, vine: Vector3, host: Vector3, yaw: number) {
  const stem = Math.atan2(vine.x - host.x, vine.z - host.z);
  const player = Math.atan2(vine.x - bot.x, vine.z - bot.z);
  let best = -Infinity, turn = 0;
  for (let i = -12; i <= 12; i++) {
    const step = i * .12;
    const eye = yaw + step;
    const separation = Math.abs(Math.sin(player - eye));
    const front = Math.cos(stem - eye);
    const score = 1.3 * separation + front + .27 * Math.abs(Math.sin(stem - eye)) - .16 * Math.abs(step);
    if (score > best) { best = score; turn = step; }
  }
  return turn;
}

/** A cutaway for the few boughs blocking the bot or a climbing vine.
 * Drop whole branches, including all their leaves, flowers and fruit.
 * Keep the trunk and the far crown solid. Only repack on selection, so
 * swaying leaves cannot make the cutaway flicker as the camera settles. */
export function openCanopy(mesh: Mesh, bot: Vector3, yaw: number, vine?: Vector3) {
  const geo = mesh.geometry;
  const branches: ReturnType<typeof tree> | undefined = geo.userData.branches;
  if (!branches?.length || !geo.index || !mesh.parent) return;
  const origin = mesh.parent.position;
  const sn = Math.sin(yaw), cs = Math.cos(yaw);
  const side = (p: Vector3) => (p.x - origin.x) * cs - (p.z - origin.z) * sn;
  const depth = (p: Vector3) => (p.x - origin.x) * sn + (p.z - origin.z) * cs;
  const local = yaw - mesh.rotation.y;
  const keep = branches.map(({ crown: [x,y,z] }) => {
    const across = mesh.scale.x * (x * Math.cos(local) - z * Math.sin(local));
    const front = mesh.scale.x * (x * Math.sin(local) + z * Math.cos(local));
    const height = mesh.scale.y * y;
    if (vine) {
      const f = Math.max(0, 1 - height / 3.25);
      if (front > f * depth(vine) - .59 && Math.abs(across - f * side(vine)) < 1.45) return false;
    }
    const near = front - depth(bot);
    return near < -.64 || Math.abs(across - side(bot)) > 1.28 || height > 2.17 + near * .45;
  });
  if (keep.every(Boolean)) return;

  // Both detail levels share one index buffer. No new geometry, materials
  // or additional draw calls, even on the low-memory renderer.
  const index = geo.index;
  const original = index.array.slice();
  const split = geo.userData.silhouette ?? original.length;
  let count = branches[0].coarse;
  for (const type of ['coarse', 'fine'] as const) {
    const offset = type === 'fine' ? split : 0;
    const end = type === 'fine' ? original.length : split;
    for (const [i, branch] of branches.entries()) {
      if (!keep[i]) continue;
      const from = offset + branch[type];
      const to = i + 1 < branches.length ? offset + branches[i + 1][type] : end;
      index.array.set(original.subarray(from, to), count);
      count += to - from;
    }
  }
  const previous = geo.drawRange.count;
  geo.setDrawRange(0, count);
  index.needsUpdate = true;
  return {
    mesh,
    restore() {
      index.array.set(original);
      geo.setDrawRange(0, previous);
      index.needsUpdate = true;
    },
  };
}

/** Is this crown in the sightline to the specimen? Use the real box,
 * including branches that extend away from the trunk. Retain the shrubs
 * behind the pair and anything too low to reach the line of sight. */
export function coversSpecimen(
  box: Box3, center: Vector3, across: number, height: number, sn: number, cs: number, slope: number,
) {
  const dx = (box.min.x + box.max.x) * .5 - center.x;
  const dz = (box.min.z + box.max.z) * .5 - center.z;
  const rx = (box.max.x - box.min.x) * .5;
  const rz = (box.max.z - box.min.z) * .5;
  const edge = Math.abs(cs) * rx + Math.abs(sn) * rz;
  if (Math.abs(dx * cs - dz * sn) > across + edge * .8) return false;
  const depth = dx * sn + dz * cs;
  const extent = Math.abs(sn) * rx + Math.abs(cs) * rz;
  if (depth + extent < -.58) return false;
  const foot = center.y - height * .48;
  return box.max.y > foot + Math.max(0, depth - extent) * slope;
}

/** Project the two silhouettes onto the camera's right axis. The visible
 * width can be less than half the screen in landscape with a tray open.
 * Fit that span and leave headroom for the crowns of the taller plants. */
export function framePair(
  across: number, radius: number, height: number, width: number, freeHeight: number,
) {
  const left = Math.min(-.52, across - radius);
  const right = Math.max(.52, across + radius);
  const rise = Math.max(1.29, height);
  // At 43° vertical FOV, 1.45 gives an 87% fill before perspective.
  const distance = Math.max(3.9, (right - left) * 1.45 / width, (rise + radius * .56) * 1.51 / freeHeight);
  return { center: (left + right) / 2, lift: rise * .51, distance };
}
