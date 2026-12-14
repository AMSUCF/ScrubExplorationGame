import * as T from 'three';
import type { AnimalEntity } from '../systems/state';
import { Shapes, Point, group, tau } from './shapes';

type Species = AnimalEntity['species'];
const dark = 0x1e242c,
  ivory = 0xfff4d4;
function eye(s: Shapes, p: Point, r: number, side: number) {
  const offset = (x: number, y: number, z: number): Point => [p[0] + side * x * r, p[1] + y * r, p[2] + z * r];
  s.ball(0x4a332a, p, [r * 0.88, r, r], undefined, 14);
  s.ball(0x142331, offset(0.12, 0.075, 0.13), [r * 0.83, r * 0.93, r * 0.93], undefined, 14);
  s.ball(0xfffdf1, offset(0.58, 0.46, 0.71), [r * 0.285, r * 0.295, r * 0.282], undefined, 8);
  s.ball(0xbeebee, offset(0.67, -0.2, 0.78), [r * 0.121, r * 0.121, r * 0.121], undefined, 6);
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
  s.paint('enamel').add(dome, 0x553527, [0, 0.275, -0.067], [0.431, 0.406, 0.511]);
  s.ball(0xc49457, [0, 0.158, -0.062], [0.377, 0.051, 0.472], undefined, 20);
  s.ball(0xc58643, [0, 0.233, -0.067], [0.448, 0.1, 0.537], [0, 0, 0], 24);
  s.paint();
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
      const colors = [0xb26a34, 0x905130, 0xa35b36, 0xbe733a, 0xd08b42];
      for (let j = 0; j < corners; j++) {
        const radii = [1, 0.91, 0.75, 0.61, 0.52, 0];
        for (let r = 0; r < 5; r++) {
          const k = radii[r],
            l = radii[r + 1];
          const color = r === 4 ? colors[(i + row) % colors.length] : [0xe2a453, 0x74412e, 0xb46731, 0xeb9b44][r];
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
  const pupils = new Shapes();
  let eyeHeight = 0;
  const gaze = (at: Point, r: number, side: number) => {
    eyeHeight = at[1];
    eye(pupils, [at[0], 0, at[2]], r, side);
  };
  let lowerBill: T.Mesh | undefined;
  const fur = kind === 'cat' ? 0xe48036 : 0xb8733f;
  const tail: T.Group[] = [];
  if (kind === 'tortoise') {
    shell(body);
    neck.position.set(0, 0.31, 0.388);
    head.paint('scales');
    head.ball(0xbc803f, [0, 0.035, 0.086], [0.139, 0.134, 0.199]);
    head.ball(0xe0a858, [0, 0.121, 0.203], [0.173, 0.16, 0.18], [0, 0, 0], 20);
    head.paint('enamel').ball(0xffd58b, [0, 0.057, 0.269], [0.155, 0.09, 0.139], [0, 0, 0], 16);
    head.paint('scales').ball(0xe5a655, [0, 0.128, 0.292], [0.149, 0.088, 0.13], [0, 0, 0], 18);
    for (const side of [-1, 1]) {
      gaze([side * 0.127, 0.165, 0.306], 0.052, side);
      head.paint().ball(0xe18c51, [side * 0.153, 0.105, 0.252], [0.016, 0.023, 0.045]);
      const smile = (a: number): Point => [side * 0.147 * Math.sin(a), 0.086 + 0.019 * a * a, 0.29 + 0.119 * Math.cos(a)];
      for (let j = 0; j < 5; j++) head.rod(0x773f28, smile(j * 0.24), smile((j + 1) * 0.24), 0.005, 0.006, 5);
      head.ball(0x563626, [side * 0.042, 0.152, 0.414], [0.008, 0.011, 0.006]);
      for (let n = 0; n < 3; n++)
        head.ball(0x976035, [side * 0.166, 0.144 + n * 0.021, 0.172 + n * 0.032], [0.009, 0.012, 0.014]);
      for (const end of [-1, 1]) {
        const f = new Shapes();
        const front = end === 1;
        f.paint('scales').ball(0xc98a43, [side * 0.063, -0.1, 0.017], [front ? 0.129 : 0.095, 0.152, 0.112], [0, 0, side * 0.4]);
        f.paint().ball(0xb97539, [side * 0.087, -0.2, 0.058], [front ? 0.116 : 0.094, 0.043, 0.088], undefined, 10);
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
    const blue = 0x347eca;
    body.paint('feathers').ball(0xabb5bf, [0, 0.324, -0.015], [0.154, 0.196, 0.254], [-0.54, 0, 0], 20);
    body.paint('fur').ball(0xf1f4ec, [0, 0.306, 0.062], [0.145, 0.157, 0.186], [-0.54, 0, 0], 20);
    neck.position.set(0, 0.495, 0.119);
    head.paint('fur').ball(0x4088da, [0, 0.032, 0.01], [0.171, 0.159, 0.18], [0, 0, 0], 24);
    head.ball(0xf6f2dd, [0, -0.038, 0.068], [0.145, 0.102, 0.135], [0, 0, 0], 20);
    head.paint().rod(dark, [0, 0.022, 0.15], [0, 0.006, 0.336], 0.048, 0.003, 12);
    const bill = new Shapes();
    bill.rod(0x39424d, [0, 0, 0], [0, 0, 0.149], 0.036, 0.004, 12);
    lowerBill = bill.mesh();
    lowerBill.scale.y = 0.59;
    lowerBill.position.set(0, -0.003, 0.17);
    neck.add(lowerBill);
    for (const side of [-1, 1]) {
      head.ball(0x204270, [side * 0.119, 0.017, 0.082], [0.046, 0.062, 0.101], [0, side * -0.31, 0], 16);
      head.ball(0x98d1ff, [side * 0.125, 0.089, 0.08], [0.035, 0.02, 0.086], [0.122, side * -0.39, 0], 16);
      gaze([side * 0.14, 0.038, 0.119], 0.042, side);
      for (let j = 0; j < 3; j++) {
        // Short temple feathers leave the crown smooth and crestless.
        head.ball(j === 1 ? 0x5dabee : blue, [side * 0.147, 0.027 + j * 0.024, -0.055],
          [0.018, 0.024, 0.068], [-0.22, side * 0.17, 0], 8);
        body.ball(0xcdd6d4, [side * (0.096 - j * 0.023), 0.312 - j * 0.012, 0.207 + j * 0.012],
          [0.009, 0.025, 0.011], [0, 0, side * 0.36], 6);
      }
      body.paint('feathers').ball(0x3377cc, [side * 0.132, 0.363, -0.056], [0.079, 0.121, 0.241], [-0.33, 0, side * -0.12], 16);
      body.paint();
      for (let j = 0; j < 4; j++) {
        const angle = -0.23 - 0.049 * j;
        const x = side * (0.182 + Math.sin(j * 0.8) * 0.021);
        const y = 0.316 + j * 0.026;
        body.ball([0x255396, 0x408cdf, 0x336eb3, 0x528ddb][j],
          [x, y, -0.116], [0.015, 0.024, 0.129], [angle, side * 0.09, 0], 10);
        body.ball(0x87c5fa, [x + side * 0.012, y - 0.01, -0.164], [0.006, 0.007, 0.053], [angle, side * 0.108, 0], 8);
      }
      for (let j = 0; j < 3; j++)
        body.ball(j === 1 ? 0x549def : 0x6baee8, [side * 0.197, 0.348 + j * 0.031, -0.006 + j * 0.012],
          [0.017, 0.022, 0.047], [-0.6, 0, 0], 10);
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
    body.paint('fur').ball(fur, [0, 0.32, -0.052], [0.185, 0.203, 0.33]);
    body.ball(ivory, [0, 0.263, 0.046], [0.171, 0.158, 0.241]);
    neck.position.set(0, 0.497, 0.215);
    head.paint('fur').ball(fur, [0, 0, 0], [0.206, 0.194, 0.18], [0, 0, 0], 16);
    head.ball(ivory, [0, -0.06, 0.131], [0.12, 0.09, cat ? 0.077 : 0.115]);
    head.paint().ball(0xb94950, [0, -0.035, cat ? 0.205 : 0.244], [0.033, 0.023, 0.023]);
    for (const side of [-1, 1]) {
      gaze([side * 0.106, 0.028, 0.156], cat ? 0.049 : 0.052, side);
      for (let j = 0; j < 3; j++) {
        const y = -0.057 - j * 0.014;
        head.rod(0x704534, [side * 0.082, y, 0.191], [side * (0.266 - j * 0.014), y + 0.035 - j * 0.036, 0.224],
          0.004, 0.0016, 4);
      }
      head.ball(0xfd9675, [side * 0.145, -0.044, 0.122], [0.036, 0.02, 0.013], [0, side * 0.74, 0], 8);
      if (cat) {
        for (let n = 0; n < 2; n++) {
          head.ball(0xa94426, [side * 0.192, 0.032 + n * 0.041, 0.021], [0.018, 0.015, 0.081], [-0.15, side * -0.32, 0]);
          head.ball(0xb9502e, [side * (0.032 + n * 0.057), 0.153, 0.075], [0.02, 0.026, 0.083], [0.66, 0, side * 0.1]);
        }
        head.rod(fur, [side * 0.117, 0.098, 0], [side * 0.171, 0.274, -0.023], 0.102, 0.009, 4);
        head.face([side * 0.066, 0.137, 0.065], [side * 0.167, 0.246, 0.002], [side * 0.18, 0.119, 0.057], 0xffaca0);
      } else {
        head.ball(fur, [side * 0.167, 0.139, 0], [0.128, 0.138, 0.059]);
        head.ball(0xf09984, [side * 0.167, 0.139, 0.029], [0.096, 0.108, 0.038]);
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
    const steps = cat ? 15 : 13;
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      const q: Point = cat
        ? [0.153 * Math.sin(u * 4.7), 0.312 + 0.53 * u + 0.074 * Math.sin(8 * u), -0.29 - 0.345 * Math.sin(2.4 * u)]
        : [0.187 * Math.sin(u * 6.2), 0.029 + 0.344 * (1 - u) ** 2, -0.28 - 0.58 * u];
      const radius = cat ? 0.044 + 0.012 * u : 0.018 - 0.01 * u;
      const tint = cat && i % 4 < 2 ? 0xab4424 : tailColor;
      body.rod(tint, p, q, radius);
      body.ball(tint, q, [radius, radius, radius], undefined, 6);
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
    head.paint('scales').ball(scales, [0, 0, 0.042], [radius * 1.14, radius * 0.82, radius * 1.49], undefined, 16);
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
      gaze([side * radius * 0.85, radius * 0.24, 0.041 + radius * 0.66], radius * 0.283, side);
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
      const seg = new Shapes().paint('scales');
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
  neck.add(head.mesh(0.023));
  const eyes = pupils.mesh(0.13, false);
  eyes.position.y = eyeHeight;
  neck.add(eyes);
  function animate(t: number, moving: boolean, lift = 0) {
    const beat = t * (kind === 'tortoise' ? 4 : 12);
    const blink = t % 5.37;
    eyes.scale.y = 1 - 0.88 * Math.max(0, 1 - Math.abs(blink - 3.2) * 10);
    neck.rotation.y = 0.16 * Math.sin(t * 1.65);
    if (kind === 'mouse' || kind === 'cat') neck.rotation.z = 0.13 * Math.sin(t * 2.7);
    neck.rotation.x = Math.sin(t * 2.4) * 0.085;
    const hop = moving && kind === 'jay' ? 0.15 * Math.abs(Math.sin(beat * 0.54)) : 0;
    if (kind === 'jay') for (const leg of legs) leg.position.y = 0.176 + hop;
    torso.position.y = 0.008 * Math.sin(t * 3) + hop;
    legs.forEach((leg, i) => (leg.rotation.x = moving ? Math.sin(beat) * 0.43 * (i === 0 || i === 3 ? 1 : -1) : 0));
    if (kind === 'indigo') {
      // Lift the front of the spine with the chin, tapering to the ground.
      neck.position.y = .0994 + .22 * lift;
      tail[0].position.y = .08946 + .22 * lift;
      tail[0].rotation.x = -.46 * lift;
      tail[5].rotation.x = .46 * lift;
    }
    tail.forEach(
      (seg, i) =>
        (seg.rotation.y = Math.sin(i * 0.65 - t * (moving ? 6 : 1.05)) * (kind === 'indigo' ? 0.4 : i < 6 ? 0.025 : 0.119)),
    );
  }
  // The guide and shelf use a resting pose without running the walking animation.
  if (tail.length) animate(1.46, false);
  return { root, neck, lowerBill, animate };
}
