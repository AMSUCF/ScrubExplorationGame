import * as T from 'three';
import { StationKind } from '../data/map';
import { HazardId } from '../data/species';
import { Shapes, Point, tau, polar } from './shapes';

const cream = 0xffecc2,
  teal = 0x27907b,
  dark = 0x27473f,
  oak = 0x915331,
  trim = 0xffaf46;
export function pod(level = 0) {
  const s = new Shapes();
  const profile: T.Vector2[] = [];
  for (let i = 0; i <= 20; i++) {
    const angle = (i * Math.PI) / 40;
    profile.push(new T.Vector2(1.61 * Math.cos(angle), 0.55 + 1.81 * Math.sin(angle)));
  }
  profile.unshift(new T.Vector2(1.51, 0.028));
  s.add(new T.LatheGeometry(profile, 48), cream);
  s.rod(teal, [0, 0.08, 0], [0, 0.36, 0], 1.57, 1.627, 48);
  s.rod(0x3a7561, [0, 0.037, 0], [0, 0.121, 0], 1.57, 1.587, 48);
  s.rod(0x53c5a6, [0, 0.345, 0], [0, 0.403, 0], 1.626, 1.628, 48);
  s.rod(teal, [0, 2.09, 0], [0, 2.29, 0], 0.87, 0.668, 36);
  s.rod(0x55b898, [0, 2.27, 0], [0, 2.36, 0], 0.677, 0.454, 36);
  s.rod(dark, [0, 2.36, 0], [0, 2.52, 0], 0.21, 0.16, 16);
  s.rod(0x424237, [0, 2.37, 0], [0, 2.956, 0], 0.049, 0.037);
  s.ball(0xff7049, [0, 2.97, 0], [0.167, 0.179, 0.167], undefined, 20);
  s.ball(0xffe7a3, [-0.065, 3.04, 0.123], [0.033, 0.04, 0.031]);
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5 + Math.PI / 5;
    const center: Point = [0, 1.115, 0];
    s.rod(0x97552b, polar(center, a, 1.27), polar(center, a, 1.62), 0.426, 0.369, 28);
    s.rod(0xffbd5e, polar(center, a, 1.61), polar(center, a, 1.63), 0.341, 0.341, 28);
    s.ring(cream, polar(center, a, 1.644), 0.37, 0.047, [0, a, 0]);
    s.ring(oak, polar(center, a, 1.639), 0.315, 0.025, [0, a, 0]);
    s.box(oak, polar(center, a, 1.65), [0.036, 0.63, 0.04], 0, [0, a, 0]);
    s.box(oak, polar(center, a, 1.65), [0.63, 0.036, 0.04], 0, [0, a, 0]);
  }
  const arch = (color: number, z: number, r: number) => {
    s.box(color, [0, 0.526, z - 0.2], [r * 2, 0.93, 0.4]);
    s.rod(color, [0, 0.989, z - 0.42], [0, 0.989, z], r, r, 36);
  };
  arch(teal, 1.655, 0.62);
  arch(0xf9bc6d, 1.69, 0.544);
  arch(oak, 1.717, 0.504);
  arch(0x412f26, 1.73, 0.43);
  arch(0xffb840, 1.735, 0.367);
  arch(0xffeb88, 1.74, 0.331);
  s.box(0xb56f3a, [-0.383, 0.715, 1.829], [0.195, 1.031, 0.062], 0.021, [0, -0.647, 0]);
  s.ball(trim, [-0.314, 0.651, 1.943], [0.046, 0.046, 0.057]);
  for (let i = 0; i < 3; i++) {
    s.box(oak, [0, 0.249 - i * 0.097, 1.74 + i * 0.165], [1.31 + i * 0.05, 0.12, 0.36], 0.025);
    s.box(0xe59a52, [0, 0.298 - i * 0.096, 1.765 + i * 0.165], [1.34 + i * 0.05, 0.06, 0.36], 0.023);
  }
  for (let i = 0; i < level; i++) {
    const x = (i === 0 ? -1 : 1) * 1.54;
    s.rod(teal, [x, 0.03, 0], [x, 0.98, 0], 0.692, 0.663, 16);
    s.ball(0x97e4d1, [x, 0.949, 0], [0.648, 0.65, 0.648]);
    for (let j = 0; j < 8; j++) s.rod(cream, [x, 1.601, 0], polar([x, 0.98, 0], j * 0.785, 0.67), 0.048);
  }
  const m = s.mesh(0.056);
  m.scale.z = 0.74;
  return m;
}

