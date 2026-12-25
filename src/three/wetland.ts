import { POND } from '../data/pond';
import { pick, type Rng } from '../systems/rng';
import { type Season } from '../systems/calendar';
import { type Point, polar, Shapes, tau } from './shapes';

const rise = (p: Point, h: number) => polar(p, 0, 0, h);

/** Broad fluted bases taper above the high-water stain. Vary each flute
 * continuously up the bole, so the ridges catch the low sun. */
function buttress(s: Shapes, root: Point, radius: number, height: number, a: number, knee = false) {
  const count = knee ? 8 : 24;
  const levels = knee ? [-0.25, 0.04, 0.21, 0.66, 1] : [-0.33, 0.06, 0.32, 0.68, 1.21, height];
  const widths = knee ? [1, 1.1, 0.89, 0.61, 0.16] : [2.43, 2.01, 1.61, 1.25, 1.03, 0.66];
  const wood = [0x65533d, 0x67533a, 0x786043, 0x806747, 0x806849];
  s.paint('bark');
  for (let k = 0; k < count; k++) {
    function at(i: number, j: number) {
      const dir = a + (i * tau) / count;
      const flute = Math.sin(dir * 6 + a) * 0.29 + Math.cos(dir * 9 - a) * 0.12;
      const f = j / (levels.length - 1);
      const r = widths[j] * radius * (1 + flute * (1 - f));
      return polar(
        polar(root, a, f * radius * 0.48),
        dir,
        r,
        levels[j] * (knee ? height : 1) + (j === 2 || j === 3 ? 0.038 * Math.sin(3 * dir + a) : 0),
      );
    }
    for (let j = 0; j < levels.length - 1; j++) {
      const l = at(k, j),
        r = at(k + 1, j),
        tip = at(k + 1, j + 1),
        left = at(k, j + 1);
      const c = wood[j],
        f = 0.97 + 0.26 * Math.sin(k * 7 + a);
      const lo = 0.42 + 0.58 * Math.min(1, j / 3),
        high = 0.42 + 0.58 * Math.min(1, (j + 1) / 3);
      const u = (k % 4) / 4;
      s.face(l, r, tip, c, [0.86 * f * lo, f * lo, f * high], [u, 0, u + 0.25, 0, u + 0.25, 1]);
      s.face(l, tip, left, c, [0.86 * f * lo, f * high, 0.86 * f * high], [u, 0, u + 0.25, 1, u, 1]);
    }
    if (knee) s.face(at(k, 4), at(k + 1, 4), rise(root, height * 1.03), 0x958164);
  }
  s.paint();
}

export function cypress(s: Shapes, rng: Rng, o: Point, h: number, season: Season, lite: boolean) {
  const lean = rng() * tau;
  const base = polar(o, lean, h * 0.022, h * 0.38);
  const crown = polar(base, lean, h * 0.062, h * 0.62);
  buttress(s, o, h * 0.043, h * 0.38, lean);
  s.paint('bark').rod(0x7a6953, base, crown, h * 0.031, 0.039, 9);
  const tones =
    season === 'fall'
      ? [0x91752d, 0xc46e32, 0x905c29, 0xad8e36, 0x745d2d]
      : [0x547a39, 0x618837, 0x6d9241, 0x3f732d, 0x416630];
  for (let j = 0; j < 19; j++) {
    const a = j * 2.4 + lean,
      f = j / 19;
    const stem = polar(base, lean, h * f * 0.062, h * f * 0.62);
    const reach = h * (0.16 + rng() * 0.099) * (1 - f * 0.74);
    const fork = polar(stem, a, reach * 0.53, 0.03 + f * 0.24);
    const end = polar(fork, a + 0.25, reach * 0.47, 0.24 + rng() * 0.34);
    s.paint('bark').rod(0x76634e, stem, fork, 0.072, 0.037, 5);
    s.rod(0x7d6a53, fork, end, 0.041, 0.011, 5);
    s.paint();
    for (let k = 0; k < 4; k++) {
      const dir = a + (k - 1.5) * 0.81;
      const tip = polar(k % 2 ? fork : end, dir, 0.34 + rng() * 0.39, 0.22 + rng() * 0.42);
      s.rod(0x695743, k % 2 ? fork : end, tip, 0.024, 0.005, 4);
      if (season === 'winter') continue; // Deciduous despite the needles.
      const tint = pick(rng, tones);
      const size = 0.34 + 0.34 * rng();
      if (k % 2 === 0) {
        s.paint('canopy').ball(tint, tip, [size * 1.06, size * 0.44, size * 0.9], [0.12, a, -0.21], 3, 0.66);
        s.paint();
      }
      for (let b = 0; b < (lite ? 6 : 12); b++) {
        s.detail(b >= 4);
        const d = b * 2.4,
          q = polar(tip, d, size * (0.56 + rng() * 0.84), size * (rng() - 0.29));
        const left = polar(q, d - 1.57, 0.063),
          right = polar(q, d + 1.57, 0.063);
        const point = polar(q, d, 0.17, -0.13);
        s.paint('blade');
        s.face(tip, left, point, tint, [0.47, 1.18, 1.57], [0.5, 0, 0, 0.71, 0.5, 1]);
        s.face(tip, point, right, tint, [0.53, 1.41, 1.09], [0.5, 0, 0.5, 1, 1, 0.71]);
        s.paint();
        s.detail(true);
        if (b % 2 === 0)
          for (const side of [-1, 1]) {
            for (let l = 0; l < 3; l++) {
              const u = polar(q, d, l * 0.05, -l * 0.034);
              s.face(
                u,
                polar(u, d + side * 0.94, 0.129 - l * 0.026, -0.048),
                polar(u, d, 0.064, -0.05),
                tint,
                [0.67, 1.77, 1.26],
              );
            }
          }
      }
      s.detail(false);
    }
    // A few tangled curtains of Spanish moss hang from the outer forks.
    if (j < 10 && j % 3 !== 1) {
      for (let i = 0; i < (lite ? 8 : 16); i++) {
        const start = polar(fork, a, i * 0.026, 0.018 * i);
        const drop = 0.38 + rng() * 1.2;
        let last = start;
        for (let k = 1; k <= 5; k++) {
          const p = polar(start, i + k * 2.3, 0.037 * rng(), -k * drop * 0.2);
          s.face(
            last,
            p,
            polar(p, a + 1.1, 0.025 * (1 - k * 0.14), 0.026),
            i % 3 ? 0x93a284 : 0xb3b593,
            [0.65, 1.1, 0.94],
          );
          last = p;
        }
      }
    }
  }
}

