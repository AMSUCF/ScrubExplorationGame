import { mulberry32, pick, Rng } from '../systems/rng';
import { Point, polar, Shapes, tau } from './shapes';

const sap = [0x51803b, 0x81ae42, 0xb0c541, 0x85aa29, 0x588a30];
const straw = [0xb68742, 0xe2b950, 0xe0c072, 0xc69047];
const fans = [0x377352, 0x478738, 0x77a943, 0x90b73e, 0x578e49, 0x73a771];
const p: Point = [0, 0, 0];

/** Folded, slightly arched blade with an ochre midrib and a light tip. */
function leaf(s: Shapes, c: number, at: Point, a: number, r: number, h: number, width: number, bend = 0.04) {
  const b = polar(at, a, r * 0.51, h * 0.55 + bend),
    end = polar(at, a, r, h);
  const left = polar(b, a - 1.57, width),
    right = polar(b, a + 1.57, width);
  b[1] += width * 0.32;
  s.face(at, left, b, c, [0.52, 0.92, 0.83]);
  s.face(at, b, right, c, [0.57, 1, 0.94]);
  s.face(b, left, end, c, [0.83, 0.92, 1.27]);
  s.face(b, end, right, c, [0.94, 1.27, 1]);
}

export function tuft(s: Shapes, rng: Rng, o: Point, size: number, dry = false, count = 12) {
  for (let i = 0; i < count; i++) {
    const angle = rng() * tau,
      length = size * (0.32 + rng() * 0.86);
    const base = polar(o, angle, size * 0.17 * rng(), -0.02);
    const mid = polar(base, angle, length * 0.21, length * 0.56);
    const end = polar(base, angle, length * (0.17 + rng() * 0.58), length * (0.48 + rng() * 0.56));
    const width = size * (0.028 + 0.055 * rng()),
      c = pick(rng, dry ? straw : sap);
    const l = polar(mid, angle - 1.57, width),
      r = polar(mid, angle + 1.57, width);
    s.face(base, l, r, c, [0.28, 0.91, 0.72]);
    s.face(l, end, r, c, [0.91, 1.44, 0.72]);
  }
}

/** Distant sand pines. Tapered, leaning trunks and loose sprays of needles. */
export function sandPine(s: Shapes, rng: Rng, o: Point, h: number) {
  const bend = polar(o, 0, 0, h * 0.42);
  const lean = rng() * tau;
  const top = polar(bend, lean, h * 0.1, h * 0.58);
  s.rod(0x755038, o, bend, 0.148, 0.108, 6);
  s.rod(0x80593b, bend, top, 0.108, 0.028, 5);
  for (let j = 0; j < 12; j++) {
    const f = j / 12, a = lean + j * 2.4;
    const fork = polar(top, lean + Math.PI, h * f * 0.09, -h * f * 0.522);
    const radius = (0.06 + f * 0.24) * h;
    const end = polar(fork, a, radius, 0.22 + rng() * 0.49);
    s.rod(0x6e4a2f, fork, end, 0.064, 0.019, 4);
    for (let i = 0; i < 4; i++) {
      const b = polar(end, a + i * 2.4, i * 0.126, -0.2 + rng() * 0.22);
      const c = pick(rng, [0x245734, 0x375f34, 0x47733a, 0x69923a]);
      // Uneven needle sprays break up the silhouette at the top of the ridge.
      const center = polar(b, a, 0.1, 0.29);
      for (let k = 0; k < 8; k++) {
        const angle = a + (k * tau) / 8;
        const tip = polar(center, angle, 0.29 + rng() * 0.43, rng() * 0.51);
        const left = polar(center, angle - 1.54, 0.34);
        const right = polar(center, angle + 1.54, 0.34);
        s.face(b, left, tip, c, [0.32, 0.9, 1.34]);
        s.face(b, tip, right, c, [0.32, 1.34, 0.82]);
      }
    }
  }
}

