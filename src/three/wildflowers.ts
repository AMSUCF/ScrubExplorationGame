import type { Wildflower } from '../data/wildflowers';
import { Point, polar, Shapes, tau } from './shapes';

const stem = 0x668139;
const right = Math.PI / 2;

/** Fold a blade along its midrib. The low rosette of greeneyes has deep lobes. */
function blade(s: Shapes, o: Point, a: number, length: number, rise: number, width: number, tint: number, lobed = false) {
  const mid = polar(o, a, length * 0.53, rise * 0.59 + width * 0.61);
  const tip = polar(o, a, length, rise);
  s.paint('blade');
  for (const side of [-1, 1]) {
    const u = (side + 1) / 2;
    const edge = (t: number, w: number) => polar(polar(o, a, length * t, rise * t + width * 0.24), a + side * right, width * w);
    const l = edge(0.43, 1);
    s.face(o, l, mid, tint, [0.48, 0.9, 1], [0.5, 0, u, 0.43, 0.5, 0.53]);
    if (lobed) {
      const notch = edge(0.51, 0.54), shoulder = edge(0.71, 1.08), end = edge(0.89, 0.66);
      s.face(l, notch, mid, tint, [0.9, 0.77, 1], [u, 0.43, u, 0.51, 0.5, 0.53]);
      s.face(notch, shoulder, mid, tint, [0.77, 1.1, 1], [u, 0.51, u, 0.71, 0.5, 0.53]);
      s.face(shoulder, end, mid, tint, [1.1, 1.2, 1], [u, 0.71, u, 0.89, 0.5, 0.53]);
      s.face(end, tip, mid, tint, [1.2, 1.28, 1], [u, 0.89, 0.5, 1, 0.5, 0.53]);
    } else {
      s.face(l, tip, mid, tint, [0.9, 1.29, 1], [u, 0.43, 0.5, 1, 0.5, 0.53]);
    }
  }
  s.paint();
}

// A capitulum faces slightly up. Tilt the disk, rays and anthers together, so
// the flowers still have a face when viewed from a jay's height or overhead.
function flowerHead(s: Shapes, top: Point, r: number, angle: number, green: boolean, detail: boolean) {
  const tilt = (detail ? 0.78 : 0.47) + Math.sin(angle * 3) * 0.24;
  const roll = Math.cos(angle) * 0.41;
  const ca = Math.cos(tilt), sa = Math.sin(tilt), cr = Math.cos(roll), sr = Math.sin(roll);
  const at = (a: number, length: number, side: number, height: number): Point => {
    const x = Math.sin(a) * length + Math.cos(a) * side;
    const z = Math.cos(a) * length - Math.sin(a) * side;
    const y = sr * x + cr * height;
    return [top[0] + r * (cr * x - sr * height), top[1] + r * (ca * y - sa * z), top[2] + r * (sa * y + ca * z)];
  };
  const count = green ? 8 : 5 + Math.floor(Math.abs(Math.cos(angle * 2.1)) * 2.99);
  const color = green ? 0xffd426 : 0xfffef4;
  const width = green ? 0.225 : 0.32;
  for (let j = 0; j < count; j++) {
    const a = angle + j * tau / count;
    const lift = 0.085 + 0.103 * Math.cos(a * 3.2);
    const len = 1 + 0.07 * Math.sin(4 * j + angle);
    const foot = at(a, 0.18, 0, 0);
    const ridge = at(a, 0.68, 0, lift * 0.3);
    const notch = at(a, len - 0.07, 0, lift);
    for (const side of [-width, width]) {
      const edge = at(a, 0.66, side, lift + 0.04);
      const tip = at(a, len, side * 0.58, lift + 0.036);
      s.face(foot, edge, ridge, color, [0.46, 0.99, 0.84]);
      if (detail) {
        const shoulder = at(a, len - 0.109, side * 0.94, lift + 0.094);
        s.face(edge, shoulder, ridge, color, [0.99, 1.2, 0.84]);
        s.face(shoulder, tip, ridge, color, [1.2, 1.14, 0.84]);
      } else s.face(edge, tip, ridge, color, [0.99, 1.14, 0.84]);
      s.face(tip, notch, ridge, color, [1.14, 1.07, 0.84]);
    }
  }
  const rotation: Point = [tilt, 0, roll];
  const disk = green ? 0.393 : 0.343;
  const dome = (tint: number, h: number, w: number, depth: number) =>
    s.ball(tint, at(0, 0, 0, h), [r * w, r * depth, r * w], rotation, detail ? 9 : 3);
  if (detail) dome(0x76a433, -0.041, disk + 0.025, 0.166);
  dome(green ? 0x88ac26 : 0xffb302, 0.067, disk, 0.183);
  // The maroon dots are open anthers around a lime-green disk.
  if (green || detail) {
    const n = detail ? 12 : 7;
    for (let i = 0; i < n; i++) {
      const a = angle + i * tau / n;
      const p = at(a, disk * 0.73, 0, 0.16);
      const ink = green ? 0x813029 : 0xe48513;
      if (detail) s.ball(ink, p, [r * 0.047, r * 0.081, r * 0.047], rotation, 3);
      else {
        const l = at(a, 0.29, -0.06, 0.2), b = at(a, 0.29, 0.06, 0.2);
        s.face(l, b, at(a, 0.245, 0, 0.272), ink);
        s.face(l, at(a, 0.35, 0, 0.14), b, ink);
      }
    }
  }
  if (detail) dome(green ? 0xb5d129 : 0xffdd31, 0.204, 0.196, 0.072);
}

