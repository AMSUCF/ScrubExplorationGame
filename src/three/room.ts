import * as T from 'three';
import { HomeItem, ROOM_SIZES } from '../data/home';
import { currentLayout } from '../systems/home';
import { GameState } from '../systems/state';
import { animal } from './wildlife';
import { PlayView, targetKey } from './play';
import { contact, group, Point, polar, Shapes } from './shapes';
import { landscapeLighting } from './landscape';
import { plant } from './flora';

const wood = 0xb9733e,
  cream = 0xffedc6,
  teal = 0x388b7b,
  dark = 0x245049;
const flat: Point = [1.57, 0, 0];
function shell(w: number, h: number) {
  const s = new Shapes();
  s.box(wood, [w / 2, -0.31, (2 + h) / 2], [w + 0.26, 0.54, h - 1.71], 0.145);
  for (let i = 0; i < (h - 2) * 2; i++) {
    const width = w / 4;
    for (let j = 0; j < 4; j++)
      s.box(
        [0xe4af71, 0xe9b778, 0xd69a5b, 0xedbd83][(j + 3 * i) % 4],
        [(j + 0.5) * width, -0.057, 2.25 + i * 0.5],
        [width - 0.019, 0.11, 0.48],
        0.018,
        undefined,
        1,
      );
  }
  s.box(0xffdc96, [w / 2, 1.51, 1.88], [w, 3.09, 0.22]);
  for (let j = 0; j < w; j++) s.box(cream, [j + 0.49, 1.48, 2.008], [0.91, 3, 0.046]);
  for (const y of [0.28, 2.98]) {
    s.box(wood, [w / 2, y, 2.028], [w, 0.29, 0.142], 0.033);
    s.box(teal, [w / 2, y + 0.136, 2.061], [w, 0.067, 0.173], 0.026);
  }
  for (const side of [0, w]) {
    s.box(wood, [side, 1.51, 2.064], [0.28, 3.24, 0.28], 0.062);
    s.box(0xf2c185, [side, 0.392, (2 + h) / 2], [0.226, 0.786, h - 2], 0.065);
    s.box(teal, [side, 0.786, (2 + h) / 2], [0.287, 0.09, h - 1.98], 0.03);
  }
  const mid: Point = [w / 2, 0.02, (2 + h) / 2 + 0.195];
  s.ball(0x4e9377, mid, [2.59, 0.024, 1.409], undefined, 40);
  s.ball(0x96c778, [mid[0], 0.042, mid[2]], [2.37, 0.027, 1.18], undefined, 40);
  for (let j = -1; j <= 1; j++)
    s.ball(cream, [w / 2 + j * 0.37, 0.076, mid[2] - (j === 0 ? 0.2 : 0)], [0.16, 0.014, 0.423], [0, -0.79 * j, 0]);
  s.box(wood, [6.19, 1.87, 2.271], [2.27, 0.126, 0.48], 0.051);
  for (let i = 0; i < w; i++) {
    const y = 2.93 - 0.332 * Math.abs(Math.sin(i * 1.3));
    s.rod(dark, [i + 0.5, 3.1, 2.28], [i + 0.5, y, 2.28], 0.014);
    s.ball(0xffda53, [i + 0.5, y, 2.28], [0.117, 0.151, 0.115]);
  }
  return s.mesh();
}

