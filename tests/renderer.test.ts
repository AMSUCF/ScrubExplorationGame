import * as T from 'three';
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/systems/rng';
import { tree } from '../src/three/branches';
import { Shapes } from '../src/three/shapes';
import { coversSpecimen, fieldCamera, framePair, openCanopy, sideAngle, vineTurn } from '../src/three/framing';
import { pair } from '../src/three/gesture';
import { drawSize, FrameBudget, FramePacer, simulationFrame } from '../src/three/pacing';
import { specimenFrame } from '../src/three/specimen';
import { fieldShadows, shadowInView, visibleCells } from '../src/three/visibility';

describe('frame scheduling', () => {
  it.each([30, 60, 90, 120, 144, 165, 240])('paces the cover and game on a %i Hz screen', hz => {
    for (const limit of [30, 60]) {
      const pacer = new FramePacer();
      let count = 0;
      for (let i = 0; i < hz * 4; i++) if (pacer.due(i * 1000 / hz, limit)) count++;
      expect(count).toBe(Math.min(hz, limit) * 4);
      expect(pacer.due(18000, limit)).toBe(true);
      expect(pacer.due(18001, limit)).toBe(false);
      expect(pacer.due(18001, limit, true)).toBe(true);
    }
  });

  it('keeps time through a hitch without a large physics jump', () => {
    expect(simulationFrame(16)).toEqual({ steps: 1, dt: 16 });
    for (const ms of [0, 32, 76, 99, 123.4, 280, 7500]) {
      const { steps, dt } = simulationFrame(ms);
      expect(dt).toBeLessThanOrEqual(50);
      expect(steps).toBeLessThanOrEqual(5);
      expect(steps * dt).toBeCloseTo(Math.min(ms, 250));
    }
  });

  it('ignores a lone stall, adapts to sustained pressure and recovers gradually', () => {
    const budget = new FrameBudget();
    const frames = (count: number, duration: number) => {
      for (let i = 0; i < count; i++) budget.sample(duration);
    };
    frames(120, 1000 / 30);
    expect(budget.fps).toBe(30);
    expect(budget.scale).toBe(1);
    budget.sample(7000);
    frames(15, 50);
    expect(budget.scale).toBe(1);
    frames(15, 50);
    expect(budget.scale).toBe(.87);
    frames(140, 50);
    expect(budget.scale).toBe(.65);
    budget.reset();
    frames(150, 1000 / 60);
    expect(budget.scale).toBe(.65);
    frames(600, 1000 / 60);
    expect(budget.scale).toBe(1);
  });

  it('caps backing pixels and preserves aspect independently of display scaling', () => {
    for (const [w,h] of [[320,568],[390,844],[844,390],[1920,1080],[3840,2160]]) {
      const base = drawSize(w, h, 3, 1100000, 1);
      const reduced = drawSize(w, h, 3, 1100000, .75);
      expect(base.width * base.height).toBeLessThan(1101400);
      expect(base.width / base.height).toBeCloseTo(w / h, 2);
      expect(reduced.width / base.width).toBeCloseTo(.75, 2);
    }
  });
});