export function knees(s: Shapes, rng: Rng, o: Point) {
  const a = rng() * tau;
  for (let j = 0; j < 4; j++) {
    const p = polar(o, a + rng() * 0.85, j * 0.29);
    // Roots can follow the bank, but never poke through the planks or curb.
    if (Math.abs(p[2] - POND.crossing) < 1.05) {
      p[2] = POND.crossing + Math.sign(o[2] - POND.crossing) * (1.05 + .07 * j);
    }
    buttress(s, p, 0.06 + rng() * 0.09, 0.22 + rng() * 0.42, a + j, true);
  }
}

/** Pickerelweed with heart-shaped leaves and violet flower spikes. */
export function marginPlants(s: Shapes, rng: Rng, o: Point, flowering: boolean) {
  for (let j = 0; j < 18; j++) {
    const a = j * 2.4,
      len = 0.28 + rng() * 0.68;
    const b = polar(o, a, 0.2 * rng());
    const neck = polar(b, a, len * 0.22, len * 0.66);
    const tip = polar(neck, a, 0.2, len * 0.44);
    const color = pick(rng, [0x407743, 0x568533, 0x649947, 0x93ad45]);
    if (j % 3) {
      s.face(b, polar(neck, a + 1.57, 0.028), tip, color, [0.25, 0.88, 1.37]);
      s.face(b, tip, polar(neck, a - 1.57, 0.028), color, [0.22, 1.55, 0.95]);
    } else {
      s.rod(0x72893b, b, neck, 0.013, 0.009, 3);
      for (const side of [-1, 1]) {
        const lobe = polar(neck, a + side * 1.91, 0.096, -0.068);
        const mid = polar(neck, a + side * 1.22, 0.138, 0.103);
        s.face(neck, lobe, mid, color, [0.64, 0.82, 1.24]);
        s.face(neck, mid, tip, color, [0.61, side > 0 ? 1.29 : 1.02, 1.41]);
      }
    }
  }
  if (!flowering) return;
  for (let j = 0; j < 3; j++) {
    const stem = polar(o, j * 2.4, 0.16, 0.89 + rng() * 0.24);
    s.rod(0x778333, o, stem, 0.014, 0.009, 4);
    for (let k = 0; k < 18; k++) {
      const floret = polar(stem, k * 2.4, 0.042 - 0.0017 * k, 0.013 * k);
      s.ball(k % 3 ? 0x9265ce : 0xbfa6fa, floret, [0.034, 0.032, 0.035], undefined, 3);
    }
  }
}

/** Notched pads, radiating veins and concentric, pointed petals. */
export function waterLily(s: Shapes, p: Point, a: number, size: number, bloom: boolean, rng: Rng) {
  const color = pick(rng, [0x52963e, 0x789d36, 0x7fa640, 0x94ae4c, 0x69953a]);
  const edge = (i: number) =>
    polar(p, a + 0.155 + ((tau - 0.31) * i) / 22, size, 0.005 + 0.003 * Math.sin((i * 3 * tau) / 22 + a));
  for (let i = 0; i < 22; i++) {
    const b = edge(i),
      c = edge(i + 1);
    s.face(p, b, c, color, [0.58, 0.99, 0.96]);
    if (i % 2 === 0) s.face(rise(p, 0.002), b, polar(b, a + i * 0.29 + 1.57, 0.005), 0xc1c765);
    s.face(b, c, rise(b, -0.017), 0x964225);
    s.face(rise(c, -0.017), rise(b, -0.017), c, 0x753825);
  }
  if (!bloom) return;
  const r = size * 0.75,
    start = rise(p, 0.048);
  for (let i = 0; i < 23; i++) {
    const angle = a + i * 2.4,
      f = i / 23;
    const tip = polar(start, angle, r * (1 - f * 0.68), r * (0.28 + 0.68 * f));
    const mid = polar(start, angle, r * (0.49 - 0.3 * f), r * (0.06 + 0.36 * f));
    for (const side of [-1, 1]) {
      const l = polar(mid, angle + side * 1.57, r * 0.154, r * 0.045);
      s.face(start, l, mid, 0xffecaf, [0.62, 1.16, 0.79]);
      s.face(l, tip, mid, 0xfffef0, [1.13, 1.36, 0.9]);
    }
  }
  s.ball(0xffbb21, rise(start, r * 0.47), [r * 0.27, r * 0.22, r * 0.27], undefined, 8);
}
