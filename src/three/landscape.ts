import { skyDome } from './daylight';
import { stage } from './stage';
import { visibleCells } from './visibility';
import { onDeck, POND, pondRadius, pondTile } from '../data/pond';
import * as T from 'three';
import { MAP_H, MAP_W } from '../config';
import { zoneAt } from '../data/map';
import { flowerPatch, flowerStage, wildflowers } from '../data/wildflowers';
import { hash2, mulberry32, pick, Rng } from '../systems/rng';
import { wildflower } from './wildflowers';
import { wiregrassPatch } from '../data/plantCycles';
import { palmetto, tuft, wiregrass } from './flora';
import { canvasMap, clamp, Point, polar, Shapes, tau } from './shapes';

// Cache a seamless tile of white quartz, charcoal grit and needle fragments.
// Fine grains live in the texture. Larger leaves are separate, folded surfaces.
let sandTile: HTMLCanvasElement | undefined;
function quartzSand() {
  if (sandTile) {
    const map = new T.CanvasTexture(sandTile);
    map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping;
    return map;
  }
  const rng = mulberry32(7393);
  const size = 768;
  const map = canvasMap(size, size, (ctx) => {
    const image = ctx.createImageData(size, size);
    const layers = [6, 16, 48, 128, 256].map((n) => {
      const field = Float32Array.from({ length: n * n }, () => rng() - 0.5);
      return (x: number, y: number) => {
        const u = (x * n) / size,
          v = (y * n) / size;
        const i = Math.floor(u),
          j = Math.floor(v),
          k = (i + 1) % n;
        const a = j * n,
          b = ((j + 1) % n) * n;
        return T.MathUtils.lerp(
          T.MathUtils.lerp(field[a + i], field[a + k], u - i),
          T.MathUtils.lerp(field[b + i], field[b + k], u - i),
          v - j,
        );
      };
    });
    for (let j = 0, p = 0; j < size; j++)
      for (let i = 0; i < size; i++) {
        const debris = Math.max(0, layers[0](i, j) + 0.75 * layers[1](i, j) + 0.55 * layers[2](i, j));
        const v = 243 - 48 * debris + layers[3](i, j) * 28 + layers[4](i, j) * 22 + (rng() - 0.5) * 39;
        image.data[p++] = v;
        image.data[p++] = v - 3 - 16 * debris;
        image.data[p++] = v - 9 - 29 * debris;
        image.data[p++] = 255;
      }
    ctx.putImageData(image, 0, 0);
    for (let i = 0; i < 12000; i++) {
      const x = rng() * size,
        y = rng() * size;
      const scale = i < 720 ? 1.4 + 2.8 * rng() : 0.38 + rng();
      ctx.fillStyle = i % 3 ? '#714628' : '#fff';
      ctx.globalAlpha = 0.1 + rng() * 0.37;
      ctx.beginPath();
      ctx.ellipse(x, y, scale, scale * 0.56, rng() * tau, 0, tau);
      ctx.fill();
      if (i < 720) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(x - scale * 0.6, y - 0.7 * scale, scale * 0.92, 1.7);
      }
    }
    for (let i = 0; i < 48; i++) {
      const x = 24 + rng() * (size - 48),
        y = 24 + rng() * (size - 48);
      for (let k = 0; k < 2 + rng() * 4; k++) {
        const a = rng() * tau;
        ctx.strokeStyle = k % 2 ? '#816139' : '#b0894d';
        ctx.globalAlpha = 0.24 + rng() * 0.59;
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(
          x + 11 * Math.sin(a + 0.26),
          y + 11 * Math.cos(a + 0.26),
          x + 22 * Math.sin(a),
          y + 22 * Math.cos(a),
        );
        ctx.stroke();
      }
    }
  });
  map.wrapS = map.wrapT = T.RepeatWrapping;
  sandTile = map.image;
  return map;
}

/** Low, rolling ridges with a level landing site. Map coordinates stay in tiles. */
export function elevation(x: number, z: number) {
  if (onDeck(x, z)) return POND.deck;
  const h = bedHeight(x, z);
  return h < POND.water && pondRadius(x, z) < 1.12 ? POND.water : h;
}

