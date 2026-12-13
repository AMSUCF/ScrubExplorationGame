import * as T from 'three';
import { Shapes, group } from './shapes';

const cream = 0xfff2ce,
  mint = 0x52cab0,
  green = 0x177764,
  ink = 0x162d38,
  rubber = 0x263942,
  orange = 0xff8942;

/** One rig for the cover, the landing, the field and the greenhouse. Forward is +Z. */
export function makeBot(parent: T.Object3D, portrait = false) {
  const root = group(parent),
    body = group(root, 0, 0.34),
    head = group(body, 0, 0.52);
  const detail = portrait ? 32 : 10;
  const shell = new Shapes();
  shell.box(cream, [0, 0, 0], [1.13, 0.83, 0.84], 0.36, [0, 0, 0], portrait ? 8 : 3);
  shell.box(green, [0, -0.018, 0.106], [1.067, 0.752, 0.646], 0.31, [0, 0, 0], portrait ? 8 : 3);
  shell.box(ink, [0, -0.018, 0.152], [1.019, 0.698, 0.613], 0.301, [0, 0, 0], portrait ? 8 : 3);
  shell.box(0x213948, [0, -0.024, 0.185], [0.97, 0.647, 0.612], 0.3, [0, 0, 0], portrait ? 6 : 3);
  const smile = new Shapes();
  smile.ring(0x67f5d4, [0, 0, 0], 0.075, 0.013, [0, 0, Math.PI * 1.17], Math.PI * 0.66, 14);
  const mouth = smile.mesh(0.17, false);
  mouth.position.set(0, -0.045, 0.498);
  head.add(mouth);
  for (const side of [-1, 1]) {
    shell.ball(0xff936e, [0.335 * side, -0.121, 0.451], [0.064, 0.032, 0.024], [0, 0.38 * side, 0], detail);
    shell.rod(green, [0.51 * side, 0, -0.046], [0.59 * side, 0, -0.046], 0.176, 0.165, detail);
    shell.ball(mint, [0.586 * side, 0, -0.046], [0.074, 0.156, 0.156], [0, 0, 0], detail);
    shell.rod(cream, [0.65 * side, 0, -0.046], [0.667 * side, 0, -0.046], 0.082, 0.076, detail);
    shell.rod(green, [side * 0.298, 0.341, -0.04], [side * 0.309, 0.401, -0.04], 0.065, 0.052, detail);
  }
  head.add(shell.mesh(0.17));
  const eyes = group(head, 0, 0.025, 0.481);
  const glass = new Shapes();
  for (const side of [-1, 1]) {
    const x = side * 0.209;
    glass.ball(0x071e2b, [x, 0, 0], [0.113, 0.146, 0.028], [0, side * 0.115, 0], detail);
    glass.ball(0x4fe9c7, [x, 0.006, 0.017], [0.093, 0.121, 0.027], [0, side * 0.115, 0], detail);
    glass.ball(0x102736, [x, 0.018, 0.032], [0.073, 0.096, 0.025], [0, side * 0.115, 0], detail);
    glass.ball(0xfffefa, [x - 0.027, 0.066, 0.056], [0.029, 0.033, 0.009], [0, 0, 0], detail);
    glass.ball(0x9cfff2, [x + 0.032, -0.023, 0.056], [0.012, 0.013, 0.006], [0, 0, 0], 10);
  }
  const eyeMesh = glass.mesh(0.22);
  eyeMesh.material.emissive.setHex(0x06111a);
  eyes.add(eyeMesh);
  const ears: T.Group[] = [],
    arms: T.Group[] = [],
    wheels: T.Group[] = [];
  const chassis = new Shapes();
  chassis.ball(mint, [0, 0.052, 0], [0.377, 0.33, 0.302], [0, 0, 0], detail);
  chassis.rod(green, [0, 0.18, 0], [0, 0.253, 0], 0.281, 0.25, detail);
  chassis.rod(cream, [0, 0.19, 0], [0, 0.216, 0], 0.288, 0.29, detail);
  chassis.rod(0x128873, [0, 0.035, 0.276], [0, 0.035, 0.308], 0.113, 0.102, detail);
  chassis.ball(0xfcf6c7, [0.018, 0.047, 0.312], [0.036, 0.068, 0.011], [0, 0, -0.66], 14);
  chassis.rod(cream, [-0.05, -0.035, 0.32], [0.045, 0.075, 0.32], 0.008, 0.003);
  chassis.box(green, [0, 0.064, -0.295], [0.46, 0.33, 0.16], 0.07);
  chassis.box(cream, [0, 0.055, -0.343], [0.395, 0.262, 0.121], 0.044);
  for (let i = 0; i < 3; i++) chassis.box(green, [0, 0.115 - i * 0.055, -0.407], [0.226, 0.026, 0.012]);
  body.add(chassis.mesh(0.09));
  for (const side of [-1, 1]) {
    const ear = group(head, side * 0.309, 0.39, -0.04);
    const antenna = new Shapes();
    antenna.rod(ink, [0, 0, 0], [0, 0.255, 0], 0.021, 0.016, 12);
    antenna.rod(0xaf6a39, [0, 0.221, 0], [0, 0.252, 0], 0.039, 0.04, 14);
    antenna.ball(orange, [0, 0.286, 0], [0.079, 0.081, 0.079], [0, 0, 0], detail);
    antenna.ball(0xfff4af, [-0.023, 0.319, 0.064], [0.018, 0.019, 0.01], [0, 0, 0], 10);
    ear.add(antenna.mesh(0.23));
    ears.push(ear);
    const wheel = group(root, side * 0.29, 0.176, 0);
    const tread = new Shapes();
    tread.box(rubber, [0, 0, 0], [0.207, 0.348, 0.602], 0.101);
    for (let j = -2; j <= 2; j++) {
      for (const end of [-1, 1]) {
        const a = j * 0.36;
        tread.box(
          0x394951,
          [0, Math.sin(a) * 0.173, end * (0.127 + Math.cos(a) * 0.173)],
          [0.21, 0.044, 0.04],
          0.009,
          [-end * a, 0, 0],
          1,
        );
      }
    }
    for (const z of [-0.129, 0.129]) {
      tread.rod(ink, [0, 0, z], [side * 0.101, 0, z], 0.139, 0.144, detail);
      tread.rod(green, [side * 0.102, 0, z], [side * 0.118, 0, z], 0.113, 0.103, detail);
      tread.rod(mint, [side * 0.117, 0, z], [side * 0.126, 0, z], 0.076, 0.07, detail);
      tread.rod(cream, [side * 0.122, 0, z], [side * 0.135, 0, z], 0.036, 0.036, detail);
    }
    wheel.add(tread.mesh(0.035));
    wheels.push(wheel);
    const arm = group(body, side * 0.344, 0.087, 0.009);
    const limb = new Shapes();
    limb.ball(ink, [0, 0, 0], [0.108, 0.102, 0.106]);
    limb.rod(green, [0, -0.06, 0], [0, -0.21, 0], 0.069);
    limb.ball(cream, [0, -0.201, 0], [0.105, 0.131, 0.106], [0, 0, 0], detail);
    limb.rod(mint, [0, -0.267, 0], [0, -0.31, 0], 0.096, 0.083, detail);
    limb.ball(rubber, [0, -0.355, 0], [0.084, 0.077, 0.079]);
    limb.ball(rubber, [-side * 0.066, -0.332, 0.05], [0.04, 0.047, 0.042]);
    arm.add(limb.mesh(0.07));
    arms.push(arm);
  }
  const crate = group(root, 0, 0.46, -0.49);
  const basket = new Shapes();
  basket.box(0xe69955, [0, 0, 0], [0.85, 0.55, 0.38], 0.04);
  for (let i = -2; i <= 2; i++) basket.box(0x734124, [i * 0.14, 0, -0.191], [0.056, 0.313, 0.02]);
  for (const y of [-0.216, 0.216]) basket.box(0xffc577, [0, y, -0.208], [0.87, 0.08, 0.05]);
  crate.add(basket.mesh());
  crate.visible = false;
  function animate(t: number, speed = 0, happy = false, working = false) {
    const wobble = Math.sin(t * 16) * speed;
    body.position.y = 0.34 + 0.012 * Math.sin(t * 2.5) + 0.02 * wobble;
    body.rotation.x = working ? 0.29 + 0.11 * Math.sin(t * 18) : speed * 0.1;
    head.rotation.z = (portrait ? -0.095 : 0) + 0.045 * Math.sin(t * 1.7) + 0.035 * wobble;
    head.rotation.y = portrait ? 0.12 * Math.sin(t * 0.95) : 0.085 * Math.sin(t * 1.6);
    head.rotation.x = portrait ? 0.012 + 0.04 * Math.sin(t * 1.9) : -0.21 + 0.02 * Math.cos(t * 2);
    const blink = t % 4.65;
    eyes.scale.y = happy ? 0.32 : 1 - 0.95 * Math.max(0, 1 - Math.abs(blink - 2) * 11);
    for (let i = 0; i < 2; i++) {
      const side = i * 2 - 1;
      ears[i].rotation.z = side * (-0.32 + Math.sin(t * 3.3 + i) * 0.1) + 0.15 * wobble;
      arms[i].rotation.z =
        side * (0.44 + (portrait && i === 0 ? 1.31 + 0.24 * Math.sin(t * 4) : happy ? 1.54 : 0.08 * Math.sin(t * 3)));
      arms[i].rotation.x = working ? -1.2 + Math.sin(t * 13 + i) * 0.27 : -0.49 + side * wobble * 0.38;
      wheels[i].position.y = 0.176 + 0.012 * side * wobble;
    }
  }
  animate(0);
  return { root, head, arms, ears, mouth, crate, animate };
}
