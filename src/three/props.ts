import * as T from 'three';
import { StationKind } from '../data/map';
import { HazardId } from '../data/species';
import { flowerStage } from '../data/wildflowers';
import { wildflower } from './wildflowers';
import { Shapes, Point, tau, polar } from './shapes';

const cream = 0xffecc2,
  teal = 0x27907b,
  dark = 0x27473f,
  oak = 0x915331,
  trim = 0xffaf46;

const podDepth = 0.74;
const wingOffset = 1.54;

/** Project each oval section across the view. A side room only blocks the
 * player on its own side, and the camera can see over it from above. */
export function podObstructs(level: number, dx: number, dz: number, yaw: number, slope: number) {
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const across = Math.hypot(cos, podDepth * sin);
  const blocks = (x: number, width: number, height: number) => {
    const near = x * sin + dz * cos;
    const lateral = Math.abs(x * cos - dz * sin);
    return near > 0.12 && lateral < width * across + 0.39 && near * slope < height - 0.36;
  };
  return blocks(dx, 1.72, 2.64)
    || (level >= 1 && blocks(dx - wingOffset, 0.71, 1.61))
    || (level >= 2 && blocks(dx + wingOffset, 0.71, 1.61));
}

/** Three staggered rows of curved shingles echo the cup of a scrub oak acorn.
 * Each shingle has a bowed center, a rounded tip and a rolled, gold-edged lip. */
export function acornRoof(s: Shapes, awake: boolean) {
  const rows = [
    { count: 16, y: 1.72, radius: 1.68, top: 2.17, inner: 0.81, lean: 0.07 },
    { count: 13, y: 2.048, radius: 1.31, top: 2.396, inner: 0.475, lean: -0.042 },
    { count: 9, y: 2.38, radius: 0.92, top: 2.567, inner: 0.19, lean: 0.12 },
  ];
  const tints = [0x2c9d83, 0x3eb692, 0x30997c, 0x57b795, 0x3aa28c];
  for (const [tier, row] of rows.entries()) {
    const { count, y, radius, top, inner, lean } = row;
    const center: Point = [0, y, 0];
    // The soffit seals the shadow under the overlapping scales.
    s.paint().rod(0x17594e, [0, y - 0.013, 0], [0, top - 0.006, 0], radius - 0.097, inner, 40);
    for (let i = 0; i < count; i++) {
      const a = (i + tier * 0.51) * tau / count;
      const tint = tints[(i + tier * 2) % tints.length];
      const point = (u: number, v: number): Point => {
        const bow = Math.sin(Math.PI * u);
        const angle = a + (u - 0.5) * tau / count + v * lean;
        const r = inner + (radius - inner) * v + (bow - 0.6) * 0.107 * v;
        const rise = 0.043 * bow * Math.sin(Math.PI * v) - v * v * (0.028 + 0.06 * bow);
        return polar(center, angle, r, (top - y) * (1 - v) + rise + 0.018 * Math.sin(3 * a) * v);
      };
      for (let j = 0; j < 4; j++) {
        const l = j / 4, r = (j + 1) / 4;
        const edge = (u: number) => u === 0 || u === 1 ? 0.54 : u === 0.5 ? 1.19 : 1;
        s.paint('shingle');
        for (const [t, b] of [[0, 0.53], [0.53, 0.93], [0.93, 1]]) {
          const light = (u: number, v: number) => edge(u) * (0.56 + 0.56 * v);
          const color = b < 1 ? tint : tier ? 0x8bdbab : 0xffc261;
          s.face(point(l,t), point(l,b), point(r,t), color, [light(l,t), light(l,b), light(r,t)], [l,1-t,l,1-b,r,1-t]);
          s.face(point(r,t), point(l,b), point(r,b), color, [light(r,t), light(l,b), light(r,b)], [r,1-t,l,1-b,r,1-b]);
        }
        const left = point(l, 1), right = point(r, 1);
        const lower = (p: Point): Point => [p[0] * 0.89, p[1] - 0.031, p[2] * 0.89];
        s.paint().face(left, lower(left), right, dark);
        s.face(right, lower(left), lower(right), dark);
      }
    }
  }
  // A slightly crooked stem with an amber signal lamp and a pair of new leaves.
  s.rod(0xf8ae43, [0, 2.51, 0], [0, 2.59, 0], 0.298, 0.215, 18);
  s.rod(dark, [0, 2.583, 0], [-0.082, 2.735, 0], 0.164, 0.105, 14);
  s.rod(dark, [-0.082, 2.716, 0], [0.061, 2.978, 0], 0.091, 0.044);
  s.rod(trim, [0.016, 2.861, 0], [0.062, 2.946, 0], 0.118, 0.138, 16);
  s.ball(awake ? 0xff6d31 : 0x517672, [0.088, 3.03, 0], [0.177, 0.181, 0.177], undefined, 22);
  s.ball(0xfff2b4, [0.04, 3.102, 0.154], [0.036, 0.046, 0.02]);
  for (const dir of [-1, 1]) {
    const tip: Point = [dir * 0.433 - 0.066, 2.833, 0.02];
    s.ball(dir < 0 ? 0x85b938 : 0xbadc54, [dir * 0.26 - 0.066, 2.77, 0], [0.25, 0.088, 0.115], [0, 0, dir * 0.39], 12);
    s.rod(0xe4ed87, [-0.064, 2.665, 0.047], tip, 0.022, 0.004);
  }
}

