import type { Phase, PlantForm } from '../data/plantCycles';
import { pick, type Rng } from '../systems/rng';
import { type Point, polar, Shapes, tau } from './shapes';

type Woody = Extract<PlantForm, 'oak' | 'myrtle' | 'hickory' | 'pepper' | 'thicket'>;
const p: Point = [0, 0, 0];
const right = Math.PI / 2;

/** Folded leaves with a painted midrib. Turn the margins down on the evergreen oaks. */
function leaf(s: Shapes, c: number, at: Point, a: number, r: number, h: number, width: number,
  kind: Woody, detail: boolean) {
  const mid = polar(at, a, r * 0.51, h * 0.53 + width * 0.54);
  const end = polar(at, a, r, h);
  const toothed = kind === 'hickory' && detail;
  const roll = kind === 'oak' ? 0.38 : kind === 'myrtle' ? 0.28 : 0;
  s.paint('blade');
  for (const side of [-1, 1]) {
    const u = (1 + side) / 2;
    const edge = (t: number, w: number) =>
      polar(polar(at, a, r * t, h * t + width * 0.27 * Math.sin(t * Math.PI)), a + side * right, width * w);
    const b = edge(0.23, 0.76), d = edge(0.6, 1), e = edge(0.87, kind === 'myrtle' ? 0.83 : 0.57);
    const f = side < 0 ? 0.92 : 1.13;
    s.face(at, b, mid, c, [0.51, f, 1.14], [0.5, 0, u, 0.23, 0.5, 0.51]);
    if (toothed) {
      let last = b;
      for (let i = 1; i <= 6; i++) {
        const t = 0.23 + i * 0.64 / 6;
        const q = i === 6 ? e : edge(t, Math.sin(Math.PI * t) * (i % 2 ? 1.23 : 0.88));
        s.face(last, q, mid, c, [f, f, 1.17], [u, t - 0.107, u, t, 0.5, 0.51]);
        last = q;
      }
    } else {
      s.face(b, d, mid, c, [f, f, 1.14], [u, 0.23, u, 0.6, 0.5, 0.51]);
      s.face(d, e, mid, c, [f, 1.17, 1.14], [u, 0.6, u, 0.87, 0.5, 0.51]);
    }
    if (detail && roll) {
      const curl = polar(d, a - right * side, width * 0.09, -width * roll);
      const underside = kind === 'oak' ? 0xb9b586 : 0x789551;
      s.face(b, d, curl, underside);
      s.face(d, e, curl, underside);
    }
    s.face(e, end, mid, c, [1.17, 1.32, 1.14], [u, 0.87, 0.5, 1, 0.5, 0.51]);
  }
  s.paint();
}

/** A common leaf stalk with paired leaflets plus the terminal one. */
function compound(s: Shapes, kind: 'hickory' | 'pepper', base: Point, a: number, c: number, length: number, rise: number, detail: boolean) {
  const hickory = kind === 'hickory';
  const pairs = hickory ? 2 : 3;
  const node = (t: number) => polar(base, a, length * t, rise * t);
  const tip = node(1);
  const half = hickory ? 0.014 : 0.026;
  // A flattened, slightly winged rachis on Brazilian pepper.
  s.face(base, polar(tip, a + right, half), polar(tip, a - right, half), hickory ? 0xbc8a38 : 0x849537);
  for (let i = 0; i < pairs; i++) {
    const junction = node(0.17 + i / pairs * 0.84);
    for (const side of [-1, 1]) {
      const r = length * (0.53 + i * 0.052);
      leaf(s, c, junction, a + side * (1.12 - i * 0.07), r, 0.08 + rise * 0.4, r * 0.31, kind, detail);
    }
  }
  leaf(s, c, tip, a, length * 0.72, rise * 0.6, length * 0.22, kind, detail);
}

