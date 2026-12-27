import * as T from 'three';

/** A tree behind the player can still cast a long shadow into the shot.
 * Sweep the bounding box towards the lowest ground along the sunlight.
 * A plane which excludes both ends of that sweep excludes the entire cast.
 * Leave a margin for the soft shadow filter and normal bias. */
export function shadowInView(frustum: T.Frustum, box: T.Box3, sun: T.Vector3) {
  if (sun.y <= 0) return true;
  // The bottom of the pond is at -0.85. No receiver lies below -1.
  const travel = Math.max(0, box.max.y + 1) / sun.y;
  for (const plane of frustum.planes) {
    const n = plane.normal;
    const far = n.x * (n.x < 0 ? box.min.x : box.max.x)
      + n.y * (n.y < 0 ? box.min.y : box.max.y)
      + n.z * (n.z < 0 ? box.min.z : box.max.z) + plane.constant;
    if (far + Math.max(0, -n.dot(sun) * travel) < -.18) return false;
  }
  return true;
}

/** Collect just the casters whose shadows might reach a visible surface.
 * Three updates world matrices immediately before this scene hook, including
 * animated wings and wind-blown stems. The shadow map itself still updates
 * each frame. Restore the original flags after the outer render finishes. */
export function fieldShadows(scene: T.Scene, camera: T.Camera, sun: T.Vector3, view: T.Frustum) {
  const bounds = new T.Box3();
  const skipped: T.Mesh[] = [];
  let reflection: T.Frustum | undefined;
  function check(object: T.Object3D) {
    if (!object.castShadow || !(object instanceof T.Mesh)) return;
    const geo = object.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    bounds.copy(geo.boundingBox!).applyMatrix4(object.matrixWorld);
    if (shadowInView(view, bounds, sun) || (reflection && shadowInView(reflection, bounds, sun))) return;
    object.castShadow = false;
    skipped.push(object);
  }
  scene.onBeforeRender = (renderer, _, eye) => {
    if (eye === camera && renderer.shadowMap.enabled) scene.traverseVisible(check);
  };
  scene.onAfterRender = (_, __, eye) => {
    if (eye !== camera) return; // The pond's recursive render shares the shadow map.
    for (const mesh of skipped) mesh.castShadow = true;
    skipped.length = 0;
  };
  return (mirror?: T.Frustum) => { reflection = mirror; };
}

/**
 * Keep the sand and each strip of vegetation in one draw. Their bounding spheres
 * span most of the map, so Three's ordinary object culling rarely rejects them.
 * Group triangle indices in small cells once, then submit just the visible cells.
 * Positions stay in their original order for ground contacts, UVs and normals.
 * Only for stationary, indexed, single-material meshes without a detail range.
 */
export function visibleCells(mesh: T.Mesh, size: number) {
  const { geometry } = mesh;
  const index = geometry.getIndex()!;
  const position = geometry.getAttribute('position');
  const cells = new Map<number, { bounds: T.Box3; indices: number[] }>();
  mesh.updateWorldMatrix(true, false);
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  const source = index.array;
  for (let i = 0; i < source.length; i += 3) {
    a.fromBufferAttribute(position, source[i]);
    b.fromBufferAttribute(position, source[i + 1]);
    c.fromBufferAttribute(position, source[i + 2]);
    const x = Math.floor((a.x + b.x + c.x) / (3 * size));
    const z = Math.floor((a.z + b.z + c.z) / (3 * size));
    const key = x * 65536 + z;
    let cell = cells.get(key);
    if (!cell) {
      cell = { bounds: new T.Box3(), indices: [] };
      cells.set(key, cell);
    }
    // Enclose all three corners, including branches that reach into the next cell.
    cell.bounds.expandByPoint(a).expandByPoint(b).expandByPoint(c);
    cell.indices.push(source[i], source[i + 1], source[i + 2]);
  }
  const batches = Array.from(cells.values(), cell => ({
    bounds: cell.bounds.applyMatrix4(mesh.matrixWorld),
    indices: source instanceof Uint32Array ? new Uint32Array(cell.indices) : new Uint16Array(cell.indices),
    visible: true,
  }));
  index.setUsage(T.DynamicDrawUsage);
  return (camera: T.Frustum, mirror?: T.Frustum) => {
    let changed = false;
    for (const cell of batches) {
      const visible = camera.intersectsBox(cell.bounds) || !!mirror?.intersectsBox(cell.bounds);
      if (visible === cell.visible) continue;
      cell.visible = visible;
      changed = true;
    }
    if (!changed) return;
    let count = 0;
    for (const cell of batches) {
      if (!cell.visible) continue;
      source.set(cell.indices, count);
      count += cell.indices.length;
    }
    mesh.visible = count > 0;
    geometry.setDrawRange(0, count);
    if (!count) return;
    index.clearUpdateRanges();
    index.addUpdateRange(0, count);
    index.needsUpdate = true;
  };
}
