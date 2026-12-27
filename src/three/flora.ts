import { cycles, type Phase, type PlantForm, type PlantState } from '../data/plantCycles';
import type { VineCareProgress } from '../systems/vineCare';
import { sapling, tree } from './branches';
import { mulberry32, pick, Rng } from '../systems/rng';
import { Point, polar, Shapes, tau } from './shapes';

const sap = [0x506f38, 0x7e9a45, 0xaebb58, 0x859839, 0x608245];
const straw = [0xb68742, 0xe2b950, 0xe0c072, 0xc69047];
const fans = [0x315d47, 0x55815f, 0x669968, 0x91b6a0, 0x4c7f5e, 0x93b875];
const p: Point = [0, 0, 0];

export function tuft(s: Shapes, rng: Rng, o: Point, size: number, dry = false, count = 12) {
  for (let i = 0; i < count; i++) {
    const angle = rng() * tau,
      length = size * (0.32 + rng() * 0.86);
    const base = polar(o, angle, size * 0.17 * rng(), -0.02);
    const mid = polar(base, angle, length * 0.15, length * 0.51);
    const end = polar(base, angle, length * (0.18 + rng() * 0.63), length * (0.42 + rng() * 0.7));
    const width = size * (0.015 + 0.039 * rng()),
      c = pick(rng, dry ? straw : sap);
    const l = polar(mid, angle - 1.57, width),
      r = polar(mid, angle + 1.57, width);
    s.face(base, l, r, c, [0.14, 0.85, 0.58]);
    s.face(l, end, r, c, [0.91, 1.44, 0.72]);
  }
}

/** Rolled blades and the three bristles on each wiregrass spikelet.
 * In the world, include seed stalks only where a growing-season fire has passed. */
export function wiregrass(s: Shapes, rng: Rng, o: Point, size: number, phase: Phase) {
  for (let i = 0; i < 38; i++) {
    const a = i * 2.4, h = size * (0.42 + rng() * 0.5);
    const dry = i % 5 === 0 || phase === 3;
    const tint = pick(rng, dry ? straw : sap);
    const foot = polar(o, a, size * 0.14 * rng());
    const b = polar(foot, a, h * 0.26, h * 0.61);
    const l = polar(b, a + 1.57, 0.022 * size);
    const reach = h * (0.32 + rng() * 0.66), bend = 0.33 + rng() * 0.66;
    const tip = polar(foot, a, reach, h * (phase === 0 ? 0.89 : bend));
    s.face(foot, b, l, tint, [0.33, 1, 0.87]);
    s.face(b, tip, l, tint, [1, 1.36, 0.87]);
  }
  if (phase === 0) return;
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4, d = (0.88 + i * 0.078) * size;
    const at = (t: number) => polar(o, a, d * t * 0.34, t * d);
    s.rod(phase === 1 ? 0x91a836 : 0xb5833d, o, at(1), size * 0.012, size * 0.004, 3);
    if (phase !== 2) continue;
    for (let j = 0; j < 6; j++) {
      const start = at(0.63 + j * 0.07), dir = a + j * 2.4;
      const q = polar(start, dir, d * 0.058, d * 0.068);
      s.face(start, q, polar(q, dir, 0.027 * d, -0.035 * d), 0xc28433);
      for (let k = -1; k <= 1; k++)
        s.face(q, polar(q, dir + k * 1.18, d * 0.081, d * 0.11), polar(q, dir, d * 0.016, -d * 0.018), 0xffdc88);
    }
  }
}