function catkins(s: Shapes, q: Point, a: number, hickory: boolean, lite: boolean) {
  for (let i = 0; i < (hickory ? 3 : 2); i++) {
    const dir = a + i * 2.25;
    const len = (hickory ? 0.61 : 0.42) * (1 - i * 0.12);
    const at = (f: number) => polar(q, dir, (0.11 * f + 0.056 * Math.sin(f * Math.PI)), -f * len);
    for (const t of [0, 0.5]) s.rod(0xad942f, at(t), at(t + 0.5), 0.032, 0.019, 4);
    const count = lite ? 3 : 7;
    for (let j = 1; j <= count; j++) {
      const r = (lite ? 0.049 : 0.041) * (1.21 - j / count * 0.31);
      s.ball(j % 2 ? 0xffda58 : 0xc6bd40, at(j / count), [r, r * 1.45, r], undefined, 3);
    }
  }
}

function acorn(s: Shapes, q: Point, a: number, size: number, ripe: boolean, lite: boolean) {
  const cap = polar(q, a, size * 0.4, -size * 0.69);
  s.rod(0x876632, q, cap, 0.023, 0.019, 4);
  const nut = polar(cap, a, 0, -size * 0.72);
  s.paint('wood').ball(ripe ? 0xcb6b26 : 0xa8bd43, nut, [size * 0.83, size * 1.16, size * 0.83], undefined, lite ? 3 : 8);
  s.paint('scales').ball(ripe ? 0x854215 : 0x86883a, cap, [size, size * 0.63, size], undefined, lite ? 3 : 8);
  s.paint();
  if (!lite) s.rod(0x824321, polar(nut, a, 0, -size), polar(nut, a, 0, -size * 1.34), size * 0.17, 0.002, 4);
}

function hickoryNut(s: Shapes, q: Point, a: number, ripe: boolean, lite: boolean) {
  const top = polar(q, a, 0.061, -0.122);
  const nut = polar(top, a, 0, -0.153);
  s.rod(0x846533, q, top, 0.035, 0.022, 4);
  s.paint('wood').ball(ripe ? 0x884422 : 0x788329, nut, [0.125, 0.174, 0.125], undefined, lite ? 3 : 8);
  s.paint();
  // Four husk sections part around the hard brown shell.
  for (let i = 0; i < 4; i++) {
    const b = a + i * right;
    const ridge = polar(nut, b, ripe ? 0.228 : 0.18);
    const lip = polar(nut, b, ripe ? 0.282 : 0.015, -0.182);
    for (const side of [-1, 1]) {
      const corner = polar(nut, b + side * 0.74, ripe ? 0.19 : 0.164);
      const tint = ripe ? 0xb57833 : 0x9cb333;
      s.face(top, corner, ridge, tint, [1.31, 0.8, 1.03]);
      s.face(ridge, corner, lip, tint, [1.03, 0.8, 0.56]);
    }
  }
}

function pepperSpray(s: Shapes, q: Point, a: number, phase: Phase, lite: boolean) {
  const flower = phase === 1;
  const end = polar(q, a, 0.126, flower ? 0.135 : -0.217);
  s.rod(0xaa8841, q, end, 0.021, 0.013, 4);
  for (let i = 0; i < (lite ? 5 : 10); i++) {
    const b = a + i * 2.4;
    const berry = polar(end, b, 0.045 + (i % 4) * 0.038, (i - 3) * 0.041);
    s.rod(0x9e7031, end, berry, 0.014, 0.008, 3);
    if (flower) {
      for (let k = 0; k < 5; k++) {
        const dir = k * tau / 5;
        s.face(berry, polar(berry, dir, 0.056, 0.033), polar(berry, dir + 0.89, 0.05, 0.024), 0xfff8d5, [0.75, 1.44, 1.18]);
      }
    } else {
      const red = i % 3 ? 0xe72519 : 0xff491e;
      s.ball(phase === 3 ? red : 0xaac33d, berry, [0.084, 0.086, 0.084], undefined, 3);
    }
  }
}

