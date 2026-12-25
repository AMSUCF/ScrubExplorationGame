import * as T from 'three';
import { MAP_H, MAP_W } from '../config';
import { phaseAt } from '../data/plantCycles';
import { flowerStage } from '../data/wildflowers';
import { mulberry32, pick, type Rng } from '../systems/rng';
import { wildflower } from './wildflowers';
import { palmetto, sandPine, tuft } from './flora';
import { elevation } from './landscape';
import { canvasMap, group, type Point, Shapes, tau } from './shapes';

// Stay outside the 0.6-tile movement limit, including signs and the bot’s overhang.
const inset = 0.08;
const signFace = 0.228;
// Leave headroom for the gopher tortoise even where the sand rises between posts.
const railHeights = [0.93, 1.29];
const markerHeight = 1.4;
const pine = [0xb0926f, 0xb89b76, 0xac8c69, 0xc1a47d];

function preserveSign() {
  const map = canvasMap(640, 256, (c) => {
    c.fillStyle = '#16483e';
    c.beginPath();
    c.roundRect(0, 0, 640, 256, 24);
    c.fill();
    c.strokeStyle = '#ffedb7';
    c.lineWidth = 6;
    c.beginPath();
    c.roundRect(11, 11, 618, 234, 17);
    c.stroke();

    // Saw palmetto against the afternoon sun.
    c.fillStyle = '#ffc453';
    c.beginPath();
    c.arc(129, 98, 56, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#16483e';
    c.fillRect(52, 132, 148, 30);
    c.fillStyle = '#fff3cd';
    c.save();
    c.translate(110, 169);
    for (let i = -5; i <= 5; i++) {
      c.save();
      c.rotate(i * 0.29 - 0.11);
      const h = 87 - i * i * 1.02;
      c.beginPath();
      c.moveTo(0, 5);
      c.lineTo(-7, -h * 0.55);
      c.lineTo(0, -h);
      c.lineTo(7, -h * 0.55);
      c.fill();
      c.restore();
    }
    c.restore();
    c.beginPath();
    c.moveTo(104, 166);
    c.lineTo(114, 166);
    c.lineTo(125, 204);
    c.lineTo(115, 204);
    c.fill();
    c.beginPath();
    c.ellipse(118, 205, 64, 5, 0, 0, Math.PI * 2);
    c.fill();

    c.textAlign = 'center';
    c.font = '800 68px Nunito, sans-serif';
    c.fillText('Florida Scrub', 404, 123, 398);
    c.fillStyle = '#ffdc81';
    c.font = '900 45px Nunito, sans-serif';
    c.fillText('P R E S E R V E', 404, 187);
  });
  map.anisotropy = 4;
  return map;
}

/** A pair of sawn rails follows the slope between successive posts. No low wire or mesh. */
function rails(s: Shapes, rng: Rng, start: number, span: number, y: number, next: number) {
  const run = Math.hypot(span, next - y);
  const pitch = Math.atan2(next - y, span);
  for (const height of railHeights) {
    const center = y + height + (next - y) / 2;
    s.paint('wood').box(pick(rng, pine), [start + span / 2, center, 0], [run - 0.12, 0.156, 0.103], 0.014, [0, 0, pitch], 1);
    s.paint();
    // Tapered streaks of darker grain on the inward face.
    for (let i = 0; i < 6; i++) {
      const x = 0.17 + rng() * (span - 1.23);
      const v = height + (rng() - 0.5) * 0.105;
      const point = (u: number, dy: number): Point => [start + u, y + v + ((next - y) * u) / span + dy, 0.054];
      s.face(point(x, 0), point(x + 0.27, -0.012), point(x + 0.38 + rng() * 0.56, 0.003), 0x927356);
    }
  }
}

function post(s: Shapes, rng: Rng, x: number, y: number, blaze: boolean) {
  const h = markerHeight + 0.08 + rng() * 0.08;
  s.paint('bark').box(0xaf8965, [x, y + h / 2 - 0.12, 0], [0.236, h + 0.24, 0.236], 0.021, [0, 0, 0], 1);
  s.paint('rings').box(0xdbc099, [x, y + h, 0], [0.218, 0.024, 0.218]);
  s.paint();
  for (const height of railHeights) {
    s.rod(0x534e41, [x, y + height, 0.114], [x, y + height, 0.131], 0.032, 0.026, 8);
  }
  if (blaze) {
    s.box(0x21635a, [x, y + markerHeight, 0], [0.24, 0.117, 0.24]);
    s.box(0xf7b738, [x, y + markerHeight + 0.01, 0], [0.244, 0.045, 0.244]);
  }
}

/** Each run has a local X axis along the rails and +Z facing the playable scrub. */
export function preserveBoundary(scene: T.Scene, lite: boolean, signMap: T.Texture = preserveSign(), day = 1) {
  const rng = mulberry32(2761);
  const timber = mulberry32(461);
  const footprint = new T.Box3();
  const corner = new T.Vector3();
  const frustum = new T.Frustum();
  const projection = new T.Matrix4();
  const plaque = new T.PlaneGeometry(1.91, 0.764);
  const w = MAP_W - inset, h = MAP_H - inset;
  const runs = [
    [inset, inset, 1, 0, 16],
    [w, inset, 0, 1, 12],
    [w, h, -1, 0, 16],
    [inset, h, 0, -1, 12],
  ].map(([x, z, dx, dz, count]) => {
    const edge = group(scene, x, 0, z);
    edge.rotation.y = Math.atan2(-dz, dx);
    const span = ((dx ? MAP_W : MAP_H) - 2 * inset) / count;
    const at = (u: number, v = 0): Point => [u, elevation(x + dx * u - dz * v, z + dz * u + dx * v), v];
    const wood = new Shapes(), plants = new Shapes();
    const signs = new T.MeshLambertMaterial({ map: signMap });
    for (let i = 0; i < count; i++) {
      const u = i * span, y = at(u)[1];
      const marked = count === 16 ? i === 3 || i === 8 || i === 13 : i === 3 || i === 9;
      post(wood, timber, u, y, !marked && i % 2 === 0);
      rails(wood, timber, u, span, y, at(u + span)[1]);
      if (marked) {
        wood.box(0x143e33, [u, y + markerHeight, 0.17], [1.97, 0.82, 0.111], 0.052, [0, 0, 0], 2);
        const sign = new T.Mesh(plaque, signs);
        sign.position.set(u, y + markerHeight, signFace);
        edge.add(sign);
      }

      // Beggarticks at the trail edge and an occasional taller spray of goldenrod.
      for (let j = 0; j < (lite ? 4 : 7); j++) {
        const p = at(u + rng() * 0.93 - 0.45, rng() * 0.68 - 0.44);
        tuft(plants, rng, p, 0.18 + rng() * 0.28, j % 4 === 1, 10);
        if (j < 2 && i % 3) {
          const tall = !j && i % 4 === 1;
          const kind = tall ? 'goldenrod' : 'bidens';
          const stage = flowerStage(kind, day, Math.floor(x + dx * u), Math.floor(z + dz * u), j);
          wildflower(plants, kind, p, (tall ? 0.57 : 0.31) + rng() * 0.16, rng() * tau, false, stage);
        }
      }
    }

    // Let the saw palmettos spill around each corner. Put tall pines beyond
    // the furthest camera orbit, even in portrait view.
    const length = span * count;
    for (let i = 0; i < count + 4; i++) {
      const u = (i - 2) * span;
      for (let j = 0; j < (lite ? 13 : 22); j++) {
        const p = at(u + rng() * span, -0.51 - rng() * 17);
        tuft(plants, rng, p, 0.25 + rng() * 0.72, j % 5 === 0, 8);
      }
      for (let j = 0; j < (lite ? 1 : 2); j++) {
        const p = at(u + rng() * span, -2.8 - j * 6 - rng() * 6);
        palmetto(plants, rng, p, 0.43 + rng() * 0.5, true, j === 0 ? phaseAt('palmetto', day, i) : undefined);
      }
    }
    for (let i = 0; i < (lite ? 9 : 13); i++) {
      const p = at(rng() * (length + 36) - 18, -13 - rng() * 11);
      const phase = phaseAt('pine', day, i);
      sandPine(plants, rng, p, 4.3 + rng() * 5.4, phase, true);
      if (i % 3 === 1) {
        sandPine(plants, rng, at(p[0] + 2.61, p[2] - 2.44), 4.8 + rng() * 2.8, phase, true);
      }
    }

    const fence = wood.mesh();
    fence.material.side = T.FrontSide;
    const verge = plants.mesh(0, false);
    edge.add(fence, verge);
    // A strip’s bounding sphere extends far across the field. Use its tight box instead.
    edge.updateMatrixWorld();
    const bounds = new T.Box3().setFromObject(verge);

    // The camera orbits outside the field. Fade only a run crossing its sightline
    // to the bot, leaving both adjoining runs visible when looking along the rails.
    const distance = (p: T.Vector3) => dx * (p.z - z) - dz * (p.x - x);
    const cross = new T.Vector3();
    return (bot: T.Vector3, camera: T.Vector3) => {
      verge.visible = footprint.intersectsBox(bounds) && frustum.intersectsBox(bounds);
      // Trace from the nearest wheel to the eye. Plaques stand proud of the posts.
      cross.set(bot.x + dz * 0.32, bot.y, bot.z - dx * 0.32);
      const a = distance(cross) - signFace, b = distance(camera) - signFace;
      let opacity = 1;
      if (b < 0 && a > 0) {
        cross.lerp(camera, a / (a - b));
        const clearance = cross.y - elevation(cross.x, cross.z);
        opacity = T.MathUtils.smoothstep(clearance, 1.52, 2.1);
      }
      if (fence.material.opacity === opacity) return;
      const fading = opacity < 1;
      for (const mat of [fence.material, signs]) {
        mat.opacity = opacity;
        mat.colorWrite = opacity > 0;
        mat.depthWrite = !fading;
        if (mat.transparent !== fading) {
          mat.transparent = fading;
          mat.needsUpdate = true;
        }
      }
    };
  });
  return (bot: T.Vector3, camera: T.PerspectiveCamera) => {
    // Bound the camera's footprint just below the lowest sand. In overhead
    // views this skips the strips beyond the visible ground.
    footprint.makeEmpty().expandByPoint(camera.position);
    for (let x = -1; x <= 1; x += 2) for (let y = -1; y <= 1; y += 2) {
      corner.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize();
      const t = corner.y < 0 ? (camera.position.y + 1) / -corner.y : camera.far;
      footprint.expandByPoint(corner.multiplyScalar(Math.min(t, camera.far)).add(camera.position));
    }
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const update of runs) update(bot, camera.position);
  };
}