/** Distant sand pines. Tapered, leaning trunks and loose sprays of needles. */
export function sandPine(s: Shapes, rng: Rng, o: Point, h: number, phase: Phase, distant = false) {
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
    const candle = polar(end, a, 0.13, phase === 1 ? 0.93 : 0.68);
    s.rod(phase === 1 ? 0xbccc57 : 0x678147, end, candle, 0.048, 0.021, 4);
    if (phase === 0) for (let k = 0; k < 4; k++) {
      const pollen = polar(candle, a + k * 1.57, 0.047, -0.14);
      s.rod(0xe6a62d, pollen, polar(pollen, a + k * 1.57, 0.11, 0.21), 0.056, 0.023, 4);
    }
    // Old cones can remain sealed on a sand pine for years.
    if (j % 3 === 2 || phase >= 2) {
      const q = polar(end, a, 0.14, -0.23);
      s.rod(0x694023, end, q, 0.022, 0.029, 4);
      const tint = phase === 2 && j % 3 !== 2 ? 0x889239 : 0x92502a;
      if (!distant) s.paint('scales');
      s.ball(tint, q, [0.157, 0.258, 0.157], [0.23, 0, -0.15], distant ? 3 : 8);
      s.paint();
    }
    for (let i = 0; i < 4; i++) {
      const b = polar(end, a + i * 2.4, i * 0.126, -0.2 + rng() * 0.22);
      if (!distant) s.rod(0x765234, end, b, 0.028, 0.018, 4);
      const c = pick(rng, [0x245734, 0x375f34, 0x47733a, 0x69923a]);
      // Uneven needle sprays break up the silhouette at the top of the ridge.
      const center = polar(b, a, 0.1, 0.29);
      for (let k = 0; k < 8; k++) {
        const angle = a + (k * tau) / 8;
        const tip = polar(center, angle, 0.29 + rng() * 0.43, rng() * 0.51);
        const width = distant ? 0.21 : 0.133;
        const shade = phase === 1 && i === 0 ? 0x8ebc40 : c;
        const left = polar(center, angle - 1.54, width);
        const right = polar(center, angle + 1.54, width);
        s.face(b, left, tip, shade, [0.32, 0.9, 1.34]);
        s.face(b, tip, right, shade, [0.32, 1.34, 0.82]);
        if (!distant) {
          const joint = polar(center, angle, 0.28, 0.15);
          for (const side of [-1, 1])
            s.face(joint, polar(tip, angle + side * 1.57, 0.134, 0.15), polar(joint, angle + side * 1.57, 0.035), shade, [0.61, 1.61, 0.8]);
        }
      }
    }
  }
}

