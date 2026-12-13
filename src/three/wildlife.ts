import * as T from 'three';
import type { AnimalEntity } from '../systems/state';
import { Shapes, Point, group, tau } from './shapes';

type Species = AnimalEntity['species'];
const dark = 0x1e242c,
  ivory = 0xfff4d4;
function eye(s: Shapes, p: Point, r: number, side: number) {
  s.ball(dark, p, [r * 0.84, r, r], [0, 0, 0], 14);
  s.ball(0xffffff, [p[0] + side * r * 0.56, p[1] + r * 0.42, p[2] + r * 0.57], [r * 0.28, r * 0.28, r * 0.28]);
}

/** The shell has a low flared skirt, marginal scutes and nested, raised growth rings. */
function shell(s: Shapes) {
  const shape = (a: number, h: number): Point => [
    Math.sin(a) * 0.432 * Math.cos(h),
    0.271 + 0.416 * Math.sin(h),
    Math.cos(a) * 0.513 * Math.cos(h) - 0.067,
  ];
  // A domed carapace ends at the rim. Leave space for the feet under the flat plastron.
  const dome = new T.SphereGeometry(1, 28, 12, 0, tau, 0, Math.PI * 0.54);
  s.add(dome, 0x553527, [0, 0.275, -0.067], [0.431, 0.406, 0.511]);
  s.ball(0xc49457, [0, 0.158, -0.062], [0.377, 0.051, 0.472], undefined, 20);
  s.ball(0xc58643, [0, 0.233, -0.067], [0.448, 0.1, 0.537], [0, 0, 0], 24);
  const layers = [-0.137, 0.239, 0.863, 1.32, Math.PI / 2];
  for (let row = 0; row < 4; row++) {
    const count = [20, 10, 7, 1][row],
      step = tau / count;
    for (let i = 0; i < count; i++) {
      const a = i * step + row * 0.22,
        middle = (layers[row] + layers[row + 1]) / 2;
      const point = (ang: number, h: number, k: number): Point => {
        const p = shape(a + ang * k * step * 0.48, middle + (layers[row + 1] - layers[row]) * h * k * 0.485);
        const d = 1 + 0.042 * (1 - k) + 0.018 + (row === 0 ? 0.043 : 0);
        return [p[0] * d, (p[1] - 0.27) * d + 0.27, p[2] * d];
      };
      const corners = row === 3 ? 16 : 8;
      const path = (j: number, k: number) => {
        const a = (j * tau) / corners;
        if (row === 3) return shape(a, Math.PI / 2 - k * 0.249).map((v, n) => v + (n === 1 ? 0.018 : 0)) as Point;
        return point(Math.sin(a), Math.cos(a), k);
      };
      const colors = [0x96572c, 0x744126, 0x8e542d, 0x945327, 0xb87738];
      for (let j = 0; j < corners; j++) {
        const radii = [1, 0.93, 0.7, 0.635, 0.44, 0];
        for (let r = 0; r < 5; r++) {
          const k = radii[r],
            l = radii[r + 1];
          const color = r === 4 ? colors[(i + row) % colors.length] : [0xe3a557, 0x90572b, 0xae6b36, 0x794627][r];
          s.face(path(j, k), path(j + 1, k), path(j, l), color);
          if (l) s.face(path(j + 1, k), path(j + 1, l), path(j, l), color);
        }
      }
    }
  }
}

