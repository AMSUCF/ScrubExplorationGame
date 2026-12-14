import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { plant } from '../src/three/flora';
import { paintUV } from '../src/three/paint';
import { pod, podObstructs } from '../src/three/props';
import { makeBot } from '../src/three/robot';
import { disposeTree, Shapes } from '../src/three/shapes';

describe('painted 3D models', () => {
  it('packs painted and plain parts in the same indexed mesh, even when painting starts late', () => {
    const s = new Shapes();
    const triangle = () => s.face([0, 0, 0], [1, 0, 0], [0, 1, 0], 0xffc344);
    triangle();
    expect(s.geometry().attributes.uv).toBeUndefined();
    s.paint('wood');
    triangle();
    s.paint();
    triangle();
    const geo = s.geometry();
    const { uv, position } = geo.attributes;
    expect(uv.count).toBe(position.count);
    expect(uv.normalized).toBe(true);
    expect(uv.array).toBeInstanceOf(Uint16Array);
    expect(geo.index?.count).toBe(9);
    // The first and last triangles both sample white. The grain lies two tiles across.
    for (const i of [0, 1, 2, 6, 7, 8]) expect(uv.getX(i)).toBeLessThan(0.25);
    for (const i of [3, 4, 5]) {
      expect(uv.getX(i)).toBeGreaterThan(0.5);
      expect(uv.getX(i)).toBeLessThan(0.75);
    }
    expect(uv.getY(3)).toBeLessThan(uv.getY(4));
    geo.dispose();
  });

  it('keeps wrap seams and texture poles inside the intended swatch', () => {
    const edges: number[] = [], beyond: number[] = [];
    paintUV(edges, 'rings', 0, 1);
    paintUV(edges, 'rings', 1, 0);
    paintUV(beyond, 'rings', -0.1, 1.1);
    paintUV(beyond, 'rings', 1.1, -0.1);
    expect(beyond).toEqual(edges);
    expect(edges[0]).toBeGreaterThan(65535 * 0.75);
    expect(edges[1]).toBeLessThan(65535 * 0.25);
    expect(edges[2]).toBeLessThan(65535);
    expect(edges[3]).toBeGreaterThan(0);
  });

  it('keeps each pod or oak in one batch and reduces the oak in lightweight mode', () => {
    const oak = plant('oak', 4);
    const small = plant('oak', 4, 3, false, false, undefined, true);
    expect(small.geometry.index!.count).toBeLessThan(oak.geometry.index!.count);
    for (const mesh of [oak, small, pod(), pod(2)]) {
      const { position, uv } = mesh.geometry.attributes;
      expect(uv.count).toBe(position.count);
      expect(mesh.geometry.groups).toHaveLength(0);
      expect(mesh.children).toHaveLength(0);
      expect(position.array.every(Number.isFinite)).toBe(true);
      disposeTree(mesh);
    }
  });

  it('cuts away the eaves and only the unlocked wings when they obscure the player', () => {
    expect(podObstructs(0, 1.82, 1.08, 0.07, 0.36)).toBe(true);
    expect(podObstructs(0, 2.42, 2, 0, 0.36)).toBe(false);
    expect(podObstructs(1, 2.42, 2, 0, 0.36)).toBe(true);
    expect(podObstructs(1, -2.42, 2, 0, 0.36)).toBe(false);
    expect(podObstructs(2, -2.42, 2, 0, 0.36)).toBe(true);
    expect(podObstructs(2, -2.42, 2, 0, 1.4)).toBe(false);
    expect(podObstructs(2, 0, -2, 0, 0.36)).toBe(false);
  });

  it('dims the helmet gauge as the player spends power and restores it after a recharge', () => {
    const bot = makeBot(new T.Group());
    const gauge = bot.head.children.find((part): part is T.Mesh =>
      part instanceof T.Mesh && Number.isFinite(part.geometry.drawRange.count),
    )!;
    const { drawRange, index } = gauge.geometry;
    for (const [fraction, bars] of [[1, 3], [0.55, 2], [0.12, 1], [0, 0], [1, 3]]) {
      bot.setCharge(fraction);
      expect(drawRange.count).toBe(index!.count * bars / 3);
    }
    disposeTree(bot.root);
  });
});