/** Saw palmetto. Individual pleated segments radiate from each long petiole. */
export function palmetto(s: Shapes, rng: Rng, o: Point, scale = 1, blossom = false, distant = false) {
  const base = polar(o, 1.7, scale * 0.18, scale * 0.18);
  s.rod(0x785734, polar(o, -1.8, scale * 0.58), base, scale * 0.19, scale * 0.127);
  const fansPerPlant = distant ? 7 : 16, blades = distant ? 4 : 9;
  for (let i = 0; i < fansPerPlant; i++) {
    const a = i * 2.4,
      tilt = (i / fansPerPlant) * 1.23 + 0.16 + rng() * 0.25;
    const reach = scale * (0.72 + rng() * 0.34);
    const center = polar(base, a, reach * Math.sin(tilt), reach * Math.cos(tilt));
    s.rod(0x94a832, base, center, scale * 0.029, scale * 0.018, 5);
    const c = pick(rng, i < 6 ? fans.slice(2) : fans),
      len = scale * (0.64 + rng() * 0.34);
    const dir = (angle: number, d: number, ridge = 0): Point => {
      const q = polar(center, a, Math.sin(tilt) * d * Math.cos(angle), Math.cos(tilt) * d * Math.cos(angle) + ridge);
      return polar(q, a + Math.PI / 2, Math.sin(angle) * d, (-0.18 * d * d) / scale);
    };
    const step = distant ? 0.32 : 0.152;
    const half = distant ? 0.163 : 0.077;
    for (let j = -blades; j <= blades; j++) {
      const ang = j * step;
      const tip = dir(ang, len * (0.83 + rng() * 0.19));
      const crease = dir(ang, len * 0.47, scale * 0.045);
      const l = dir(ang - half, len * 0.56),
        r = dir(ang + half, len * 0.56);
      s.face(center, l, crease, c, [0.35, 0.72, 1.08]);
      s.face(center, crease, r, c, [0.45, 1.26, 0.83]);
      s.face(l, tip, crease, c, [0.72, 1.1, 1.08]);
      s.face(crease, tip, r, c, [1.26, 1.6, 0.83]);
    }
  }
  if (blossom)
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      s.rod(0xe6c676, base, polar(base, a, 0.84, 1.49), 0.023, 0.011);
      for (let j = 0; j < 26; j++)
        s.ball(0xfff5bb, polar(base, a, 0.53 + j * 0.013, 1.0 + j * 0.02 + rng() * 0.075), [0.047, 0.067, 0.05], undefined, 3);
    }
}

export function flower(s: Shapes, rng: Rng, o: Point, size: number, tint: number, detail = false) {
  const top = polar(o, rng() * tau, size * 0.24, size);
  s.rod(0x659033, o, top, size * 0.02, size * 0.013, 4);
  for (let i = 0; i < 3; i++)
    leaf(s, 0x83ad39, polar(o, i, 0, i * size * 0.165), i * 2.4 + o[0], size * 0.37, size * 0.17, size * 0.095, size * 0.04);
  const radius = size * 0.12;
  if (!detail) {
    for (let j = 0; j < 7; j++) {
      const a = (j * tau) / 7;
      s.face(top, polar(top, a, radius * 2.28, 0.008), polar(top, a + 0.72, radius * 2.43, 0.016), tint, [0.57, 1, 1.34]);
    }
    return;
  }
  s.ball(0xe27b1e, top, [radius * 0.7, radius * 0.57, radius * 0.7], undefined, detail ? 9 : 3);
  for (let j = 0; j < 8; j++) {
    const a = (j * tau) / 8;
    s.ball(tint, polar(top, a, radius * 1.3, 0.003), [radius * 0.58, radius * 0.315, radius], [0.18, a, 0], detail ? 8 : 3);
  }
}

function grasses(s: Shapes, rng: Rng, pink: boolean, dry: boolean, lite: boolean) {
  tuft(s, rng, p, 1.29, dry, 81);
  for (let i = 0; i < (lite ? 11 : 16); i++) {
    const a = rng() * tau,
      h = 0.81 + rng() * 0.76;
    const at = polar(p, a, 0.13 + rng() * 0.47, h);
    s.rod(0xc19944, polar(p, a, 0.15), at, 0.014, 0.009, 4);
    const c = pink ? pick(rng, [0xf57987, 0xfa5982, 0xff9d9c]) : pick(rng, [0xfffbdf, 0xfffaea, 0xffedb7]);
    if (lite) {
      const end = polar(at, a, 0.12, 0.414);
      const mid = polar(at, a, 0.06, 0.22);
      s.rod(c, at, mid, 0.031, 0.076, 6);
      s.rod(c, mid, end, 0.076, 0.019, 6);
      continue;
    }
    for (let j = 0; j < 7; j++) {
      const pos = polar(at, a, j * 0.017, j * 0.051);
      const size = 0.028 + Math.sin(j * 0.5) * 0.034;
      s.ball(c, pos, [size, size * 1.85, size], [Math.cos(a) * 0.32, 0, -Math.sin(a) * 0.32], 5);
      if (!pink) s.rod(c, pos, polar(pos, j * 2.4, 0.072, 0.13), 0.012, 0.001, 3);
    }
  }
}

function rosemary(s: Shapes, rng: Rng, lite: boolean) {
  for (let i = 0; i < (lite ? 31 : 59); i++) {
    const a = i * 2.4,
      tilt = (i / (lite ? 31 : 59)) * 1.28,
      len = 1.15 + rng() * 0.87;
    const stem = polar(p, a, 0.23, 0.21);
    const point = (f: number) => polar(stem, a, Math.sin(tilt) * len * 0.63 * f, Math.cos(tilt) * len * f);
    s.rod(0x76542c, p, stem, 0.042, 0.025, 5);
    s.rod(0x665732, stem, point(1), 0.025, 0.008, 5);
    const c = pick(rng, [0x517045, 0x749447, 0x859e50, 0xacc05c]);
    for (let j = 0; j < 11; j++) {
      const q = point(0.18 + j * 0.076);
      for (let k = 0; k < 5; k++) {
        const angle = j + (k * tau) / 5,
          r = 0.18 - j * 0.007;
        s.face(polar(q, angle, 0.019), polar(q, angle, r, 0.166), polar(q, angle + 0.51, 0.066, 0.091), c, [0.38, 1.45, 0.97]);
      }
    }
  }
}