function furnishing(s: Shapes, item: HomeItem, state: GameState) {
  const index = item.index ?? 0;
  switch (item.kind) {
    case 'window':
      s.rod(0x7edbfa, [0, 1.62, 0], [0, 1.62, 0.12], 0.989, 0.989, 32);
      s.ring(wood, [0, 1.62, 0.14], 0.998, 0.101);
      for (const a of [0, Math.PI / 2]) s.box(cream, [0, 1.62, 0.154], [1.934, 0.092, 0.06], 0, [0, 0, a]);
      break;
    case 'door':
      s.box(teal, [0, 0.044, 0], [2, 0.081, 0.79], 0.036);
      for (const side of [-1, 1]) s.box(cream, [side * 0.209, 0.09, 0], [0.602, 0.031, 0.116], 0, [0, 0.632 * side, 0]);
      break;
    case 'cradle':
      s.box(0x71508a, [0, 0.192, 0], [1.96, 0.37, 1.27], 0.18);
      s.box(0xc484ad, [0, 0.374, 0], [1.892, 0.318, 1.27], 0.157);
      s.box(0x805696, [0, 0.645, -0.432], [1.963, 1.19, 0.457], 0.19);
      s.box(cream, [0, 0.624, -0.196], [1.536, 0.685, 0.342], 0.146);
      s.box(0x61eed8, [0, 0.227, 0.639], [1.17, 0.123, 0.082], 0.042);
      break;
    case 'monitor':
      s.box(teal, [0, 1.57, 0.139], [1.87, 1.531, 0.411], 0.184);
      s.box(cream, [0, 1.57, 0.258], [1.81, 1.423, 0.349], 0.146);
      s.box(0x143d3c, [0, 1.64, 0.374], [1.576, 1.044, 0.237], 0.119);
      for (let i = 0; i < 5; i++)
        s.rod(
          0x65ecac,
          [-0.603 + i * 0.251, 1.42 + [0, 0.21, 0.15, 0.46, 0.36][i], 0.5],
          [-0.352 + i * 0.251, 1.42 + [0.21, 0.15, 0.46, 0.36, 0.57][i], 0.5],
          0.046,
        );
      s.ball(0x45df7a, [0.499, 1.031, 0.427], [0.076, 0.074, 0.033]);
      break;
    case 'board':
      s.box(wood, [0, 1.61, 0.107], [2.656, 1.647, 0.161], 0.077);
      s.box(0xd49255, [0, 1.61, 0.194], [2.41, 1.417, 0.046]);
      for (let i = 0; i < Math.min(6, state.postcards.length + state.photos.length); i++) {
        const x = -0.76 + (i % 3) * 0.752,
          y = 1.971 - 0.65 * Math.floor(i / 3);
        s.box(cream, [x, y, 0.23], [0.564, 0.513, 0.026], 0, [0, 0, 0.09]);
        s.box(teal, [x, y, 0.253], [0.437, 0.334, 0.034]);
        s.ball(0xee5837, [x, y + 0.266, 0.253], [0.061, 0.068, 0.047]);
      }
      break;
    case 'bench':
      for (const x of [-0.78, 0.78]) for (const z of [-0.429, 0.429]) s.box(wood, [x, 0.413, z], [0.22, 0.829, 0.212]);
      s.box(wood, [0, 0.874, 0], [2.234, 0.222, 1.232], 0.065);
      s.box(0xefb165, [0, 0.966, 0], [2.264, 0.113, 1.246], 0.049);
      s.box(0xcd4536, [0.54, 1.245, 0], [0.792, 0.462, 0.648], 0.067);
      s.box(dark, [0.54, 1.52, 0], [0.252, 0.098, 0.142]);
      s.ring(0x52565c, [-0.559, 1.099, 0.048], 0.211, 0.066, flat);
      for (let i = 0; i < 9; i++)
        s.box(0x555d5b, polar([-0.559, 1.1, 0.048], i * 0.699, 0.269), [0.092, 0.094, 0.152], 0, [0, i * 0.699, 0]);
      break;
    case 'slot': {
      const tray = state.trays[index];
      s.rod(teal, [0, 0.025, 0], [0, 0.2, 0], 0.411);
      s.rod(tray?.watered ? 0x61d7e5 : 0x9cc4bd, [0, 0.18, 0], [0, 0.863, 0], 0.356, 0.396, 14);
      s.rod(cream, [0, 0.851, 0], [0, 0.96, 0], 0.401);
      s.rod(0x46372a, [0, 0.955, 0], [0, 0.977, 0], 0.304);
      if (tray?.seed) s.ball(0xb57847, [0, 1.013, 0], [0.129, 0.071, 0.091]);
      break;
    }
    case 'vase':
      s.rod(wood, [0, 0.013, 0], [0, 0.637, 0], 0.22, 0.29, 12);
      s.rod(0xe7a05d, [0, 0.613, 0], [0, 0.74, 0], 0.502, 0.478, 16);
      s.ball(0xff7235, [0, 0.958, 0], [0.257, 0.252, 0.247]);
      s.rod(0xdd5328, [0, 1.112, 0], [0, 1.266, 0], 0.156, 0.193);
      break;
  }
}