function bedHeight(x: number, z: number) {
  const edge = clamp((Math.hypot(x - 28.5, z - 34) - 3) * 0.24, 0, 1);
  const ridge =
    edge *
    (0.32 * Math.sin(x * 0.31 + z * 0.13) + 0.26 * Math.sin(z * 0.41) + 0.085 * Math.sin(x * 0.8 - z * 0.52));
  if (Math.abs(x - POND.x) > 8 || Math.abs(z - POND.z) > 7) return ridge;
  const r = pondRadius(x, z);
  const shore = r + 0.032 * Math.sin(x * 2.4 + z) + 0.037 * Math.cos(z * 3.2 - x);
  const pool = T.MathUtils.lerp(-0.85, 0.15, T.MathUtils.smoothstep(shore, 0.69, 1.14));
  return T.MathUtils.lerp(pool, ridge, T.MathUtils.smoothstep(r, 1.21, 1.62));
}

export function landscapeLighting(scene: T.Scene, hero = false) {
  const hemi = new T.HemisphereLight(0xfff9f0, 0xffe5da, 1.56);
  const sun = new T.DirectionalLight(0xffeed0, 2.08);
  const back = new T.DirectionalLight(0xfff6c5, 1.13);
  back.position.set(3, 4, -7);
  sun.castShadow = true;
  const size = hero ? 5 : 13;
  sun.shadow.mapSize.setScalar(hero ? 1536 : 1024);
  Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.1, far: 65 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = hero ? 0.009 : 0.033;
  sun.shadow.bias = -0.00028;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target, hemi, back);
  // Snap in the light's two image axes. Translating a fractional shadow texel
  // makes the same leaf or blade sample different depths as the player drives.
  const offset = new T.Vector3(-12, 18, 7);
  const right = new T.Vector3(),
    up = new T.Vector3();
  const texel = (2 * size) / sun.shadow.mapSize.x;
  function follow(x: number, z: number) {
    right.crossVectors(sun.up, offset).normalize();
    up.crossVectors(offset, right).normalize();
    const center = sun.target.position.set(x, 0, z);
    const u = center.dot(right),
      v = center.dot(up);
    center.addScaledVector(right, Math.round(u / texel) * texel - u);
    center.addScaledVector(up, Math.round(v / texel) * texel - v);
    sun.position.copy(center).add(offset);
  }
  follow(0, 0);
  const fog = new T.FogExp2(0xfaf3d6, hero ? 0.046 : 0.033);
  scene.fog = fog;
  const sky = skyDome();
  scene.add(sky);
  return { sun, hemi, back, sky, fog, follow, direction: offset };
}

export function terrain(scene: T.Scene, hero = false) {
  const rng = mulberry32(7393);
  const tex = quartzSand();
  const segments = hero ? 36 : 168;
  const extent = hero ? 88 : 112;
  tex.repeat.setScalar(extent / 5.7);
  // CPU renderers still get the quartz and litter, without the extra
  // directional texture samples needed for a height map at grazing angles.
  const bump = !stage?.software;
  tex.anisotropy = bump ? 4 : 1;
  const g = new T.PlaneGeometry(extent, extent, segments, segments);
  g.rotateX(-Math.PI / 2);
  if (!hero) g.translate(MAP_W / 2, 0, MAP_H / 2);
  const pos = g.attributes.position,
    colors = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i);
    const h = hero ? 0 : bedHeight(x, z);
    pos.setY(i, h);
    const zone = hero ? 'sand' : zoneAt(Math.floor(x), Math.floor(z));
    const c = new T.Color({ sand: 0xfff7e8, base: 0xfff1d1, rosemary: 0xfffcf4, oak: 0xf2d9b5 }[zone]);
    const patch = (Math.sin(x * 1.98 + z) + Math.sin(z * 1.66 - x * 0.48) + Math.sin(z * 0.72 + x)) * 0.32;
    const edge = hero
      ? clamp((Math.abs(x - z * 0.26) - 1.45) * 0.69, 0, 1)
      : zone === 'base'
        ? 0.21
        : zone === 'rosemary'
          ? 0.24
          : 1;
    const litter = T.MathUtils.smoothstep(patch + (rng() - 0.5) * 0.36, -0.18, 0.9);
    c.lerp(new T.Color(zone === 'oak' ? 0x825335 : 0x90885b), litter * edge * 0.86);
    c.multiplyScalar(0.855 + rng() * 0.14);
    if (!hero && Math.abs(x - POND.x) < 7 && Math.abs(z - POND.z) < 5) {
      const r = pondRadius(x, z);
      c.lerp(new T.Color(0x808635), 1 - T.MathUtils.smoothstep(r, 1.02, 1.38));
      if (r < 1.21) c.lerp(new T.Color(0x574226), 1 - T.MathUtils.smoothstep(h, -0.31, 0.12));
    }
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const mat = new T.MeshPhongMaterial({
    vertexColors: true,
    map: tex,
    bumpMap: bump ? tex : null,
    bumpScale: 0.024,
    specular: 0x16191a,
    shininess: 17,
  });
  const ground = new T.Mesh(g, mat);
  ground.receiveShadow = true;
  scene.add(ground);
  return ground;
}