/** Saw palmetto. Individual pleated segments radiate from each long petiole. */
export function palmetto(s: Shapes, rng: Rng, o: Point, scale = 1, distant = false, phase?: Phase, juvenile = false, postFire = false) {
  const base = polar(o, 1.7, scale * 0.18, scale * 0.18);
  if (!distant) s.paint('bark');
  s.rod(0x785734, polar(o, -1.8, scale * 0.58), base, scale * 0.19, scale * 0.127);
  s.paint();
  const fansPerPlant = juvenile ? 6 : distant ? 7 : 16, blades = distant ? 4 : 9;
  for (let i = 0; i < fansPerPlant; i++) {
    const a = i * 2.4,
      tilt = (i / fansPerPlant) * 1.23 + 0.16 + rng() * 0.25;
    const reach = scale * (0.72 + rng() * 0.34);
    const center = polar(base, a, reach * Math.sin(tilt), reach * Math.cos(tilt));
    s.rod(0x94a832, base, center, scale * 0.029, scale * 0.018, 5);
    if (!distant) {
      // The little hooked teeth on the petiole give saw palmetto its name.
      for (let k = 2; k <= 7; k++) {
        const point = (f: number) => polar(base, a, reach * Math.sin(tilt) * f, reach * Math.cos(tilt) * f);
        const tooth = polar(point(k / 9 - 0.05), a + (k % 2 ? 1 : -1) * 1.57, 0.061 * scale);
        s.face(point(k / 9), point(k / 9 + 0.09), tooth, 0xe4b657);
      }
      s.paint('blade');
    }
    const c = pick(rng, !juvenile && i >= fansPerPlant - 2 ? straw : i < 6 ? fans.slice(2) : fans),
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
      s.face(center, l, crease, c, [0.39, 0.8, 1.08], [0.5, 0, 0, 0.56, 0.5, 0.47]);
      s.face(center, crease, r, c, [0.45, 1.26, 0.86], [0.5, 0, 0.5, 0.47, 1, 0.56]);
      s.face(l, tip, crease, c, [0.8, 1.24, 1.08], [0, 0.56, 0.5, 1, 0.5, 0.47]);
      s.face(crease, tip, r, c, [1.26, 1.64, 0.86], [0.5, 0.47, 0.5, 1, 1, 0.56]);
    }
    s.paint();
  }
  if (!juvenile && !distant && !postFire) {
    // Old fans hang in split, papery strips below the green crown.
    const dry = mulberry32(Math.floor(scale * 713) + fansPerPlant);
    for (let i = 0; i < 6; i++) {
      const a = 2.4 * i + 0.53;
      const stem = polar(base, a, 0.69 * scale, (0.12 + dry() * 0.2) * scale);
      s.rod(0xb18a4b, base, stem, 0.034 * scale, 0.019 * scale, 4);
      for (let k = -6; k <= 6; k++) {
        const dir = a + k * 0.19;
        const bend = polar(stem, dir, scale * (0.32 + dry() * 0.21), 0.023 * scale);
        const right = polar(bend, dir + 1.57, 0.059 * scale);
        const tip = polar(bend, dir, scale * (0.11 + dry() * 0.19), -scale * (0.23 + 0.33 * dry()));
        const c = pick(dry, [0x957747, 0xb29462, 0xceb686, 0x997348]);
        s.face(stem, bend, right, c, [0.42, 1.06, 0.79]);
        s.face(bend, tip, right, c, [1.06, 0.53, 0.79]);
      }
    }
  }
  if (phase === undefined || juvenile) return;
  const flowering = phase === 1, fruit = phase > 1;
  for (let i = 0; i < (postFire ? 6 : distant ? 1 : 3); i++) {
    const a = i * 2.4 + 0.53;
    const at = (f: number) => polar(base, a, f * scale * (fruit ? 1.51 : 1.22),
      scale * (f * (fruit ? 0.89 : 1.57) + 0.33 * Math.sin(f * Math.PI)));
    for (const t of [0, 0.5]) s.rod(0xcbac54, at(t), at(t + 0.5), scale * 0.027, scale * 0.017, 5);
    for (let j = 0; j < (distant ? 4 : 9); j++) {
      const node = at(0.51 + j * 0.058), dir = a + j * 2.4;
      const r = scale * (0.33 - j * 0.017) * (phase === 0 ? 0.36 : 1);
      const bud = (k: number) => polar(node, dir, r * k, r * k * (fruit ? -0.92 : 0.94));
      s.rod(0xdcba59, node, bud(1), 0.019 * scale, 0.01 * scale, 3);
      for (let k = 1; k <= (fruit ? 3 : 5); k++) {
        const size = scale * (fruit ? 0.072 : flowering ? 0.053 : 0.035);
        const tint = phase === 0 ? 0xbeca53 : flowering ? (k % 2 ? 0xfffae6 : 0xffda78) : phase === 2 ? 0xfcb830 : 0x392443;
        const b = polar(bud(k / (fruit ? 3 : 5)), dir + k * 2.4, size * 0.51);
        s.ball(tint, b, [size, size * 1.24, size], undefined, 3);
      }
    }
  }
}