const greens = {
  oak: [0x488146, 0x70a03d, 0x90b540, 0xaec850, 0x548c4b],
  myrtle: [0x2b6035, 0x4b8334, 0x538a49, 0x789e36],
  hickory: [0xa6be38, 0xb3c341, 0x89ae3b, 0x729638],
  pepper: [0x1d6943, 0x508c39, 0x34753a, 0x528e35],
  thicket: [0x536135, 0x77692a, 0x846d30],
};
const russet = [0xd88831, 0xe9ac36, 0xb66629, 0xf0bc47];

/** Keep the same branch joints in every season, even when the leaves are gone. */
export function tree(s: Shapes, rng: Rng, kind: Woody, stems: number, lite: boolean, phase: Phase, olderOnLeft = false) {
  const oak = kind === 'oak' || kind === 'myrtle' || kind === 'thicket';
  const hickory = kind === 'hickory', pepper = kind === 'pepper';
  const bare = hickory && phase === 3;
  const bark = hickory ? 0x886c56 : oak ? 0x735037 : 0x764f31;
  const colors = hickory && phase === 2 ? russet : greens[kind];
  const height = hickory ? 4.54 : kind === 'myrtle' ? 2.72 : oak ? 3.12 : 3.03;
  const trunk: Point = [rng() * 0.22 - 0.11, hickory ? 1.74 : oak ? 0.76 : 0.23, 0.12];
  const knee: Point = [oak ? -0.121 : 0.052, trunk[1] * 0.48, -0.041];
  s.paint('bark').rod(bark, p, knee, 0.257, 0.192, 9);
  s.rod(bark, knee, trunk, 0.198, 0.154, 9);
  s.ball(bark, knee, [0.195, 0.169, 0.195], undefined, 7);
  for (let i = 0; i < 6; i++) s.rod(bark, polar(p, i * 1.047, 0.49 + 0.055 * Math.cos(i * 3), -0.02), knee, 0.041, 0.136, 6);
  const branches = [];
  const n = pepper ? stems * 4 : kind === 'thicket' ? stems * 6 : 12;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, h = height * (1 - (i / n) * (hickory ? 0.36 : 0.53));
    const r = (0.36 + (i / n) * 1.45) * (hickory ? 0.79 : 1);
    const fork = polar(trunk, a - (oak ? 0.55 : 0.32), r * 0.52, (h - trunk[1]) * 0.36);
    const crown = polar([0, h, 0], a, r);
    branches.push({ crown, ...s.mark() });
    s.detail(false).paint('bark').rod(bark, trunk, fork, 0.11, 0.065, 6);
    s.rod(bark, fork, crown, 0.073, 0.024, 6);
    for (let j = 0; j < 4; j++) {
      const t = polar(crown, j * 2.4 + a, 0.22 + rng() * 0.29, rng() * 0.46 - 0.22);
      const c = pick(rng, colors);
      const size = 0.45 + rng() * 0.19;
      const turn = rng() * 0.34;
      if (lite && j === 3) continue;
      s.detail(false).paint('bark').rod(bark, fork, t, 0.038, 0.018, 4);
      s.paint();
      if (bare) {
        for (const dir of [a + j * 1.84, a + j * 1.84 + 1.6]) {
          const tip = polar(t, dir, 0.38, 0.23 + turn);
          s.rod(0x7f4d33, t, tip, 0.024, 0.012, 4);
          s.ball(0xb15526, tip, [0.042, 0.084, 0.042], undefined, 3);
        }
        continue;
      }
      const mass = (hickory ? (phase === 0 ? 0.53 : 0.71) : pepper ? 0.76 : 0.93) * size;
      s.paint('canopy').ball(c, t, [mass, mass * 0.72, mass * 0.92], [turn, a, j * 0.21], lite ? 7 : 9, 0.56);
      s.detail(true);
      const count = oak ? (lite ? 4 : 9) : (lite ? 2 : 4);
      for (let k = 0; k < count; k++) {
        const angle = k * 2.4 + a + j, u = Math.sin(angle * 2.17) * 0.66;
        const q = polar(t, angle, mass * 0.8, u * mass * 0.48);
        const fresh = phase === 0 && k % 2 ? 0xc2d44d : colors[(i + j + k) % colors.length];
        if (kind === 'hickory' || kind === 'pepper') {
          compound(s, kind, q, angle, fresh, (hickory ? 0.44 : 0.36) * (0.93 + u * 0.2), u * 0.25 + 0.081, !lite && k === 0);
        } else leaf(s, fresh, q, angle, (kind === 'myrtle' ? 0.251 : 0.334) + turn * 0.24, u * 0.23 + 0.038,
          kind === 'myrtle' ? 0.119 : 0.131, kind, !lite && k % 2 === 0);
      }
      s.paint();
      // Fruit hangs outside the leaves on the lower boughs.
      const b = a + j * 1.6;
      const q = polar(t, b, mass * 0.89, -mass * 0.56);
      if (pepper) {
        if (j % 2 === 0 && phase !== 0) {
          s.rod(bark, t, q, 0.022, 0.014, 4);
          pepperSpray(s, q, b, phase, lite);
        }
        continue;
      }
      if (j !== i % 3 && !(i >= 6 && j === 1)) continue;
      s.rod(bark, t, q, 0.026, 0.018, 4);
      if (kind === 'myrtle') {
        // Two springs share one fork. The small cup survives winter on its own
        // twig, which becomes the older crop's twig at the next spring flush.
        const offset = olderOnLeft ? -0.185 : 0.185;
        const older = polar(q, b + right, offset), newer = polar(q, b + right, -offset);
        s.rod(bark, older, newer, 0.018, 0.018, 4);
        if (phase !== 3) acorn(s, older, b, [0.082, 0.15, 0.171][phase], phase === 2, lite);
        if (phase === 0) catkins(s, newer, b, false, lite);
        else acorn(s, newer, b, phase === 1 ? 0.064 : 0.082, false, lite);
        continue;
      }
      if (phase === 0) catkins(s, q, b, hickory, lite);
      if (hickory && phase !== 0) hickoryNut(s, q, b, phase === 2, lite);
      if (oak && (phase === 1 || phase === 2)) {
        const size = phase === 1 ? 0.132 : 0.165;
        acorn(s, q, b, size, phase === 2, lite);
        if (kind === 'oak' && i % 2) {
          const twin = polar(q, b + right, size * 1.41);
          s.rod(bark, q, twin, 0.017, 0.012, 4);
          acorn(s, twin, b, size * 0.81, phase === 2, lite);
        }
      }
    }
  }
  s.detail(false);
  return branches;
}