function composite(s: Shapes, o: Point, h: number, a: number, green: boolean, detail: boolean) {
  const at = (t: number) => polar(o, a, 0.16 * t * h, h * t);
  s.rod(stem, o, at(1), h * 0.021, h * 0.012, 5);
  if (green) {
    // Berlandiera subacaulis sends a solitary flower up from a basal rosette.
    for (let i = 0; i < (detail ? 7 : 5); i++)
      blade(s, o, a + i * 2.4, 0.43 * h, (0.12 + i % 3 * 0.095) * h, 0.1 * h, i % 2 ? 0x4a7735 : 0x669345, true);
  } else {
    // Bidens alba has opposite leaves with several toothed leaflets.
    for (const side of [0, Math.PI]) {
      const dir = a + side;
      const node = at(0.235);
      blade(s, node, dir, h * 0.41, h * 0.163, h * 0.077, 0x42834b, detail);
      const fork = polar(node, dir, h * 0.1, h * 0.061);
      for (const sign of [-1, 1]) blade(s, fork, dir + sign * 1.12, h * 0.18, h * 0.1, h * 0.065, 0x579e43);
      blade(s, at(0.49), dir + right, h * 0.196, h * 0.13, h * 0.056, 0x76aa39);
    }
    if (detail) {
      const lateral = polar(at(0.41), a + 1.97, 0.364 * h, 0.293 * h);
      s.rod(stem, at(0.41), lateral, h * 0.013, h * 0.008, 4);
      if (Math.sin(a) > 0) flowerHead(s, lateral, h * 0.137, a + 1.65, false, false);
      else s.ball(0x93ae35, lateral, [h * 0.049, h * 0.068, h * 0.049], undefined, 7);
    }
  }
  flowerHead(s, at(1), h * (green ? 0.305 : 0.214), a, green, detail);
}

/** Chapman's goldenrod. Rows of tiny heads crowd the upper side of each branch. */
function goldenrod(s: Shapes, o: Point, h: number, a: number, detail: boolean) {
  const at = (t: number) => polar(o, a, 0.134 * t * h, t * h);
  s.rod(0x8a7633, o, at(1), h * 0.016, h * 0.005, 5);
  for (let i = 0; i < 13; i++) {
    const size = h * (0.253 - i * 0.012);
    blade(s, at(i * 0.051 + 0.056), a + i * 2.4, size, size * 0.54, size * 0.137, i % 3 ? 0x57883e : 0x92ac41);
  }
  const rows = detail ? 9 : 6;
  const head = (p: Point, r: number, n: number) => {
    const gold = [0xffae08, 0xffdb11, 0xffc409, 0xffe235][n % 4];
    if (detail) {
      s.ball(gold, p, [r, r * 0.94, r], [n, 0, n * 0.6], 3);
      s.ball(0xffed54, polar(p, a + n, r * 0.64, r * 0.72), [r * 0.56, r * 0.72, r * 0.56], undefined, 3);
    } else {
      const tip = polar(p, 0, 0, r * 1.46), base = polar(p, 0, 0, -r);
      for (let j = 0; j < 3; j++) {
        const l = polar(p, j * tau / 3, r * 1.24), next = polar(p, (j + 1) * tau / 3, r * 1.24);
        s.face(base, l, next, 0xf6a30e, [0.7, 1, 1]);
        s.face(l, tip, next, gold, [1, 1.35, 1]);
      }
    }
  };
  for (let i = 0; i < rows; i++) {
    const f = i / rows;
    const b = a + i * 2.4, branch = at(0.598 + 0.389 * f);
    const stemAt = (u: number) => polar(branch, b, h * (0.292 - 0.23 * f) * u,
      h * (0.114 * u + 0.057 * Math.sin(Math.PI * u)) * (1 - f * 0.55));
    for (const t of [0, 0.5]) s.rod(0x9a982f, stemAt(t), stemAt(t + 0.5), h * 0.009, h * 0.007, 3);
    const count = Math.ceil((detail ? 9 : 5) * (1 - f * 0.61));
    for (let j = 0; j < count; j++) {
      const p = stemAt((j + 1) / count);
      const r = h * (detail ? 0.022 : 0.033) * (0.9 + 0.22 * Math.sin(i + j * 4));
      const bud = polar(p, b + (j % 2 ? right : -right), r * 0.47, r * 0.68);
      if (detail) {
        const sprig = polar(bud, b + j * 2, r * 0.87, r * (1.24 + 0.6 * Math.sin(i + j)));
        s.rod(0xc19729, p, sprig, 0.005 * h, 0.004 * h, 3);
        s.ball((i + j) % 3 ? 0xffd421 : 0xffed65, sprig, [r * 0.57, r * 0.67, r * 0.57], undefined, 3);
      }
      head(bud, r, i + j);
    }
  }
  head(at(1), h * 0.021, 1);
}

