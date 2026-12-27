import * as T from 'three';
import { mulberry32 } from '../systems/rng';

// Each swatch modulates the underlying vertex paint. Keep the top left tile
// white so an unpainted screw or eye can share the same draw as the wood.
const tiles = {
  plain: 0, enamel: 1, wood: 2, bark: 3,
  canopy: 4, feathers: 5, fur: 6, scales: 7,
  check: 8, cloth: 9, sprigs: 10, glass: 11,
  blade: 12, shingle: 13, cork: 14, rings: 15,
};
export type Paint = keyof typeof tiles;
const size = 256;
const margin = 12;
const inset = margin / size;
const span = 1 - 2 * inset;
const grid = 4;

/** Inset every tile. Three's UV origin is bottom left and canvas starts at the top. */
export function paintUV(out: number[], paint: Paint, u: number, v: number) {
  const id = tiles[paint];
  const x = (id % grid + inset + T.MathUtils.clamp(u, 0, 1) * span) / grid;
  const y = 1 - (Math.floor(id / grid) + inset + (1 - T.MathUtils.clamp(v, 0, 1)) * span) / grid;
  out.push(Math.round(x * 65535), Math.round(y * 65535));
}

type Brush = CanvasRenderingContext2D;
function swatch(c: Brush, kind: Paint) {
  const rng = mulberry32(1021 + tiles[kind]);
  const dab = (x: number, y: number, w: number, h: number, a: number, ink: string) => {
    c.fillStyle = ink;
    c.beginPath();
    c.ellipse(x, y, w, h, a, 0, Math.PI * 2);
    c.fill();
  };
  const stroke = (path: string, ink: string, width: number) => {
    c.strokeStyle = ink;
    c.lineWidth = width;
    c.stroke(new Path2D(path));
  };
  c.lineCap = 'round';
  if (kind === 'wood' || kind === 'bark') {
    if (kind === 'bark') {
      c.translate(size, 0);
      c.rotate(Math.PI / 2);
    }
    if (kind === 'bark') {
      // Deep longitudinal furrows, short plates and patches of gray-green crust.
      c.fillStyle = '#e0d2bf';
      c.fillRect(0, 0, size, size);
      for (let j = 0; j < 105; j++) {
        const y = rng() * size, x = rng() * size, len = 15 + rng() * 102, w = 1 + rng() * 6;
        const begin = x - len * .5;
        const a = y + 3 * Math.sin(j * 3), b = y + 6 * Math.cos(j * 4);
        const fissure = `M${begin} ${a} Q${x} ${b} ${x + len * .5} ${y}`;
        stroke(fissure, '#4f342555', w);
        stroke(fissure, '#4126207a', w * .32);
        stroke(`M${begin} ${a + w} Q${x} ${b + w} ${x + len * .5} ${y + w}`, '#fffbda72', w * .49);
      }
      for (let k = 0; k < 9; k++) {
        const x = rng() * size, y = rng() * size;
        for (let j = 0; j < 64; j++) {
          dab(x + Math.sin(j) * rng() * 27, y + Math.cos(j) * rng() * 15, 1 + rng() * 4, 1 + rng() * 2, j,
            j % 4 === 0 ? '#d9e7c274' : '#82987762');
        }
      }
      return;
    }
    // Lines fork and flow around the knots, like gouges on a woodcut.
    for (let j = -3; j < 31; j++) {
      const y = j * 9 + rng() * 4;
      const line = new Path2D();
      for (let x = -4; x <= size + 4; x += 4) {
        const bend = (u: number, v: number) => (y - v) * 1.9 * Math.exp(-(((x - u) / 37) ** 2 + ((y - v) / 14) ** 2));
        line.lineTo(x, y + 4 * Math.sin(x * 0.042 + y * 0.04) + bend(73, 75) + bend(184, 178));
      }
      c.strokeStyle = j % 3 ? '#88453135' : '#73351456';
      c.lineWidth = 1 + rng() * 4;
      c.stroke(line);
    }
    for (const [x, y] of [[73, 75], [184, 178]]) {
      c.save();
      c.translate(x, y);
      c.rotate(-0.1);
      dab(0, 0, 23, 10, 0, '#f5d9af');
      stroke('M-25 2 Q-5 -21 22 -3 C10 15 -23 8 -12 0 Q-4 -6 8 -2', '#704025a8', 3.5);
      c.restore();
    }
  } else if (kind === 'rings') {
    for (let j = 1; j < 11; j++) {
      c.strokeStyle = j % 3 === 0 ? '#83422d99' : '#a451344a';
      c.lineWidth = 2 + rng() * 4;
      c.beginPath();
      c.ellipse(128 + Math.sin(j) * 4, 128 - Math.cos(j) * 3, 12 * j, 11 * j, j * 0.3, 0, Math.PI * 2);
      c.stroke();
    }
  } else if (kind === 'canopy' || kind === 'feathers' || kind === 'scales') {
    const leafy = kind === 'canopy', scales = kind === 'scales';
    const cols = scales ? 12 : leafy ? 17 : 9, rows = scales ? 9 : leafy ? 10 : 6;
    const w = (size - 2 * margin) / cols, h = (size - 2 * margin) / rows;
    for (let j = rows + 1; j >= -1; j--) {
      for (let i = 0; i < cols; i++) {
        // Repeat the same brush across the wrap seam on a sphere or cylinder.
        const x = margin + (i + (j % 2) / 2 + (rng() - 0.5) * 0.35) * w;
        const y = margin + h * (j + (rng() - 0.5) * 0.44);
        const angle = (rng() - 0.5) * (leafy ? 1.5 : 0.4);
        const tone = rng();
        for (const pos of [x, x - w * cols, x + w * cols]) {
          if (pos < -w || pos > size + w) continue;
          c.save();
          c.translate(pos, y);
          c.rotate(angle);
          c.scale(w / 24, h / 36);
          dab(0, 5, 14, 27, 0, leafy ? '#15483c96' : '#17294d66');
          dab(0, 0, 13, 27, 0, tone > 0.62 ? '#fffef2' : tone > 0.3 ? '#e6eddc' : '#cddfcf');
          if (!scales) stroke('M-3 -14 Q-6 6 1 18', leafy ? '#36703972' : '#335c8e5c', 2);
          dab(6, 9, 2, 9, 0.16, '#ffffffc2');
          c.restore();
        }
      }
    }
  } else if (kind === 'blade' || kind === 'shingle') {
    const leaf = kind === 'blade';
    for (let j = -1; j < 9; j++) {
      c.save();
      c.translate(128, j * 31);
      for (const side of [1, -1]) {
        c.scale(side, 1);
        stroke(leaf ? 'M0 33 Q76 8 132 -58' : 'M0 12 Q66 21 136 -10', '#38543249', leaf ? 5 : 3);
        stroke(leaf ? 'M0 23 Q76 -2 132 -68' : 'M0 2 Q66 11 136 -20', '#fffff1b3', 4);
      }
      c.restore();
    }
    if (leaf) {
      stroke('M125 250 L125 6', '#566b2577', 10);
      stroke('M131 250 L131 6', '#ffffff', 7);
    }
  } else if (kind === 'check' || kind === 'cloth') {
    for (const turn of [0, 1]) {
      if (turn) { c.translate(size, 0); c.rotate(Math.PI / 2); }
      for (let i = 0; i < size; i += 4) {
        c.fillStyle = '#5f34442b';
        c.fillRect(i, 0, 1.6, size);
        if (kind === 'check' && i % 64 === 0) {
          c.fillStyle = '#91313658';
          c.fillRect(i, 0, 30, size);
          c.fillStyle = '#65203977';
          c.fillRect(i + 38, 0, 3, size);
        }
      }
    }
  } else if (kind === 'sprigs') {
    for (let i = 0; i < 3; i++) for (let j = -1; j < 5; j++) {
      const x = 46 + 82 * i, y = 41 + j * 56 + (i % 2) * 27;
      dab(x - 10, y, 14, 5, 0.39, '#51885c70');
      dab(x + 10, y - 2, 14, 5, -0.54, '#51885c70');
      dab(x, y - 8, 5, 7, 0, '#ed884997');
      dab(x, y + 8, 1.7, 7, 0, '#5170447e');
    }
  } else if (kind === 'glass') {
    const wash = c.createLinearGradient(0, 0, 0, size);
    wash.addColorStop(0, '#7d9bb0');
    wash.addColorStop(0.61, '#fcfff8');
    wash.addColorStop(1, '#c1e7ec');
    c.fillStyle = wash;
    c.fillRect(0, 0, size, size);
    stroke('M18 177 L126 29 M131 218 L233 81', '#ffffff83', 19);
    stroke('M62 155 L127 66', '#ffffff97', 6);
    return;
  }
  const fur = kind === 'fur', cork = kind === 'cork';
  for (let i = 0; i < (fur ? 950 : 540); i++) {
    const x = rng() * size, y = rng() * size;
    const r = rng() * 2.6 + 0.45;
    const ink = i % 3 === 1 ? '#ffffffaa' : cork ? '#6a392172' : fur ? '#76312436' : '#824b2d1f';
    dab(x, y, r * 0.6, r * (fur ? 3.3 : 1.3), fur ? 0.45 * Math.sin(x / 30 + y / 80) : rng() * 3, ink);
  }
}

// A single small, mipmapped paint box lives for the page, including across
// specimen turns and resident replacement. No textures are fetched at play time.
let atlas: T.CanvasTexture | undefined;
export function paintMap() {
  if (atlas || typeof document === 'undefined') return atlas ?? null;
  const paper = document.createElement('canvas');
  paper.width = paper.height = grid * size;
  const c = paper.getContext('2d')!;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, paper.width, paper.height);
  for (const kind of Object.keys(tiles) as Paint[]) {
    const id = tiles[kind];
    if (!id) continue;
    c.save();
    c.translate((id % grid) * size, Math.floor(id / grid) * size);
    c.beginPath();
    c.rect(0, 0, size, size);
    c.clip();
    swatch(c, kind);
    c.restore();
  }
  atlas = new T.CanvasTexture(paper);
  atlas.colorSpace = T.SRGBColorSpace;
  // Plain faces sample one white texel. Anisotropic filtering can return
  // black for those zero-length UV gradients on some WebGL drivers.
  // Keep the default trilinear filter on this shared swatch sheet.
  return atlas;
}

export const sharedPaint = (map: T.Texture) => map === atlas;