/** Compressed backdrop for the title and story's fixed camera. */
export function storyHorizon(scene: T.Scene, lite = false) {
  const rng = mulberry32(144);
  const colors = [0x6c933f, 0x4c894a, 0x86ae4a, 0x93a63f, 0x3a753b];
  const border = new Shapes();
  function bush(p: Point, r: number) {
    const c = pick(rng, colors);
    border.ball(c, p, [r, r * 0.77, r * 0.9], [rng(), rng(), 0], 5, 0.62);
    for (let i = 0; i < (lite ? 2 : 9); i++)
      border.ball(
        pick(rng, colors),
        polar(p, i * 2.4, r * 0.65, r * rng() * 0.57),
        [r * 0.56, r * 0.481, r * 0.51],
        undefined,
        3,
        0.49,
      );
  }
  for (let i = 0; i < 112; i++) {
    const o: Point = [(rng() - 0.5) * 52, 0, -10 - rng() * 25];
    bush(o, 0.83 + rng() * 2.24);
    if (i % 5) continue;
    const h = 3 + rng() * 6.47;
    const base = polar(o, 0, 0, h * 0.45),
      top = polar(o, rng() * tau, h * 0.091, h);
    border.rod(0x755038, o, base, 0.13, 0.1, 6);
    border.rod(0x80593b, base, top, 0.105, 0.038, 5);
    for (let j = 0; j < 12; j++) {
      const f = j / 12,
        d = 0.37 + f * 1.296;
      const b = polar(top, 0, 0, -h * f * 0.52),
        a = j * 2.4;
      const end = polar(b, a, d, 0.54);
      border.rod(0x6e4a2f, b, end, 0.059, 0.014, 5);
      border.ball(
        pick(rng, [0x245734, 0x375f34, 0x47733a, 0x59923a]),
        end,
        [0.772, 0.869, 0.709],
        [rng() * 0.84, a, j * 0.38],
        5,
        0.58,
      );
    }
  }
  const backdrop = border.mesh(0, false);
  backdrop.scale.y = 0.51;
  scene.add(backdrop);
}

// Paint soft contact shadows into one ground-space map. The dry slopes and the
// toes of the plants stay in contact, even on devices without a shadow pass.
function plantShade(sand: ReturnType<typeof terrain>, lite: boolean) {
  const scale = lite ? 16 : 24;
  const map = canvasMap(MAP_W * scale, MAP_H * scale, (ctx) => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  });
  map.colorSpace = T.NoColorSpace;
  const extent = sand.geometry.parameters.width;
  map.repeat.set(extent / MAP_W, extent / MAP_H);
  map.offset.set((1 - map.repeat.x) / 2, (1 - map.repeat.y) / 2);
  sand.material.aoMap = map;
  const ctx = (map.image as HTMLCanvasElement).getContext('2d')!;
  ctx.scale(scale, scale);
  const stamp = document.createElement('canvas');
  stamp.width = stamp.height = 48;
  const ink = stamp.getContext('2d')!;
  const gradient = ink.createRadialGradient(24, 24, 0, 24, 24, 24);
  gradient.addColorStop(0, '#000e');
  gradient.addColorStop(0.47, '#0006');
  gradient.addColorStop(1, '#0000');
  ink.fillStyle = gradient;
  ink.fillRect(0, 0, 48, 48);
  return ([x, , z]: Point, r: number) => ctx.drawImage(stamp, x - r, z - r, r * 2, r * 2);
}

const quartz = new T.OctahedronGeometry(1);