/** Orthochilus ecristatus. Pleated basal leaves, then a bare stretch of stem,
 * then hooded flowers with dark lips below a taper of unopened buds. */
function giantOrchid(s: Shapes, o: Point, h: number, a: number, detail: boolean) {
  const at = (t: number) => polar(o, a, 0.069 * t * h, t * h);
  s.rod(0x789041, o, at(1), h * 0.013, h * 0.008, 5);
  for (let i = 0; i < 5; i++) {
    const dir = a + i * 2.4;
    const tip = polar(o, dir, h * (0.31 - i * 0.049), h * (0.27 + i * 0.06));
    const knee = polar(o, dir, h * (0.1 - i * 0.019), h * (0.196 + i * 0.029));
    const fold = (j: number) => polar(knee, dir + right, (j - 2) * h * 0.024, (j % 2) * h * 0.025);
    for (let j = 0; j < 4; j++) {
      const c = j % 2 ? 0x729a3a : 0x9fbf49;
      s.face(o, fold(j), fold(j + 1), c, [0.44, 1, 1]);
      s.face(tip, fold(j + 1), fold(j), c, [1.3, 1, 1]);
    }
  }
  const count = detail ? 8 : 6;
  for (let j = 0; j < count; j++) {
    const b = a + j * 2.4;
    const node = at(0.573 + 0.406 * j / (count - 1));
    const r = h * ((detail ? 0.062 : 0.079) - j * 0.002);
    blade(s, node, b + 0.36, r * 1.31, r * 1.56, r * 0.23, 0xb9bc53);
    if (j >= count - 2) {
      s.ball(0xd7d174, polar(node, b, r * 0.35, r * 0.55), [r * 0.42, r * 0.77, r * 0.42], undefined, detail ? 7 : 3);
      continue;
    }
    const point = (u: number, y: number, w = 0) => polar(polar(node, b, r * u, r * y), b + right, w * r);
    const back = point(0, 0), crown = point(0.82, 0.94), peak = point(1.6, 0.47);
    const lip = point(1.55, -0.5);
    for (const side of [-1, 1]) {
      const wing = point(0.87, 0.22, 0.65 * side);
      const rim = point(1.49, 0.03, 0.39 * side);
      if (detail) {
        const fold = point(1.049, 0.844, side * 0.37);
        s.face(fold, peak, wing, 0xfff0ac, [1.08, 0.9, 0.95]);
        s.face(fold, crown, peak, 0xffefa0);
        s.face(fold, wing, crown, 0xc3cf63);
      }
      s.face(back, crown, wing, 0xb7bc58, [0.71, 1.24, 1]);
      if (!detail) s.face(wing, crown, peak, 0xffeb96, [0.78, 1, 1.15]);
      s.face(wing, peak, rim, 0xfad978, [0.89, 1.2, 0.98]);
      s.face(back, wing, lip, 0xa5bd50, [0.58, 0.94, 1]);
      s.face(wing, rim, lip, 0xe6d283);
      s.face(rim, peak, lip, 0x702132);
    }
    s.ball(0x81233d, point(1.61, -0.279), [r * 0.435, r * 0.285, r * 0.42], undefined, detail ? 7 : 3);
    if (detail) s.ball(0xcad85a, point(1.919, -0.116), [r * 0.135, r * 0.152, r * 0.117], undefined, 6);
  }
}

/** Append a single rooted wildflower to a patch without adding draw calls. */
export function wildflower(s: Shapes, kind: Wildflower, o: Point, height: number, angle: number, detail = false) {
  s.paint();
  if (kind === 'goldenrod') goldenrod(s, o, height, angle, detail);
  else if (kind === 'orchid') giantOrchid(s, o, height, angle, detail);
  else composite(s, o, height, angle, kind === 'greeneyes', detail);
}