describe('field camera and specimen viewer', () => {
  it('approaches the open side of the vine without a full swing around the tree', () => {
    const bot = new T.Vector3(31.5, 0, 29.4375);
    const vine = new T.Vector3(31.5, 0, 28.5);
    const host = new T.Vector3(30.5, 0, 27.5);
    const yaw = -.096;
    const turn = vineTurn(bot, vine, host, yaw);
    expect(Math.abs(turn)).toBeLessThanOrEqual(1.44);
    const eye = new T.Vector3(Math.sin(turn + yaw), 0, Math.cos(turn + yaw));
    expect(eye.dot(vine.clone().sub(host).normalize())).toBeGreaterThan(.7);
    expect(Math.abs(eye.x)).toBeGreaterThan(.8);
  });

  it.each(['oak', 'hickory'] as const)('keeps a solid %s trunk, cuts whole boughs and restores both detail levels', kind => {
    const shape = new Shapes();
    const branches = tree(shape, mulberry32(35), kind, 3, false, kind === 'oak' ? 2 : 3);
    const geo = shape.geometry();
    const mesh = new T.Mesh(geo, new T.MeshBasicMaterial());
    new T.Group().add(mesh);
    const bot = new T.Vector3(.58, 0, .5);
    expect(openCanopy(mesh, bot, 0)).toBeUndefined();
    geo.userData.branches = branches;
    const original = geo.index!.array.slice();
    const split = geo.userData.silhouette ?? original.length;
    const trunk = branches[0].coarse;
    geo.setDrawRange(0, split);
    const cut = openCanopy(mesh, bot, 0, new T.Vector3(0, 0, 1));
    expect(cut?.mesh).toBe(mesh);
    const current = geo.index!.array;
    expect(geo.drawRange.count).toBeGreaterThan(trunk);
    expect(geo.drawRange.count).toBeLessThan(original.length);
    expect(current.subarray(0, trunk).every((v,i) => v === original[i])).toBe(true);
    let count = trunk;
    const kept = branches.map(b => current.subarray(0, geo.drawRange.count).includes(original[b.coarse]));
    for (const level of ['coarse','fine'] as const) {
      const start = level === 'coarse' ? 0 : split;
      const end = level === 'coarse' ? split : original.length;
      branches.forEach((b,i) => {
        if (!kept[i]) return;
        const from = start + b[level];
        const to = i + 1 < branches.length ? start + branches[i+1][level] : end;
        expect(original.subarray(from, to).every((v,j) => v === current[count+j])).toBe(true);
        count += to - from;
      });
    }
    expect(count).toBe(geo.drawRange.count);
    cut!.restore();
    expect(geo.drawRange).toEqual({ start: 0, count: split });
    expect(current.every((v,i) => v === original[i])).toBe(true);
    mesh.material.dispose();
    geo.dispose();
  });

  it('clears overhanging branches without hiding the distant thicket or low tufts', () => {
    const focal = new T.Vector3(0, 1, 0);
    const covers = (x: number, z: number, h: number, yaw = 0) => coversSpecimen(
      new T.Box3(new T.Vector3(x-1,0,z-1), new T.Vector3(x+1,h,z+1)),
      focal, .7, 2, Math.sin(yaw), Math.cos(yaw), .5,
    );
    expect(covers(1.2, 1, 3)).toBe(true);
    expect(covers(0, 3, .5)).toBe(false);
    expect(covers(0, -3, 3)).toBe(false);
    expect(covers(3, 0, 3)).toBe(false);
    expect(covers(3, 0, 3, Math.PI / 2)).toBe(true);
  });

  it('matches a two-finger turn and pinch to the motion of the fingers together', () => {
    const p = pair({ x: -10, y: 20 }, { x: 10, y: 20 });
    const q = pair({ x: -20, y: 20 }, { x: 20, y: 20 });
    expect(p.x).toBe(q.x);
    expect(p.span / q.span).toBe(.5);
    expect(pair({ x: 2, y: 1 }, { x: 2, y: 1 }).span).toBeGreaterThan(0);
  });

  it('fits both the bot and its subject with a portrait tray or landscape side panel', () => {
    const normal = framePair(1, .7, 1.3, 1.5, .75);
    const narrow = framePair(1, .7, 1.3, .46, .75);
    const tall = framePair(1, 1.1, 3.4, 1.5, .63);
    expect(narrow.distance).toBeGreaterThan(normal.distance);
    expect(tall.distance).toBeGreaterThan(normal.distance);
    expect(framePair(-1, .7, 1.3, .46, .75).center).toBeCloseTo(-narrow.center);
    expect(sideAngle(0, 0, 1)).toBe(0);
    expect(sideAngle(1, 0, 0)).toBeCloseTo(0);
    expect(Math.abs(sideAngle(0, 1, .01))).toBeLessThan(Math.PI / 2);
    for (const aspect of [.45, 1.8]) {
      const near = fieldCamera(aspect, .58);
      const base = fieldCamera(aspect, 1);
      const high = fieldCamera(aspect, 1.42);
      expect(near.pitch).toBeLessThan(base.pitch);
      expect(near.distance).toBeLessThan(base.distance);
      expect(base.distance).toBeLessThan(high.distance);
    }
  });

  it('fits long, tall and offset models into the visible window', () => {
    for (const [w,h] of [[282,140],[322,439],[696,418]]) {
      for (const [x,y] of [[.32,4.8],[5.1,.54],[2.8,2.4]]) {
        const box = new T.Box3(new T.Vector3(-4,-1,-6), new T.Vector3(x-4,y-1,6));
        const frame = specimenFrame(box,w,h);
        expect(frame.x).toBeCloseTo(x / 2 - 4);
        expect(frame.y).toBeCloseTo(y / 2 - 1);
        const fill = Math.max(frame.width / (w * frame.unit), frame.height / (h * frame.unit));
        expect(fill).toBeGreaterThan(.82);
        expect(fill).toBeLessThan(.88);
      }
    }
  });
});