export class Room extends PlayView {
  private size: (typeof ROOM_SIZES)[number];
  constructor(
    private state: GameState,
    visit: (key: string) => void,
  ) {
    super();
    contact(this.bot.root, this.shade, 1.83, 1.47, 0.84);
    this.size = ROOM_SIZES[state.homeLevel];
    const { w, h } = this.size;
    const light = landscapeLighting(this.scene);
    light.sky.visible = false;
    light.follow(w / 2, h / 2);
    light.fog.density = 0;
    this.scene.background = new T.Color(0x244641);
    this.scene.add(shell(w, h));
    this.camera.fov = 30;
    state.returned.forEach((sp, i) => {
      const figure = animal(this.scene, sp).root;
      figure.position.set(5.48 + i * 0.47, 1.941, 2.371);
      figure.scale.setScalar(0.448);
      figure.rotation.y = 0.61;
    });
    for (const item of currentLayout(state)) {
      const root = group(this.scene, item.x, 0, item.y - 0.5),
        s = new Shapes();
      if (!item.bh && item.kind !== 'door') root.position.z = 2.08;
      furnishing(s, item, state);
      root.add(s.mesh(0.026));
      if (item.bh) contact(root, this.shade, item.bw * 1.6, 1.8, 0.69);
      if (item.kind === 'vase')
        state.vases[item.index ?? 0]?.forEach((kind, i) => {
          const sprig = plant(kind, i + 1, 1, false, false, undefined, true);
          sprig.scale.setScalar(0.155);
          sprig.position.y = 1.22;
          sprig.rotation.z = 0.43 * (1 - i);
          root.add(sprig);
        });
      if (item.kind === 'slot') {
        const tray = state.trays[item.index ?? 0];
        if (tray?.seed && tray.growth > 0) {
          const plantlet = plant(tray.seed, 1, 1, false, false, undefined, true);
          plantlet.position.y = 0.97;
          plantlet.scale.setScalar(tray.growth >= 2 ? 0.196 : 0.088);
          root.add(plantlet);
        }
      }
      if (!item.interactive) continue;
      const key = targetKey({ type: 'home', item });
      const wall = item.kind === 'board' || item.kind === 'monitor';
      this.register(
        key,
        root,
        wall || item.kind === 'door' ? 1 : item.bw * 0.48,
        wall ? 2.95 : item.kind === 'door' ? 0.14 : 1.22,
      );
      const name = {
        monitor: 'Wildlife',
        board: 'Memories',
        cradle: 'Recharge',
        bench: 'Workshop',
        door: 'Outside',
        slot: '',
        vase: '',
        window: '',
      }[item.kind];
      if (name) {
        const label = this.label(
          key,
          root,
          wall ? 2.75 : item.kind === 'bench' ? -0.92 : item.kind === 'door' ? -0.79 : 1.59,
          name,
          false,
          () => visit(key),
        );
        label.classList.add('room-label');
        label.setAttribute('aria-label', 'Visit ' + name);
      }
    }
  }
  height() {
    return 0;
  }
  draw(t: number, w: number, h: number) {
    this.begin(t, w, h);
    this.bot.crate.visible = !!this.state.crate;
    const { w: width, h: depth } = this.size;
    // Keep the table and door clear of the toolbar in a short, wide viewport.
    const usable = Math.max(h * 0.42, Math.max(h * 0.59, h - 184) - this.coachHeight);
    const span = this.coachAtSide ? w * 0.65 : w;
    const distance = Math.max(((width + 0.6) * h) / span, ((depth + 0.5) * h) / usable) * 1.94 + 2.55;
    const z = (depth + 2) / 2;
    this.camera.position.set(width / 2, distance * 0.677, z + distance * 0.736);
    this.camera.lookAt(width / 2, 1.12, z);
    this.finish(t);
  }
}
