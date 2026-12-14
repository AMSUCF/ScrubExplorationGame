import * as T from 'three';
import { BINS, type Bin } from '../../systems/minigames/sorting';
import type { BagItem } from '../../systems/state';
import { debris } from '../props';
import { makeBot } from '../robot';
import { group, Shapes } from '../shapes';
import { bulbil } from './vines';
import { Closeup, point } from './view';

const PAINT = [0x189e80, 0x438bc2, 0xf3ad29, 0x68567c, 0xd94936];
const slot = (i: number) => 54 + 108 * i;

function piece(kind: BagItem) {
  const mesh = kind === 'bulbil' ? bulbil() : debris(kind, 2);
  mesh.geometry.center();
  const size = new T.Box3().setFromObject(mesh).getSize(new T.Vector3());
  mesh.scale.setScalar(98 / Math.max(size.x, size.y, size.z));
  mesh.rotation.set(.36, kind === 'fence' ? 1.1 : -.35, kind === 'bottle' ? .41 : -.18);
  return mesh;
}

export function recyclingStation(view: Closeup, surface: HTMLElement, item: HTMLElement, items: BagItem[]) {
  view.clearing(473, 326, .47, 32);
  const bot = makeBot(view.ground);
  bot.root.position.set(...view.at(101, 219));
  bot.root.scale.setScalar(104);
  bot.root.rotation.y = .27;
  const unit = group(view.ground, ...view.at(270, 303));
  const belt = new Shapes().paint('enamel');
  for (const x of [-221, 221]) {
    belt.box(0x2e655a, [x, 42, 0], [26, 89, 64], 6);
    belt.box(0x24433b, [x, 6, 0], [47, 14, 91], 5);
    view.shadow(x + 270, 303, 97);
  }
  belt.box(0x257e70, [0, 74, 0], [530, 45, 116], 14);
  belt.box(0x23383b, [0, 95, 0], [520, 22, 101], 9);
  belt.box(0xffb126, [0, 91, 57], [522, 8, 6], 2);
  for (let x = -244; x <= 246; x += 35) {
    belt.rod(0x68938b, [x, 73, 56], [x, 73, 60], 8);
    belt.rod(0xc9d6c5, [x, 73, 60], [x, 73, 61], 4, 4, 6);
  }
  unit.add(belt.mesh(.08));
  const rollers = new Shapes().paint('enamel');
  for (let x = -245; x <= 245; x += 20) rollers.rod(0x63817d, [x, 104, -46], [x, 104, 46], 9.5, 9.5, 12);
  const track = rollers.mesh(.12);
  unit.add(track);

  const bins = PAINT.map((color, i) => {
    const bin = new Shapes().paint('enamel');
    bin.box(color, [0, 45, 0], [89, 87, 69], 7);
    bin.box(0x273938, [0, 89, 0], [81, 2, 66], 1);
    for (const side of [-1, 1]) {
      bin.box(color, [side * 43, 92, 0], [10, 12, 79], 4);
      bin.box(color, [0, 92, side * 35], [94, 12, 10], 4);
      bin.box(0x213b38, [side * 30, 7, 0], [14, 14, 58], 4);
    }
    bin.box(0xf9f0d3, [0, 55, 35], [46, 40, 5], 2.5);
    // Two chevrons mark each collection slot.
    for (const y of [54, 65]) for (const side of [-1, 1]) {
      bin.rod(0x194c45, [side * 12, y, 39], [0, y - 8, 39], 2.5);
    }
    const mesh = bin.mesh(.06);
    mesh.position.set(...view.at(slot(i), 415));
    view.ground.add(mesh);
    view.shadow(slot(i), 415, 160, 135);
    return mesh;
  });
  const pieces = items.map(kind => {
    const parent = group(view.scene);
    parent.add(piece(kind));
    parent.visible = false;
    return parent;
  });
  let active = 0;
  const flying = new Map<T.Group, { x: number; y: number; bin: number; start: number }>();
  function align(body: T.Group) {
    // Let the real touch target drive the object, including CSS drag offsets.
    const box = surface.getBoundingClientRect(), hit = item.getBoundingClientRect();
    if (!box.width) return;
    const scale = 540 / box.width;
    body.position.set(...point((hit.x + hit.width / 2 - box.x) * scale, (hit.y + hit.height / 2 - box.y) * scale, 460));
  }
  view.mount(surface, 540, time => {
    const t = view.reduced ? 0 : time;
    const body = pieces[active];
    const held = item.classList.contains('held');
    if (body) {
      align(body);
      body.visible = true;
      body.rotation.z = Math.sin(3 * t) * (held ? .1 : .036);
    }
    bot.animate(t, 0, !body, held && !view.reduced);
    bot.head.rotation.y = body ? (body.position.x - 250) * .002 : 0;
    if (active && !held && body && !view.reduced) track.position.x = parseFloat(item.style.left) * 5.4 % 20 - 10;
    bins.forEach(b => b.scale.y = 1);
    for (const [part, flight] of flying) {
      const f = Math.min(1, (performance.now() - flight.start) / 375);
      const goal = flight.bin < 0 ? 615 : slot(flight.bin);
      part.position.x = flight.x + (goal - flight.x) * f;
      part.position.y = flight.y + (-335 - flight.y) * f + Math.sin(f * Math.PI) * 76;
      part.scale.setScalar(1 - f * f);
      part.rotation.z = f * 3;
      if (flight.bin >= 0 && f > .5) bins[flight.bin].scale.y -= Math.sin((f - .5) * Math.PI * 2) * .09;
      if (f >= 1) { part.visible = false; flying.delete(part); }
    }
  });
  return (id: Bin | null) => {
    const part = pieces[active++];
    if (view.reduced) { part.visible = false; return; }
    align(part);
    const { x, y } = part.position;
    flying.set(part, { x, y, bin: BINS.findIndex(b => b.id === id), start: performance.now() });
  };
}
