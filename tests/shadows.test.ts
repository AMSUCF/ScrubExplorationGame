import * as T from 'three';
import { describe, expect, it, vi } from 'vitest';
import { groundShade } from '../src/three/groundShade';

describe('Florida scrub shadows', () => {
  it('keeps static objects on the same shadow texels while the light follows Scrub Bot', async () => {
    // The landscape also preloads a sand texture in the browser.
    vi.stubGlobal('Image', class {});
    const { landscapeLighting } = await import('../src/three/landscape').finally(() => vi.unstubAllGlobals());
    const scene = new T.Scene();
    const { sun, follow } = landscapeLighting(scene);
    function project(x: number, z: number) {
      follow(x, z);
      scene.updateMatrixWorld();
      sun.shadow.updateMatrices(sun);
      const p = new T.Vector3(28, 0.26, 32).applyMatrix4(sun.shadow.matrix);
      return new T.Vector2(p.x, p.y).multiply(sun.shadow.mapSize);
    }
    const origin = project(28.5, 34);
    for (const [dx, dz] of [[0.019, 0], [0.73, 0.13], [1.497, -0.345], [2.3, 3.1]]) {
      const shift = project(28.5 + dx, 34 + dz).sub(origin);
      expect(shift.x).toBeCloseTo(Math.round(shift.x), 7);
      expect(shift.y).toBeCloseTo(Math.round(shift.y), 7);
      expect(sun.target.position.distanceTo(new T.Vector3(28.5 + dx, 0, 34 + dz))).toBeLessThan(0.03);
    }
  });

  it('casts the lightweight shadow away from the sun and shortens it at noon', () => {
    const sand = new T.PlaneGeometry(20, 20, 20, 20).rotateX(-Math.PI / 2);
    const parent = new T.Group();
    const shade = groundShade(sand, parent, new T.Texture(), 2, 2, .5);
    const mesh = parent.children[0] as T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
    const { position, uv } = mesh.geometry.attributes;
    const center = () => position.getX(0) - 2 * uv.getX(0) + 1;
    shade.cast(new T.Vector3(1, 1, 0), 3.5, 3);
    const sunrise = center();
    expect(sunrise).toBeLessThan(0);
    shade.cast(new T.Vector3(1, 4, 0), 3.5, 3);
    expect(center()).toBeCloseTo(sunrise / 4);
    shade.cast(new T.Vector3(-1, 1, 0), 3.5, 3);
    expect(center()).toBeCloseTo(-sunrise);
    shade.cast(new T.Vector3(-1, 1, 0), .1, 3);
    expect(mesh.material.opacity).toBe(0);
  });

  it('projects moving contact shade onto the same mesh faces across ridges and tile edges', () => {
    const sand = new T.PlaneGeometry(12, 12, 12, 12).rotateX(-Math.PI / 2);
    const vertices = sand.attributes.position;
    for (let i = 0; i < vertices.count; i++) vertices.setY(i, Math.sin(vertices.getX(i) + vertices.getZ(i)) * 0.27);
    const parent = new T.Group();
    const place = groundShade(sand, parent, new T.Texture(), 2, 1.5, 0.8, 0.37, -0.22);
    const shadow = parent.children[0] as T.Mesh<T.PlaneGeometry>;
    const { position, uv } = shadow.geometry.attributes;
    for (const x of [0.69, 0.71, 1.32, 2.19]) {
      parent.position.set(x, 0.12, -x);
      place();
      for (let i = 0; i < position.count; i++) {
        const p = new T.Vector3().fromBufferAttribute(position, i).add(parent.position);
        expect(p.x).toBeCloseTo(Math.round(p.x));
        expect(p.z).toBeCloseTo(Math.round(p.z));
        expect(p.y).toBeCloseTo(Math.sin(p.x + p.z) * 0.27);
        expect(uv.getX(i)).toBeCloseTo((p.x - x - 0.37) / 2 + 0.5);
        expect(uv.getY(i)).toBeCloseTo(0.5 - (p.z + x + 0.22) / 1.5);
      }
    }
  });
});