/** Branching, gray-white Cladonia mats grow in broken patches on the balds. */
function lichen(s: Shapes, rng: Rng, center: Point, lite: boolean) {
  for (let k = 0; k < (lite ? 6 : 9); k++) {
    const root = polar(center, k * 2.4, 0.14 * Math.sqrt(k));
    root[1] = elevation(root[0], root[2]) - 0.015;
    const size = 0.079 + rng() * 0.094;
    const color = pick(rng, [0xd3d5b8, 0xc6cbab, 0xe3e2cf, 0xb9bea9]);
    s.ball(color, root, [size, size * 0.61, size * 0.83], [0, k, 0], 3, 0.62);
    for (let i = 0; i < (lite ? 2 : 6); i++) {
      const a = i * 2.4 + k;
      const fork = polar(root, a, size * 0.54, size * 0.57);
      const end = polar(fork, a, size * 0.23, size * (0.21 + rng() * 0.36));
      for (const side of [-1, 1]) {
        const dir = a + 1.4 * side;
        const base = polar(fork, dir, size * 0.18);
        s.face(root, base, end, color, [0.32, 1, 1.54]);
        s.face(fork, base, polar(base, dir, size * 0.28, size * 0.36), color, [0.83, 0.98, 1.43]);
      }
    }
  }
}

function oakLitter(s: Shapes, rng: Rng, o: Point) {
  for (let k = 0; k < 7; k++) {
    const a = rng() * tau,
      size = 0.081 + 0.067 * rng();
    const mid = polar(o, a, rng() * 0.57);
    mid[1] = elevation(mid[0], mid[2]) + 0.024;
    const color = pick(rng, [0x92603a, 0xc58445, 0x9c6933, 0xb7965b, 0x745332]);
    const stem = polar(mid, a, -size, -0.014),
      tip = polar(mid, a, size, 0.017);
    for (const side of [-1, 1]) {
      const edge = polar(mid, a + side * 1.57, size * 0.43, -0.019);
      s.face(stem, mid, edge, color, [0.52, 1.14, 0.76]);
      s.face(edge, mid, tip, color, [0.76, 1.14, 0.91]);
    }
  }
}

export function pebbles(s: Shapes, rng: Rng, o: Point, size: number, ground = elevation) {
  for (let j = 0; j < 6; j++) {
    const p = polar(o, rng() * tau, rng() * 0.34);
    const r = (0.019 + rng() * 0.055) * size;
    p[1] = ground(p[0], p[2]) + r * 0.11;
    s.add(
      quartz,
      pick(rng, [0xc9a476, 0xf0d3a9, 0xf4eddb, 0xb28e63]),
      p,
      [r, r * 0.51, r * 0.73],
      [0, rng() * tau, 0],
    );
  }
}