export function pod(level = 0, awake = true, day?: number) {
  const s = new Shapes();
  const profile: T.Vector2[] = [];
  for (let i = 0; i <= 20; i++) {
    const angle = (i * Math.PI) / 40;
    profile.push(new T.Vector2(1.61 * Math.cos(angle), 0.55 + 1.81 * Math.sin(angle)));
  }
  profile.unshift(new T.Vector2(1.51, 0.028));
  s.paint('enamel').add(new T.LatheGeometry(profile, 48), 0xffedc0);
  s.paint('wood');
  s.rod(teal, [0, 0.08, 0], [0, 0.36, 0], 1.57, 1.627, 48);
  s.rod(0x3a7561, [0, 0.037, 0], [0, 0.121, 0], 1.57, 1.587, 48);
  s.rod(0x53c5a6, [0, 0.345, 0], [0, 0.403, 0], 1.626, 1.628, 48);
  s.paint().rod(trim, [0, 0.196, 0], [0, 0.234, 0], 1.613, 1.617, 48);
  acornRoof(s, awake);
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5 + Math.PI / 5;
    const center: Point = [0, 1.115, 0];
    s.paint('wood').rod(0x97552b, polar(center, a, 1.27), polar(center, a, 1.62), 0.426, 0.369, 28);
    s.paint('glass').rod(awake ? 0xffce72 : 0x467775, polar(center, a, 1.61), polar(center, a, 1.63), 0.341, 0.341, 28);
    s.paint().ring(0xffc75e, polar(center, a, 1.644), 0.37, 0.047, [0, a, 0]);
    s.ring(oak, polar(center, a, 1.639), 0.315, 0.025, [0, a, 0]);
    s.box(oak, polar(center, a, 1.65), [0.036, 0.63, 0.04], 0, [0, a, 0]);
    s.box(oak, polar(center, a, 1.65), [0.63, 0.036, 0.04], 0, [0, a, 0]);
    // A little herb box sits under each porthole.
    const box: Point = [0, 0.659, 0];
    s.paint('wood').box(0xbb6330, polar(box, a, 1.59), [0.81, 0.187, 0.326], 0.04, [0, a, 0], 1);
    s.box(0xffaa50, polar(box, a, 1.606, 0.065), [0.86, 0.071, 0.357], 0.03, [0, a, 0], 1);
    s.paint();
    for (let j = -2; j <= 2; j++) {
      const sprig = polar(box, a + j * 0.085, 1.689, 0.14);
      s.ball(j % 2 ? 0x689730 : 0x8bb934, sprig, [0.065, 0.128, 0.069], [0.38, a, j * -0.34], 6);
      if (j % 2) {
        const stage = day === undefined ? 'bloom' : flowerStage('bidens', day, 28, 33, i * 2 + (j > 0 ? 1 : 0));
        wildflower(s, 'bidens', polar(sprig, a, 0.023, -0.04), j > 0 ? 0.235 : 0.206, a + j * 0.6, false, stage);
      }
    }
  }
  const arch = (color: number, z: number, r: number) => {
    s.box(color, [0, 0.526, z - 0.2], [r * 2, 0.93, 0.4]);
    s.rod(color, [0, 0.989, z - 0.42], [0, 0.989, z], r, r, 36);
  };
  arch(0x155f55, 1.655, 0.62);
  arch(0xffb857, 1.69, 0.551);
  arch(oak, 1.713, 0.493);
  arch(0x422e27, 1.735, 0.446);
  // Staggered cedar boards follow the arch.
  for (let j = -3; j <= 3; j++) {
    const x = j * 0.118;
    const h = 0.72 + Math.sqrt(0.43 ** 2 - x ** 2);
    s.paint('bark').box(j % 2 ? 0xde783f : 0xf08d4a, [x, 0.27 + h / 2, 1.739], [0.116, h, 0.063], 0.016, [0, 0, 0], 1);
  }
  s.paint().ring(0x964d29, [0, 1.09, 1.773], 0.231, 0.041);
  s.ring(0xffd473, [0, 1.09, 1.801], 0.227, 0.029);
  s.paint('glass').rod(awake ? 0xffec9c : 0x6eada5, [0, 1.09, 1.767], [0, 1.09, 1.806], 0.211, 0.212, 24);
  s.paint().rod(dark, [0, 0.895, 1.815], [0, 1.077, 1.815], 0.017);
  for (const side of [-1, 1])
    s.ball(teal, [side * 0.079, 1.09 + side * 0.016, 1.817], [0.048, 0.098, 0.018], [0, 0, -side * 0.86], 10);
  for (const y of [0.527, 1.02]) {
    s.box(dark, [-0.391, y, 1.797], [0.226, 0.088, 0.063], 0.029, undefined, 1);
    s.ball(trim, [-0.34, y, 1.832], [0.023, 0.023, 0.015], undefined, 8);
  }
  s.rod(dark, [0.283, 0.716, 1.756], [0.283, 0.716, 1.811], 0.095, 0.084, 14);
  s.ball(0xffcc51, [0.283, 0.716, 1.869], [0.078, 0.078, 0.091], undefined, 14);
  s.paint('wood');
  for (let i = 0; i < 3; i++) {
    s.box(oak, [0, 0.249 - i * 0.097, 1.74 + i * 0.165], [1.31 + i * 0.05, 0.12, 0.36], 0.025);
    s.box(0xe59a52, [0, 0.298 - i * 0.096, 1.765 + i * 0.165], [1.34 + i * 0.05, 0.06, 0.36], 0.023);
  }
  s.paint('check').box(0xf87540, [0, 0.338, 1.912], [0.817, 0.022, 0.242], 0.011, undefined, 1);
  s.paint();
  for (let i = 0; i < level; i++) {
    const x = (i === 0 ? -1 : 1) * wingOffset;
    s.rod(teal, [x, 0.03, 0], [x, 0.98, 0], 0.692, 0.663, 16);
    s.paint('glass').ball(0x97e4d1, [x, 0.949, 0], [0.648, 0.65, 0.648], undefined, 18);
    s.paint().rod(trim, [x, 0.895, 0], [x, 0.987, 0], 0.711, 0.71, 20);
    s.rod(0x53c5a6, [x, 0.157, 0], [x, 0.29, 0], 0.698, 0.699, 20);
    for (let j = 0; j < 8; j++) {
      const rib = (a: number) => polar([x, 0.949, 0], j * tau / 8, 0.661 * Math.sin(a), 0.661 * Math.cos(a));
      for (let k = 0; k < 5; k++) s.rod(cream, rib(k * 0.31), rib((k + 1) * 0.31), 0.033, 0.035, 5);
    }
    s.ball(trim, [x, 1.594, 0], [0.114, 0.066, 0.114]);
  }
  const m = s.mesh(0.037);
  m.scale.z = podDepth;
  return m;
}