export function animal(parent: T.Object3D, kind: Species) {
  const root = group(parent),
    torso = group(root);
  const body = new Shapes(),
    head = new Shapes();
  const legs: T.Group[] = [];
  const feet = (p: Point, shape: Shapes) => {
    const pivot = group(root, ...p);
    pivot.add(shape.mesh());
    legs.push(pivot);
  };
  const neck = group(torso);
  let lowerBill: T.Mesh | undefined;
  const fur = kind === 'cat' ? 0xe48036 : 0xb8733f;
  const tail: T.Group[] = [];
  if (kind === 'tortoise') {
    shell(body);
    neck.position.set(0, 0.31, 0.388);
    head.ball(0xbc803f, [0, 0.035, 0.086], [0.139, 0.134, 0.199]);
    head.ball(0xe0a858, [0, 0.121, 0.203], [0.173, 0.16, 0.18], [0, 0, 0], 20);
    head.ball(0xffcf7a, [0, 0.057, 0.269], [0.155, 0.09, 0.139], [0, 0, 0], 16);
    head.ball(0xd3994c, [0, 0.128, 0.292], [0.149, 0.088, 0.13], [0, 0, 0], 18);
    for (const side of [-1, 1]) {
      eye(head, [side * 0.127, 0.165, 0.306], 0.044, side);
      head.ball(0x563626, [side * 0.042, 0.152, 0.414], [0.008, 0.011, 0.006]);
      for (let n = 0; n < 3; n++)
        head.ball(0x976035, [side * 0.166, 0.144 + n * 0.021, 0.172 + n * 0.032], [0.009, 0.012, 0.014]);
      for (const end of [-1, 1]) {
        const f = new Shapes();
        const front = end === 1;
        f.ball(0xb07439, [side * 0.063, -0.1, 0.017], [front ? 0.129 : 0.095, 0.152, 0.112], [0, 0, side * 0.4]);
        for (let j = 0; j < (front ? 5 : 4); j++) {
          f.ball(0xedc785, [side * (0.008 + 0.041 * j), -0.216, 0.112], [0.019, 0.021, front ? 0.068 : 0.045]);
        }
        for (let j = 0; j < 3; j++) {
          for (let k = 0; k < 3; k++)
            f.ball(
              [0xc88a40, 0xd79951, 0xb77839][(j + k) % 3],
              [side * (0.04 + 0.05 * j), -0.057 - 0.05 * k, 0.108 - 0.01 * Math.abs(j - 1)],
              [0.028, 0.027, 0.018],
            );
        }
        feet([side * 0.23, 0.244, end * 0.308 - 0.047], f);
      }
    }
  } else if (kind === 'jay') {
    const blue = 0x3379c9;
    body.ball(0xb6bcbd, [0, 0.324, -0.015], [0.154, 0.196, 0.254], [-0.54, 0, 0], 20);
    body.ball(0xebeddd, [0, 0.306, 0.062], [0.145, 0.157, 0.186], [-0.54, 0, 0], 20);
    neck.position.set(0, 0.495, 0.119);
    head.ball(blue, [0, 0.032, 0.01], [0.16, 0.154, 0.176], [0, 0, 0], 24);
    head.ball(0xf6f2dd, [0, -0.038, 0.068], [0.145, 0.102, 0.135], [0, 0, 0], 20);
    head.rod(dark, [0, 0.022, 0.15], [0, 0.006, 0.336], 0.048, 0.003, 12);
    const bill = new Shapes();
    bill.rod(0x39424d, [0, 0, 0], [0, 0, 0.149], 0.036, 0.004, 12);
    lowerBill = bill.mesh();
    lowerBill.scale.y = 0.59;
    lowerBill.position.set(0, -0.003, 0.17);
    neck.add(lowerBill);
    for (const side of [-1, 1]) {
      head.ball(0x244776, [side * 0.112, 0.017, 0.082], [0.046, 0.062, 0.101], [0, side * -0.31, 0], 16);
      head.ball(0x79b7ec, [side * 0.117, 0.078, 0.081], [0.036, 0.021, 0.077], [0, side * -0.35, 0], 16);
      eye(head, [side * 0.136, 0.035, 0.117], 0.033, side);
      body.ball(blue, [side * 0.132, 0.363, -0.056], [0.071, 0.118, 0.242], [-0.33, 0, side * -0.12], 16);
      for (let j = 0; j < 5; j++) {
        body.ball(
          [0x255393, 0x468cd5, 0x285f9a, blue, 0x5aa3e5][j],
          [side * (0.129 + Math.sin(j * 0.7) * 0.054), 0.318 + j * 0.022, -0.161],
          [0.026, 0.035, 0.216],
          [-0.24 - 0.048 * j, 0, 0],
          14,
        );
      }
      for (let j = 0; j < 3; j++)
        body.ball(
          j === 0 ? 0x5aa5e3 : blue,
          [side * 0.031 * j, 0.258, -0.394],
          [0.034, 0.022, 0.279],
          [-0.22, side * j * 0.043, 0],
          14,
        );
      const f = new Shapes();
      f.rod(dark, [0, 0, 0], [0, -0.153, 0.037], 0.013);
      for (let j = -1; j <= 1; j++) f.rod(dark, [0, -0.153, 0.037], [j * 0.043, -0.16, 0.12], 0.01, 0.005);
      f.rod(dark, [0, -0.153, 0.037], [0, -0.17, -0.043], 0.01, 0.004);
      feet([side * 0.053, 0.176, -0.012], f);
    }
  } else if (kind === 'mouse' || kind === 'cat') {
    const cat = kind === 'cat';
    body.ball(fur, [0, 0.32, -0.052], [0.185, 0.203, 0.33]);
    body.ball(ivory, [0, 0.263, 0.046], [0.171, 0.158, 0.241]);
    neck.position.set(0, 0.497, 0.215);
    head.ball(fur, [0, 0, 0], [0.206, 0.194, 0.18], [0, 0, 0], 16);
    head.ball(ivory, [0, -0.06, 0.131], [0.12, 0.09, cat ? 0.077 : 0.115]);
    head.ball(0xc55b5e, [0, -0.035, cat ? 0.205 : 0.244], [0.033, 0.023, 0.023]);
    for (const side of [-1, 1]) {
      eye(head, [side * 0.101, 0.023, 0.156], 0.041, side);
      if (cat) {
        head.rod(fur, [side * 0.117, 0.098, 0], [side * 0.171, 0.274, -0.023], 0.102, 0.009, 4);
        head.face([side * 0.066, 0.137, 0.065], [side * 0.167, 0.246, 0.002], [side * 0.18, 0.119, 0.057], 0xffaca0);
      } else {
        head.ball(fur, [side * 0.167, 0.139, 0], [0.112, 0.121, 0.054]);
        head.ball(0xf09984, [side * 0.167, 0.139, 0.029], [0.085, 0.091, 0.033]);
      }
      for (const end of [-1, 1]) {
        const f = new Shapes();
        f.ball(fur, [0, -0.063, 0], [0.058, 0.126, 0.058]);
        f.ball(ivory, [0, -0.18, 0.02], [0.062, 0.039, 0.078]);
        feet([side * 0.103, 0.218, end * 0.176], f);
      }
    }
    const tailColor = cat ? fur : 0xc48776;
    let p: Point = [0, 0.36, -0.262];
    for (let i = 1; i <= 9; i++) {
      const q: Point = [Math.sin(i * 0.4) * 0.121, 0.36 + (cat ? 0.054 : -0.033) * i, -0.262 - i * 0.057];
      body.rod(tailColor, p, q, cat ? 0.039 : 0.012);
      p = q;
    }
    if (!cat) root.scale.setScalar(0.53);
  } else {
    const snake = kind === 'indigo',
      iguana = kind === 'iguana',
      tegu = kind === 'tegu';
    const scales = snake ? 0x223655 : iguana ? 0x659940 : tegu ? 0x302f30 : 0x975d3d;
    const radius = snake ? 0.071 : iguana || tegu ? 0.119 : 0.075;
    neck.position.set(0, radius * 1.4, snake ? 0.78 : 0.52);
    if (snake) neck.scale.setScalar(1.23);
    head.ball(scales, [0, 0, 0.042], [radius * 1.14, radius * 0.82, radius * 1.49], undefined, 16);
    head.ball(
      snake || (!tegu && !iguana) ? 0xff8e3d : ivory,
      [0, -radius * 0.44, 0.058],
      [radius, radius * 0.47, radius * 1.43],
    );
    if (!snake && !tegu && !iguana) {
      head.ball(0xef5f22, [0, -0.065, -0.031], [0.024, 0.07, 0.069]);
      root.scale.setScalar(0.42);
    }
    for (const side of [-1, 1]) {
      eye(head, [side * radius * 0.85, radius * 0.24, 0.041 + radius * 0.66], radius * 0.228, side);
      if (iguana) head.ball(0xc2cc86, [side * radius, 0, -0.012], [0.018, 0.033, 0.033]);
      if (!snake)
        for (const end of [-1, 1]) {
          const f = new Shapes();
          f.rod(scales, [0, 0, 0], [side * 0.133, -0.05, -0.064], 0.042, 0.028);
          f.rod(scales, [side * 0.133, -0.05, -0.064], [side * 0.153, -0.116, 0.036], 0.032, 0.02);
          for (let j = -1; j <= 1; j++)
            f.rod(dark, [side * 0.153, -0.116, 0.036], [side * (0.157 + j * 0.035), -0.119, 0.097], 0.012, 0.003);
          feet([side * 0.079, 0.126, end * 0.24 + 0.055], f);
        }
    }
    let part = torso;
    for (let j = 0; j < 19; j++) {
      const r = radius * (snake ? Math.min(1, (20 - j) * 0.16) : Math.min(1, (19 - j) * 0.092));
      part = group(part, 0, j === 0 ? radius * 1.26 : snake ? 0 : -0.004, j === 0 ? (snake ? 0.75 : 0.475) : -0.101);
      const seg = new Shapes();
      seg.rod(!snake && j % 3 === 2 ? (tegu ? 0xe1cea8 : 0x516333) : scales, [0, 0, 0.05], [0, 0, -0.068], r, r * 0.98);
      if (snake) {
        // Rounded joints keep the dark body continuous through the bends of an S-curve.
        seg.ball(scales, [0, 0, -0.047], [r, r, r], undefined, 10);
        seg.ball(0x415b82, [0, r * 0.967, 0], [r * 0.23, r * 0.07, 0.06], undefined, 6);
      }
      if (iguana) seg.rod(0xbbc34b, [0, r * 0.82, 0], [0, r * 1.72, -0.045], 0.043, 0.002, 4);
      if (tegu)
        for (let i = 0; i < 6; i++)
          seg.ball(ivory, [Math.cos(i * 0.61) * r, Math.sin(i * 0.61) * r, 0], [0.013, 0.013, 0.013], undefined, 3);
      part.add(seg.mesh(snake ? 0.17 : 0.03));
      tail.push(part);
    }
  }
  if (!tail.length) torso.add(body.mesh(0.015));
  neck.add(head.mesh(0.03));
  function animate(t: number, moving: boolean) {
    const beat = t * (kind === 'tortoise' ? 4 : 12);
    neck.rotation.y = 0.16 * Math.sin(t * 1.65);
    neck.rotation.x = Math.sin(t * 2.4) * 0.085;
    torso.position.y = 0.008 * Math.sin(t * 3) + (moving && kind === 'jay' ? 0.15 * Math.abs(Math.sin(beat * 0.54)) : 0);
    legs.forEach((leg, i) => (leg.rotation.x = moving ? Math.sin(beat) * 0.43 * (i === 0 || i === 3 ? 1 : -1) : 0));
    tail.forEach(
      (seg, i) =>
        (seg.rotation.y = Math.sin(i * 0.65 - t * (moving ? 6 : 1.05)) * (kind === 'indigo' ? 0.4 : i < 6 ? 0.025 : 0.119)),
    );
  }
  // The guide and shelf use a resting pose without running the walking animation.
  if (tail.length) animate(1.46, false);
  return { root, neck, lowerBill, animate };
}