/** Natal has an open, branching panicle. Cogon carries a dense cylindrical plume. */
function grasses(s: Shapes, rng: Rng, pink: boolean, frost: boolean, lite: boolean, phase: Phase) {
  const dry = frost && !pink;
  for (let i = 0; i < (lite ? 45 : 65); i++) {
    const a = rng() * tau;
    const foot = polar(p, a, rng() * 0.29);
    const h = 0.44 + rng() * 0.87;
    const reach = 0.14 + rng() * 0.37;
    const width = (pink ? 0.028 : 0.056) * (0.61 + rng() * 0.55);
    const c = pick(rng, dry || (phase === 3 && (pink ? i % 3 : i % 6 === 0)) || i % 11 === 0 ? straw : sap);
    const mid = polar(foot, a, reach * 0.32, h * 0.61);
    const bend = 0.52 + rng() * 0.38;
    const tip = polar(foot, a, reach, h * (pink || dry ? bend : 1));
    for (const side of [-1, 1]) {
      const edge = polar(mid, a + side * 1.57, side < 0 && !pink ? width * 0.51 : width, -0.025);
      s.face(foot, mid, edge, c, [0.27, 1.12, 0.85]);
      s.face(edge, mid, tip, c, [0.85, 1.12, 1.43]);
    }
    if (!pink && !dry) {
      // A narrow white line runs off center along a cogon blade.
      const offset = polar(mid, a, 0.003, 0.003);
      const stripe = polar(offset, a + 1.57, 0.011);
      s.face(foot, stripe, offset, 0xd8e99c);
      s.face(stripe, tip, offset, 0xf8ffcf);
    }
  }
  const count = lite ? 10 : 14;
  for (let i = 0; i < count; i++) {
    const a = i * 2.4, height = 0.95 + Math.sin(i * 2.1) * 0.24 + i * 0.029;
    const at = polar(p, a, 0.15 + (i % 5) * 0.086, height);
    if (phase === 0) at[1] *= 0.61 + Math.sin(i * 3.87) * 0.135;
    const tint = phase === 0 ? 0x93ae4c : phase === 3 ? 0xab7735 : 0xd2a651;
    s.rod(tint, polar(p, a, 0.15), at, 0.015, 0.008, 4);
    const head = (f: number) => polar(at, a, f * f * (pink ? 0.2 : 0.113), f * 0.53);
    if (phase === 0) {
      const tip = polar(head(0.63), a, 0.075);
      s.rod(i % 2 ? 0xbccd60 : 0x9aba40, at, tip, 0.023, 0.003, 4);
      continue;
    }
    for (const t of [0, 0.5]) s.rod(tint, head(t), head(t + 0.5), 0.014, 0.007, 3);
    const parts = pink ? (lite ? 6 : 11) : (lite ? 5 : 8);
    for (let j = 0; j < parts; j++) {
      const f = j / parts, b = a + j * 2.4;
      const joint = head(f);
      const seed = pink ? polar(joint, b, (1.2 - f) * 0.122, 0.113) : polar(joint, b, 0.026, 0.048);
      if (pink) s.rod(tint, joint, seed, 0.008, 0.004, 3);
      // Open gaps as wind carries off the silky seeds. A few late heads
      // remain, so the two grasses can still be told apart at a distance.
      const spent = phase === 3 && (dry || i % 5 !== 0);
      if (spent && (i + j) % 5 !== 0) continue;
      if (!pink && phase === 2 && (i + j) % 3 === 0) continue;
      const gray = phase >= 2 && (i + j) % 5 !== 0;
      const color = spent ? 0xd4ae6e : pink ?
        (gray ? 0xebdde0 : (j % 2 ? 0xef507c : 0xff91a0)) : (j % 2 ? 0xfffdf0 : 0xfff2c8);
      const size = (pink ? 0.044 : 0.063) * (0.93 + Math.sin(f * Math.PI) * 0.39) * (spent ? 0.65 : 1);
      s.paint('fur').ball(color, seed, [size, size * (pink ? 1.58 : 1.71), size],
        [Math.cos(b) * 0.38, 0, -Math.sin(b) * 0.38], 3);
      s.paint();
      for (let k = 0; k < (lite ? 2 : 6); k++) {
        const dir = b + k * 2.4;
        const hair = polar(seed, dir, size * (phase === 2 ? 1.9 : 1.06), size * (1.6 + Math.sin(k * 2.4) * 0.53));
        s.face(polar(seed, dir - 1.57, size * 0.56), hair, polar(seed, dir + 1.57, size * 0.56), color, [0.73, 1.5, 0.93]);
      }
    }
  }
}