export function station(kind: StationKind, level: number, day?: number) {
  if (kind === 'pod') return pod(level, true, day);
  const s = new Shapes();
  if (kind === 'pad') {
    s.paint('wood').rod(oak, [0, 0, 0], [0, 0.183, 0], 0.794, 0.794, 20);
    s.rod(0xeeae67, [0, 0.173, 0], [0, 0.203, 0], 0.799, 0.799, 20);
    for (let i = -2; i <= 2; i++) s.box(oak, [0, 0.205, i * 0.26], [Math.sqrt(0.61 - (i * 0.26) ** 2) * 2, 0.004, 0.012]);
    s.paint().ring(teal, [0, 0.13, 0], 0.783, 0.046, [1.57, 0, 0]);
    for (let j = 0; j < 10; j++)
      s.ball(0x764331, polar([0, 0.206, 0], j * tau / 10, 0.721), [0.031, 0.014, 0.031], undefined, 7);
    for (const x of [-0.41, 0.41]) {
      s.paint('bark').rod(oak, [x, 0, -0.443], [x, 1.358, -0.443], 0.072);
      s.paint().ball(trim, [x, 1.364, -0.443], [0.088, 0.058, 0.088]);
      s.rod(teal, [x, 0.206, -0.443], [x, 0.351, -0.443], 0.083);
      s.ball(trim, [x, 1, -0.321], [0.054, 0.054, 0.024]);
    }
    s.paint('wood');
    s.box(0xad642e, [0, 1, -0.426], [1.11, 0.634, 0.129], 0.062);
    s.paint().box(cream, [0, 1, -0.368], [1.016, 0.536, 0.09], 0.052);
    s.ball(oak, [0, 0.938, -0.32], [0.132, 0.107, 0.019]);
    for (let j = 0; j < 4; j++)
      s.ball(oak, [(j - 1.5) * 0.104, 1.109 - Math.abs(j - 1.5) * 0.039, -0.311], [0.043, 0.056, 0.018]);
  } else {
    s.paint('enamel').box(0x6fb34f, [0, 0.55, 0], [1.152, 1.08, 1.055], 0.162);
    s.paint().box(0xffc55e, [0, 0.981, 0], [1.182, 0.075, 1.085], 0.035, undefined, 1);
    s.box(dark, [0, 1.072, 0], [1.26, 0.176, 1.146], 0.058);
    s.box(0x7fbb42, [0, 1.161, -0.39], [1.255, 0.118, 0.797], 0.043, [-0.57, 0, 0]);
    s.box(trim, [0, 1.361, -0.244], [0.446, 0.162, 0.093], 0.045, [-0.57, 0, 0]);
    for (const side of [-1, 1]) {
      s.ball(0xffc764, [side * 0.453, 0.735, 0.506], [0.047, 0.047, 0.032]);
      s.box(dark, [side * 0.419, 0.094, 0], [0.283, 0.153, 0.941], 0.07, undefined, 1);
      s.box(0x498748, [side * 0.562, 0.536, 0], [0.059, 0.523, 0.568], 0.029, undefined, 1);
      for (const h of [0.442, 0.536, 0.63])
        s.box(0x325c41, [side * 0.59, h, 0], [0.024, 0.046, 0.413]);
    }
    s.box(0x254335, [0, 0.259, 0.529], [0.71, 0.269, 0.031], 0.014);
    for (let i = 0; i < 3; i++) {
      const a = (i * tau) / 3,
        angle = a + 0.86;
      const v = (u: number): Point => [0.213 * Math.cos(u), 0.73 + 0.213 * Math.sin(u), 0.539];
      s.rod(cream, v(a), v(angle), 0.034);
      s.rod(cream, v(angle), v(angle + 0.66), 0.089, 0.001, 3);
    }
  }
  return s.mesh(0.031);
}