/** Twisting scrub oaks, taller pinnate hickory, and red-fruited pepper have different habits. */
export function tree(s: Shapes, rng: Rng, kind: string, stems = 3, lite = false) {
  const oak = kind === 'oak',
    hickory = kind === 'hickory',
    pepper = kind === 'pepper';
  const bark = oak ? 0x735037 : 0x764f31;
  const colors = oak
    ? [0x4b782e, 0x659036, 0x83a637, 0x9eb63e, 0x56833d]
    : hickory
      ? [0x9ca831, 0xbeb83d, 0x8b9d2d, 0x699332]
      : pepper
        ? [0x1d6943, 0x508c39, 0x34753a, 0x528e35]
        : [0x536135, 0x77692a, 0x846d30];
  const height = hickory ? 4.54 : oak ? 3.12 : 3.03;
  const trunk: Point = [rng() * 0.22 - 0.11, hickory ? 1.74 : oak ? 0.76 : 0.23, 0.12];
  s.rod(0x64402b, p, trunk, 0.218, 0.155, 9);
  for (let i = 0; i < 6; i++) s.rod(bark, polar(p, i * 1.047, 0.46, -0.039), [0, 0.36, 0.03], 0.059, 0.139, 5);
  const n = pepper ? stems * 4 : kind === 'thicket' ? stems * 6 : 12;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4,
      h = height * (1 - (i / n) * (hickory ? 0.36 : 0.53));
    const r = (0.36 + (i / n) * 1.45) * (hickory ? 0.79 : 1);
    const fork = polar(trunk, a - 0.34, r * 0.52, (h - trunk[1]) * 0.36);
    const crown = polar([0, h, 0], a, r);
    s.rod(bark, trunk, fork, 0.11, 0.065, 6);
    s.rod(0x896142, fork, crown, 0.073, 0.024, 6);
    for (let j = 0; j < (lite ? 3 : 4); j++) {
      const t = polar(crown, j * 2.4 + a, 0.22 + rng() * 0.29, rng() * 0.46 - 0.22);
      s.rod(bark, fork, t, 0.034, 0.01, 4);
      const c = pick(rng, colors);
      s.ball(c, t, [0.539, 0.373, 0.485], [rng() * 0.39, a, j * 0.35], 5, 0.54);
      for (let k = 0; k < (lite ? 5 : 21); k++) {
        const angle = k * 2.4 + a,
          u = rng() * 2 - 1;
        const q = polar(t, angle, Math.sqrt(1 - u * u) * 0.412, u * 0.332);
        if (hickory) {
          const mid = polar(q, angle, 0.16, 0.09);
          for (const side of [-1, 1]) leaf(s, c, mid, angle + side * 0.83, 0.142, 0.086, 0.052);
        }
        leaf(s, pick(rng, colors), q, angle, 0.12 + rng() * 0.214, u * 0.16 + 0.05, hickory ? 0.064 : 0.11);
        if (pepper && k % 7 === 0)
          for (let l = 0; l < (lite ? 3 : 6); l++)
            s.ball(0xe73521, polar(q, l, 0.071, -0.145 + rng() * 0.086), [0.048, 0.054, 0.048], undefined, 3);
      }
    }
  }
}

function vine(s: Shapes, rng: Rng, host: Point) {
  for (let i = 0; i < 4; i++) {
    let prev = p;
    for (let j = 1; j <= 22; j++) {
      const f = j / 22;
      const a = i * 1.57 + f * 8;
      const point = polar([host[0] * f, host[1] * f, host[2] * f], a, 0.15 + f * 0.68, -0.47 * Math.sin(f * Math.PI));
      s.rod(0x5b8430, prev, point, 0.035, 0.032, 5);
      const c = pick(rng, [0x488a25, 0x75b630, 0x9dc432]);
      const mid = polar(point, a, 0.117, -0.113);
      for (const side of [-1, 1]) {
        const b = polar(point, a + side * 1.08, 0.186, 0.044);
        const d = polar(b, a, 0.094, -0.152);
        s.face(point, b, mid, c, [0.66, 1.31, 1]);
        s.face(b, d, mid, c, [1.31, 1, 1]);
        s.face(d, polar(mid, a, 0.081, -0.246), mid, c, [1, 0.7, 1]);
      }
      if (j % 6 === 2) s.ball(0x8e5825, polar(point, a + 0.71, 0.19, -0.184), [0.09, 0.112, 0.087], undefined, 5);
      prev = point;
    }
  }
}

export function plant(kind: string, id: number, stems = 3, bloom = false, brown = false, host?: Point, lite = false) {
  const rng = mulberry32(id * 7223 + 65),
    s = new Shapes();
  if (kind === 'palmetto') palmetto(s, rng, p, 1, bloom);
  else if (kind === 'rosemary') rosemary(s, rng, lite);
  else if (kind === 'airpotato') vine(s, rng, host ?? [0, 2.54, 0]);
  else if (kind === 'cogon' || kind === 'natal') grasses(s, rng, kind === 'natal', brown, lite);
  else tree(s, rng, kind, stems, lite);
  return s.mesh();
}
