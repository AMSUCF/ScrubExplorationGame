import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { MAP_H, MAP_W } from '../src/config';
import { animal } from '../src/three/wildlife';

describe('3D preserve boundary', () => {
  it.each([false, true])('keeps signs and rails clear of the player and camera (lite = %s)', async (lite) => {
    vi.stubGlobal('Image', class {});
    const { preserveBoundary } = await import('../src/three/preserve').finally(() => vi.unstubAllGlobals());
    const { elevation } = await import('../src/three/landscape');
    const scene = new T.Scene();
    const sign = new T.Texture();
    const update = preserveBoundary(scene, lite, sign);
    const camera = new T.PerspectiveCamera(43, 1, 0.07, 145);
    const field = new T.Box3(new T.Vector3(0.6, -2, 0.6), new T.Vector3(MAP_W - 0.6, 5, MAP_H - 0.6));
    const wood: T.Mesh<T.BufferGeometry, T.MeshPhongMaterial | T.MeshLambertMaterial>[] = [];
    scene.traverse((obj) => {
      if (obj instanceof T.Mesh && (obj.castShadow || obj.material.map === sign)) wood.push(obj);
    });
    expect(wood.filter((mesh) => mesh.castShadow)).toHaveLength(4);
    for (const mesh of wood) expect(field.intersectsBox(new T.Box3().setFromObject(mesh))).toBe(false);

    // Measure each opening against the actual shell, including on uneven sand.
    const tortoise = animal(new T.Group(), 'tortoise');
    const shell = new T.Box3().setFromObject(tortoise.root).max.y;
    const up = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 1, 0));
    for (const rail of wood.filter((mesh) => mesh.castShadow)) {
      const start = rail.parent!.position;
      const end = scene.children[(scene.children.indexOf(rail.parent!) + 1) % 4].position;
      const spans = start.x === end.x ? 12 : 16;
      for (let i = 0; i < spans; i++) {
        const p = up.ray.origin.lerpVectors(start, end, (i + 0.5) / spans);
        p.y = elevation(p.x, p.z);
        const [bottom] = up.intersectObject(rail);
        expect(bottom.distance).toBeGreaterThan(shell);
      }
    }

    for (const [x, z, dx, dz] of [
      [MAP_W / 2, 1, 0, -1],
      [MAP_W - 1, MAP_H / 2, 1, 0],
      [MAP_W / 2, MAP_H - 1, 0, 1],
      [1, MAP_H / 2, -1, 0],
    ]) {
      const bot = new T.Vector3(x, elevation(x, z), z);
      const look = (offset: number) => {
        camera.position.set(x + dx * offset, bot.y + 2, z + dz * offset);
        camera.lookAt(bot);
        camera.updateMatrixWorld();
        update(bot, camera);
      };
      // A low camera outside the field looks back through one run of rails.
      look(6);
      const hidden = wood.filter(({ material }) => !material.colorWrite);
      expect(hidden.filter((mesh) => mesh.castShadow)).toHaveLength(1);
      expect(hidden.some((mesh) => mesh.material.map === sign)).toBe(true);
      expect(hidden.every(({ material }) => !material.depthWrite)).toBe(true);
      look(-6);
      expect(wood.every(({ material }) => material.opacity === 1 && material.colorWrite && material.depthWrite)).toBe(true);
    }
  });
});