export function station(kind: StationKind, level: number) {
  if (kind === 'pod') return pod(level);
  const s = new Shapes();
  if (kind === 'pad') {
    s.rod(oak, [0, 0, 0], [0, 0.183, 0], 0.794, 0.794, 20);
    s.rod(0xeeae67, [0, 0.173, 0], [0, 0.203, 0], 0.799, 0.799, 20);
    for (let i = -2; i <= 2; i++) s.box(oak, [0, 0.205, i * 0.26], [Math.sqrt(0.61 - (i * 0.26) ** 2) * 2, 0.004, 0.012]);
    for (const x of [-0.41, 0.41]) s.rod(oak, [x, 0, -0.443], [x, 1.296, -0.443], 0.062);
    s.box(0xad642e, [0, 1, -0.426], [1.11, 0.634, 0.129], 0.062);
    s.box(cream, [0, 1, -0.368], [1.016, 0.536, 0.09], 0.052);
    s.ball(oak, [0, 0.938, -0.32], [0.132, 0.107, 0.019]);
    for (let j = 0; j < 4; j++)
      s.ball(oak, [(j - 1.5) * 0.104, 1.109 - Math.abs(j - 1.5) * 0.039, -0.292], [0.043, 0.056, 0.018]);
  } else {
    s.box(0x5fa340, [0, 0.55, 0], [1.152, 1.08, 1.055], 0.162);
    s.box(dark, [0, 1.072, 0], [1.26, 0.176, 1.146], 0.058);
    s.box(0x7fbb42, [0, 1.161, -0.39], [1.255, 0.118, 0.797], 0.043, [-0.57, 0, 0]);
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
  s.box(0xffbd6b, [0, 0.474, 0.19], [0.791, 0.54, 0.508], 0.058);
  s.box(teal, [0, 0.702, 0.19], [0.827, 0.093, 0.544], 0.04);
  s.box(dark, [0, 0.759, 0.19], [0.255, 0.079, 0.069], 0.019);
  for (let i = -2; i <= 2; i++) s.box(oak, [i * 0.128, 0.465, 0.445], [0.045, 0.203, 0.021], 0.007);
  return s.mesh();
}

export function debris(kind: HazardId | 'burrow', hp: number) {
  const s = new Shapes();
  switch (kind) {
    case 'fence':
      // Old, sagging wire matches the removable hazard in the guide and recycler.
      s.box(0x865139, [0, 0.46, 0], [0.14, 1.11, 0.146], 0.014, [-0.047, 0, 0.1]);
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
      s.ring(0x28333a, [0, 0.158, 0], 0.384, 0.131, [1.57, 0, 0]);
      for (let i = 0; i < 27; i++)
        s.box(0x454749, polar([0, 0.158, 0], (i * tau) / 27, 0.491), [0.071, 0.175, 0.049], 0, [0, (i * tau) / 27, 0.23]);
      break;
    case 'burrow':
      s.ball(0xdeaf69, [0, -0.057, 0], [1.1, 0.437, 0.803]);
      s.ball(0x392b25, [0, 0.022, 0.338], [0.619, 0.276, 0.451]);
      s.ball(0x241b16, [0, 0.015, 0.409], [0.508, 0.241, 0.436]);
      break;
    case 'balloon':
      s.ball(0xed4666, [0, 0.432, 0], [0.228, 0.256, 0.226]);
      s.rod(cream, [0, 0.22, 0], [0, 0, 0.237], 0.012);
      break;
    case 'plastic':
      s.box(0xccf0fd, [0, 0.094, 0], [0.582, 0.133, 0.418], 0.06, [0, 0.128, 0.083]);
      s.ring(0x89b5d0, [0.313, 0.121, 0], 0.103, 0.043, [1.558, 0, 0]);
      break;
    case 'can':
      s.rod(0xa6c1cc, [0, 0, 0], [0, 0.399, 0], 0.173, 0.167, 16);
      s.rod(0xe54432, [0, 0.055, 0], [0, 0.342, 0], 0.178, 0.178, 16);
      s.ring(dark, [0, 0.401, 0.052], 0.05, 0.015, [1.57, 0, 0]);
      break;
    default:
      s.rod(0x08867d, [-0.251, 0.107, 0], [0.146, 0.108, 0], 0.129, 0.122, 12);
      s.rod(0x48b5a4, [0.142, 0.109, 0], [0.243, 0.102, 0], 0.124, 0.052, 12);
      s.rod(0x137662, [0.241, 0.107, 0], [0.394, 0.107, 0], 0.051);
      s.rod(cream, [-0.163, 0.109, 0], [0.061, 0.109, 0], 0.134, 0.131, 12);
      s.rod(0xdd5846, [0.37, 0.107, 0], [0.419, 0.107, 0], 0.071);
  }
  return s.mesh(0.075);
}