function rosemary(s: Shapes, rng: Rng, lite: boolean, phase: Phase, juvenile = false) {
  const count = juvenile ? 16 : lite ? 33 : 55;
  for (let i = 0; i < count; i++) {
    const a = i * 2.4, tilt = (i / count) * 1.3;
    const len = 1.27 + rng() * 0.68;
    const stem = polar(p, a, 0.23, 0.21);
    const point = (f: number) => polar(stem, a, Math.sin(tilt) * len * 0.63 * f, Math.cos(tilt) * len * f);
    s.rod(0x76542c, p, stem, 0.042, 0.025, 5);
    s.rod(0x665732, stem, point(1), 0.025, 0.008, 5);
    const c = pick(rng, [0x3b6941, 0x5d8249, 0x739243, 0x739d59]);
    for (let j = 0; j < 13; j++) {
      const q = point(0.21 + j * 0.065);
      const shade = j >= 10 && (juvenile || phase === 0) ? 0xb4ce4b : phase === 3 && j < 4 ? 0x98592d : c;
      for (let k = 0; k < 4; k++) {
        const angle = j * 0.72 + k * tau / 4, r = 0.154 - j * 0.005;
        const tip = polar(q, angle, r, 0.147);
        const left = polar(q, angle - 0.33, r * 0.56, 0.079);
        const right = polar(q, angle + 0.33, r * 0.56, 0.079);
        s.face(q, tip, right, shade, [0.42, 1.39, 0.95]);
        if (!lite) s.face(q, left, tip, shade, [0.42, 0.81, 1.39]);
      }
      // Small axillary flowers rather than long spikes of culinary rosemary.
      if (juvenile || j < 6 || j > 11 || (i + j) % 3 !== 0) continue;
      if (phase === 1 || phase === 2) {
        const fruit = phase === 2;
        const b = a + j * 2.4, r = fruit ? 0.064 : 0.037;
        const center = polar(q, b, r + 0.043, 0.039);
        s.rod(stemBrown, q, center, 0.012, 0.01, 3);
        const color = fruit ? (j % 2 ? 0xd8bc44 : 0xcf5436) : 0xa4472a;
        s.ball(color, center, [r, r, r], undefined, 3);
        if (!fruit) s.ball(0xffce52, polar(center, b, 0.024, 0.03), [0.022, 0.023, 0.022], undefined, 3);
      }
    }
  }
}

const stemBrown = 0x8f6332;

/** Alternate heart-shaped blades with veins radiating from the petiole. */
export function heart(s: Shapes, q: Point, dir: number, r: number, tint: number, lite: boolean) {
  const at = (x: number, y: number, z: number) => polar(polar(q, dir, r * z, r * y), dir + 1.57, r * x);
  const center = at(0, -0.43, 0.49), tip = at(0, -1.18, 0.63);
  s.paint('blade');
  for (const side of [-1, 1]) {
    const u = (side + 1) / 2;
    const top = at(side * 0.29, 0.21, 0.146);
    const rim = at(side * 0.61, -0.05, 0.29);
    const edge = at(side * 0.46, -0.57, 0.39);
    s.face(q, top, center, tint, [0.71, 1.27, 1], [0.5, 0, u, 0.02, 0.5, 0.52]);
    s.face(top, rim, center, tint, [1.27, 1.12, 1], [u, 0.02, u, 0.42, 0.5, 0.52]);
    s.face(rim, edge, center, tint, [1.12, 0.91, 1], [u, 0.42, u, 0.63, 0.5, 0.52]);
    s.face(edge, tip, center, tint, [0.91, 0.77, 1], [u, 0.63, 0.5, 1, 0.5, 0.52]);
    if (!lite) {
      s.paint();
      s.face(q, at(side * 0.024, -0.016, 0.031), top, 0xcada61);
      s.face(at(0, -0.415, 0.498), at(side * 0.059, -0.41, 0.5), edge, 0xb9d454);
      s.paint('blade');
    }
  }
  s.paint();
}