export function carrier() {
  const s = new Shapes();
  s.paint('wood').box(0xffbd6b, [0, 0.474, 0.19], [0.791, 0.54, 0.508], 0.058);
  s.paint().box(teal, [0, 0.702, 0.19], [0.827, 0.093, 0.544], 0.04);
  s.box(dark, [0, 0.759, 0.19], [0.255, 0.079, 0.069], 0.019);
  for (let i = -2; i <= 2; i++) s.box(oak, [i * 0.128, 0.465, 0.445], [0.045, 0.203, 0.021], 0.007);
  return s.mesh();
}

export function debris(kind: HazardId | 'burrow', hp: number) {
  const s = new Shapes();
  switch (kind) {
    case 'fence':
      // Old, sagging wire matches the removable hazard in the guide and recycler.
      s.paint('bark').box(0x865139, [0, 0.46, 0], [0.14, 1.11, 0.146], 0.014, [-0.047, 0, 0.1]);
      s.paint('cork');
      for (let i = 0; i < hp; i++) {
        const y = 0.32 + i * 0.41;
        const pin: Point = [0.081 - y * 0.1, y, 0];
        s.ring(0xa3532a, pin, 0.069, 0.024, [0, 0, 0]);
        for (const side of [-1, 1]) {
          const end: Point = [0.04, y - 0.113, side * 0.51];
          s.rod(0x633624, pin, end, 0.026, 0.025, 6);
          s.rod(0xb4552a, [0.05, y - 0.13, side * 0.18], [0.05, y + 0.024, side * 0.33], 0.027, 0.012, 5);
        }
      }
      break;
    case 'tire':
      s.paint('cloth').ring(0x28333a, [0, 0.158, 0], 0.384, 0.131, [1.57, 0, 0]);
      for (let i = 0; i < 27; i++)
        s.box(0x454749, polar([0, 0.158, 0], (i * tau) / 27, 0.491), [0.071, 0.175, 0.049], 0, [0, (i * tau) / 27, 0.23]);
      break;
    case 'burrow':
      s.paint('cork').ball(0xf4c785, [0, -0.057, 0], [1.1, 0.437, 0.803]);
      s.paint().ball(0x392b25, [0, 0.022, 0.338], [0.619, 0.276, 0.451]);
      s.ball(0x241b16, [0, 0.015, 0.409], [0.508, 0.241, 0.436]);
      break;
    case 'balloon':
      s.paint('enamel').ball(0xed4666, [0, 0.432, 0], [0.228, 0.256, 0.226], undefined, 14);
      s.paint().ball(0xffd6bd, [-0.105, 0.563, 0.161], [0.038, 0.063, 0.022], [-0.56, -0.43, -0.17]);
      s.rod(0xda3654, [0, 0.122, 0], [0, 0.193, 0], 0.069, 0.025);
      s.rod(cream, [0, 0.22, 0], [0, 0, 0.237], 0.012);
      break;
    case 'plastic':
      s.paint('glass').box(0xccf0fd, [0, 0.094, 0], [0.582, 0.133, 0.418], 0.06, [0, 0.128, 0.083]);
      s.ring(0x89b5d0, [0.313, 0.121, 0], 0.103, 0.043, [1.558, 0, 0]);
      break;
    case 'can':
      s.paint('enamel').rod(0xa6c1cc, [0, 0, 0], [0, 0.399, 0], 0.173, 0.167, 16);
      s.rod(0xe54432, [0, 0.055, 0], [0, 0.342, 0], 0.178, 0.178, 16);
      s.paint().ring(cream, [0, 0.266, 0], 0.175, 0.018, [1.57, 0, 0], undefined, 16);
      s.ring(0xffaf4a, [0, 0.106, 0], 0.175, 0.017, [1.57, 0, 0], undefined, 16);
      s.ring(dark, [0, 0.401, 0.052], 0.05, 0.015, [1.57, 0, 0]);
      break;
    default:
      s.paint('glass').rod(0x08867d, [-0.251, 0.107, 0], [0.146, 0.108, 0], 0.129, 0.122, 12);
      s.rod(0x48b5a4, [0.142, 0.109, 0], [0.243, 0.102, 0], 0.124, 0.052, 12);
      s.rod(0x137662, [0.241, 0.107, 0], [0.394, 0.107, 0], 0.051);
      s.paint().rod(cream, [-0.163, 0.109, 0], [0.061, 0.109, 0], 0.134, 0.131, 12);
      s.rod(0xdd5846, [0.37, 0.107, 0], [0.419, 0.107, 0], 0.071);
  }
  return s.mesh(0.075);
}