describe('directional shadow pass', () => {
  const frustum = (x: number) => {
    const camera = new T.OrthographicCamera(x - 2, x + 2, 4, -1, .1, 50);
    camera.position.z = 8;
    camera.updateMatrixWorld();
    return new T.Frustum().setFromProjectionMatrix(camera.projectionMatrix.multiply(camera.matrixWorldInverse));
  };

  it('retains an off-screen tree casting into the view, even with a low sun', () => {
    const tree = new T.Box3(new T.Vector3(5,0,-1), new T.Vector3(6,5,1));
    const view = frustum(0);
    expect(view.intersectsBox(tree)).toBe(false);
    expect(shadowInView(view, tree, new T.Vector3(9,7,-1))).toBe(true);
    expect(shadowInView(view, tree, new T.Vector3(-9,7,-1))).toBe(false);
    expect(shadowInView(view, tree, new T.Vector3(1,12,0))).toBe(false);
    const twig = new T.Box3(new T.Vector3(2.1,0,0), new T.Vector3(2.2,.25,.1));
    expect(shadowInView(view, twig, new T.Vector3(0,1,0))).toBe(true); // filter margin
  });

  it('keeps mirror-only casters through a nested render, restoring all original flags at the end', () => {
    const scene = new T.Scene();
    const camera = new T.Camera(), pond = new T.Camera();
    const meshes = [0, 12, 24, 2].map(x => {
      const mesh = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial());
      mesh.position.x = x;
      mesh.castShadow = x !== 2;
      scene.add(mesh);
      return mesh;
    });
    scene.updateMatrixWorld();
    const trim = fieldShadows(scene, camera, new T.Vector3(0,1,0), frustum(0));
    const render = { shadowMap: { enabled: true } };
    const states = () => meshes.map(m => m.castShadow);
    trim(frustum(12));
    Reflect.apply(scene.onBeforeRender, scene, [render, scene, camera]);
    expect(states()).toEqual([true, true, false, false]);
    Reflect.apply(scene.onBeforeRender, scene, [render, scene, pond]);
    Reflect.apply(scene.onAfterRender, scene, [render, scene, pond]);
    expect(states()).toEqual([true, true, false, false]);
    Reflect.apply(scene.onAfterRender, scene, [render, scene, camera]);
    expect(states()).toEqual([true, true, true, false]);
    trim();
    Reflect.apply(scene.onBeforeRender, scene, [render, scene, camera]);
    expect(states()).toEqual([true, false, false, false]);
    Reflect.apply(scene.onAfterRender, scene, [render, scene, camera]);
    for (const mesh of meshes) { mesh.geometry.dispose(); mesh.material.dispose(); }
  });
});

describe('static landscape visibility', () => {
  it('keeps straddling triangles and the reflected bank, avoids repeat uploads, then recovers', () => {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute([
      -3,0,0, -3,1,0, .25,0,0, // projects into view even with its center outside
      8,0,0, 8,1,0, 9,0,0,   // visible only in the mirror
      20,0,0, 21,1,0, 21,0,0,
    ], 3));
    geometry.setIndex([0,1,2,3,4,5,6,7,8]);
    const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial());
    mesh.position.x = 6;
    const trim = visibleCells(mesh, 2);
    const view = (x: number) => {
      const cam = new T.OrthographicCamera(-1,1,2,-2,.1,10);
      cam.position.set(x,0,4);
      cam.updateMatrixWorld();
      return new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    };
    trim(view(6));
    expect(geometry.drawRange.count).toBe(3);
    const version = geometry.index!.version;
    trim(view(6));
    expect(geometry.index!.version).toBe(version);
    trim(view(6),view(14));
    expect(geometry.drawRange.count).toBe(6);
    trim(view(50));
    expect(mesh.visible).toBe(false);
    trim(view(26));
    expect(mesh.visible).toBe(true);
    expect(Array.from(geometry.index!.array.slice(0,3))).toEqual([6,7,8]);
    expect(geometry.attributes.position.count).toBe(9);
    geometry.dispose();
    mesh.material.dispose();
  });
});