function vine(s: Shapes, rng: Rng, host: Point, phase: Phase, lite: boolean, work?: VineCareProgress) {
  const dry = phase === 3;
  for (let i = 0; i < 4; i++) {
    let prev = p;
    for (let j = 1; j <= 22; j++) {
      const f = j / 22;
      const a = i * 1.57 + f * 8;
      const point = polar([host[0] * f, host[1] * f, host[2] * f], a, 0.15 + f * 0.68, -0.47 * Math.sin(f * Math.PI));
      // A rescued stem stays severed when the player saves and steps away.
      if (work?.cuts.includes(i) && (j === 6 || j === 7)) {
        prev = point;
        rng();
        continue;
      }
      s.paint().rod(dry ? stemBrown : 0x5b8430, prev, point, 0.035, 0.029, lite ? 3 : 5);
      const c = pick(rng, [0x488a25, 0x75b630, 0x9dc432]);
      const dir = a + (j % 2 ? 0.87 : -0.87);
      if (j > 1 && (!dry || j % 4 === 0)) {
        const petiole = polar(point, dir, 0.178, 0.076);
        s.rod(dry ? stemBrown : 0x78953d, point, petiole, 0.015, 0.009, 3);
        heart(s, petiole, dir, phase === 0 ? 0.217 : 0.332, dry ? 0xb5772b : c, lite);
      }
      if (phase !== 0 && j % 6 === 3 && !work?.bagged.includes(i % 3)) {
        const r = phase === 1 ? 0.054 : 0.124;
        const fallen = dry && j < 16;
        const bulb = fallen ? polar(p, a, 0.33 + j * 0.031, r * 0.72) : polar(point, a, r * 0.77, -r * 0.71);
        s.paint('cork').ball(phase === 1 ? 0x9aab4c : 0x9b612c, bulb, [r, r * 1.09, r * 0.91], undefined, lite ? 3 : 7);
        if (!lite) for (let k = 0; k < 3; k++) {
          s.ball(0xb78043, polar(bulb, k * 2.4, r * 0.92, k * r * 0.26), [r * 0.19, r * 0.18, r * 0.19], undefined, 3);
        }
      }
      prev = point;
    }
  }
  s.paint();
}

export interface PlantOptions extends Omit<PlantState, 'form' | 'phase'> {
  stems?: number;
  phase?: Phase;
  frost?: boolean;
  host?: Point;
  care?: VineCareProgress;
  lite?: boolean;
}

export function plant(kind: PlantForm, id: number, options: PlantOptions = {}) {
  const rng = mulberry32(id * 7223 + 65), s = new Shapes();
  const { phase = cycles[kind].guide, lite = false, juvenile, charred, postFire } = options;
  if (kind === 'palmetto') palmetto(s, rng, p, 1, false, phase, juvenile, postFire);
  else if (kind === 'rosemary') rosemary(s, rng, lite, phase, juvenile);
  else if (kind === 'airpotato') vine(s, rng, options.host ?? [0, 2.54, 0], phase, lite, options.care);
  else if (kind === 'cogon' || kind === 'natal') grasses(s, rng, kind === 'natal', !!options.frost, lite, phase);
  else if (kind === 'pine') sandPine(s, rng, p, 4.8, phase);
  else if (kind === 'wiregrass') wiregrass(s, rng, p, 1.32, phase);
  else if (juvenile) sapling(s, kind, !!charred, phase);
  else {
    const branches = tree(s, rng, kind, options.stems ?? (kind === 'thicket' ? 2 : 3), lite, phase, options.olderOnLeft);
    const mesh = s.mesh();
    mesh.geometry.userData.branches = branches;
    return mesh;
  }
  return s.mesh();
}