export function groundCover(
  scene: T.Scene,
  lite: boolean,
  day: number,
  burned: number[],
  sand: ReturnType<typeof terrain>,
) {
  const shade = plantShade(sand, lite);
  const litter = mulberry32(451);
  const rng = mulberry32(85125);
  const patches: T.Mesh[] = [];
  // Separate patches let Three cull most of the cover in a close view.
  for (let u = 0; u < MAP_W; u += 8)
    for (let v = 0; v < MAP_H; v += 8) {
      const s = new Shapes();
      for (let i = 0; i < (lite ? 63 : 96); i++) {
        const x = u + rng() * 8,
          z = v + rng() * 8;
        const zone = zoneAt(Math.floor(x), Math.floor(z));
        const dist = Math.hypot(x - 28.5, z - 34.5);
        const o: Point = [x, elevation(x, z) - 0.014, z];
        const bald = zone === 'rosemary';
        if (pondRadius(x, z) < 1.1 || onDeck(x, z)) continue;
        if (i % 4 === 0) {
          if (!lite) pebbles(s, rng, o, 1.34);
          continue;
        }
        if (dist < 2.65) continue;
        if (bald && i % 2 === 1) {
          if (i % 5 === 0) {
            shade(o, 0.68);
            lichen(s, litter, o, lite);
          }
          continue;
        }
        const tall = rng() > 0.7;
        const size = (tall ? 0.41 : 0.19) * (0.6 + rng());
        shade(o, 0.13 + size * 0.63);
        tuft(s, rng, o, size, i % 3 === 0);
        if (i % 11 === 2 && !bald) {
          // Low mats of groundcover leave open sightlines across the sand.
          shade(o, 0.85);
          if (zone !== 'base' && i % 3 === 2) palmetto(s, litter, o, 0.29 + 0.17 * litter(), true);
          for (let k = 0; k < 14; k++) {
            const pt = polar(o, k * 2.4, rng() * 0.42);
            pt[1] = elevation(pt[0], pt[2]) - 0.016;
            tuft(s, rng, pt, 0.23 + rng() * 0.33, i % 2 === 0, 5);
          }
        }
        if (zone === 'oak' && !lite) oakLitter(s, litter, o);
      }
      // Batch the flowers with the grass, independently of the grass detail level.
      for (let tx = u; tx < Math.min(MAP_W, u + 8); tx++) {
        for (let ty = v; ty < Math.min(MAP_H, v + 8); ty++) {
          if (pondTile(tx, ty)) continue;
          const bunch = wiregrassPatch(tx, ty, day, burned);
          if (bunch) {
            const { x, z, id, phase } = bunch;
            shade([x, 0, z], 0.53);
            wiregrass(s, mulberry32(id), [x, elevation(x, z) - 0.014, z], 0.53, phase);
          }
          const bloom = flowerPatch(tx, ty);
          if (!bloom) continue;
          const { kind, x, z } = bloom;
          const stems = kind === 'bidens' ? 2 : 1;
          for (let j = 0; j < stems; j++) {
            const a = hash2(tx, ty, 92 + j) * tau;
            const pt = polar([x, 0, z], a, stems === 1 ? 0 : 0.136);
            pt[1] = elevation(pt[0], pt[2]) - 0.012;
            shade(pt, 0.22);
            const h = wildflowers[kind].height * (0.84 + hash2(tx, ty, 94 + j) * 0.32);
            wildflower(s, kind, pt, h, a, false, flowerStage(kind, day, tx, ty, j));
          }
        }
      }
      const patch = s.mesh(0, false);
      scene.add(patch);
      patches.push(patch);
    }
  // Flowering verge around the pod. Keep the steps, paths and wildlife pad clear.
  const edge = new Shapes();
  const beds = mulberry32(3491);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      const a = side * (0.52 + i * 0.123);
      const p: Point = [28.5 + Math.sin(a) * 1.76, 0, 33 + Math.cos(a) * 1.44];
      // Taper the side beds so flowers stay below the bot's face when the pod cuts away.
      const height = 1 - 0.45 * T.MathUtils.smoothstep(Math.abs(a), 0.92, 1.37);
      shade(p, 0.56);
      tuft(edge, beds, p, (0.4 + beds() * 0.39) * height, false, 24);
      if (i % 2 === 0) {
        const stage = flowerStage('bidens', day, 28 + side, 33, i / 2);
        wildflower(edge, 'bidens', p, (0.39 + beds() * 0.24) * height, beds() * tau, true, stage);
      }
      if (i % 2 === 1) pebbles(edge, beds, p, 2.3);
    }
    for (let k = 0; k < 7; k++) {
      const x = 28.5 + side * (1.37 + beds() * 2.34),
        z = 36.85 + beds() * 2.28;
      const at: Point = [x, elevation(x, z), z];
      shade(at, 0.48);
      for (let i = 0; i < 6; i++) {
        const o = polar(at, i * 2.4, 0.33 * beds());
        tuft(edge, beds, o, 0.19 + beds() * 0.35, i % 3 === 0, 10);
        // Keep the approach to the pod low. Taller stems stand beyond the path.
        if (i >= (k === 0 ? 1 : 2)) continue;
        const kind = k === 0 ? 'goldenrod' : k % 3 === 1 ? 'greeneyes' : 'bidens';
        const h = k === 0 ? 0.68 : wildflowers[kind].height * (0.84 + beds() * 0.33);
        const stage = flowerStage(kind, day, Math.floor(x), Math.floor(z), i + k);
        wildflower(edge, kind, o, h, beds() * tau, false, stage);
      }
    }
  }
  const flowers = edge.mesh();
  scene.add(flowers);
  // Preserve off-camera shadows on hardware that draws them. The compact
  // renderer uses contact shadows and can trim individual clumps.
  const trim = lite ? visibleCells(flowers, 1.7) : undefined;
  return { patches, trim };
}