/** A sapling has one flexible shoot and a few leaves, with no nuts or catkins. */
export function sapling(s: Shapes, kind: Woody, charred: boolean, phase: Phase) {
  const hickory = kind === 'hickory';
  for (let i = 0; i < 3; i++) {
    const a = i * 2.4, high = (hickory ? 3.62 : 2.68) - i * 0.62;
    const top = polar(p, a, 0.43 + i * 0.24, high);
    s.paint('bark').rod(charred ? 0x54301d : 0x8c6a35, p, top, 0.092, 0.026, 5);
    if (charred) continue;
    if (hickory && phase === 3) {
      s.ball(0xb15526, top, [0.067, 0.121, 0.067], undefined, 3);
      continue;
    }
    for (let j = 1; j <= 6; j++) {
      const at: Point = [top[0] * j / 6, high * j / 6, top[2] * j / 6];
      const dir = a + j * 2.4;
      if (hickory) compound(s, 'hickory', at, dir, phase === 2 ? russet[j % 4] : 0x9aba39, 0.66, 0.22, true);
      else {
        const tint = phase === 0 && j > 3 ? 0xb3d63d : greens[kind][j % greens[kind].length];
        leaf(s, tint, at, dir, kind === 'myrtle' ? 0.56 : 0.77, 0.33, 0.234, kind, true);
      }
    }
  }
  s.paint();
}
