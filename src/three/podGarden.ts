import * as T from 'three';
import { mulberry32, pick } from '../systems/rng';
import { flowerStage } from '../data/wildflowers';
import { acornRoof } from './props';
import { canvasMap, contact, type Point, polar, Shapes, tau } from './shapes';
import { palmetto, tuft } from './flora';
import { wildflower } from './wildflowers';

/** Keep a strip of the familiar shingled roof on the cutaway. The path
 * points to the real door and the surrounding scrub frames the interior
 * even on a tall screen. All of this stays outside the playable floor. */
export function podGarden(scene: T.Scene, w: number, h: number, day: number, shade: T.Texture) {
  const x = w / 2, z = (h + 2) / 2;
  const roof = new Shapes();
  acornRoof(roof, true);
  const cap = roof.mesh(.055, false);
  const scale = Math.min(2.95, w * .223);
  cap.scale.set(w * .313, scale, 1.25);
  cap.position.set(x, 3.39 - 1.72 * scale, .16);
  scene.add(cap);

  // A pool of warm light around the steps, cooling into the shadows of
  // the oaks. Keep the leaf litter in one map, even for the largest room.
  const rng = mulberry32(1713);
  const ground = canvasMap(768, 768, ctx => {
    const light = ctx.createRadialGradient(384, 408, 38, 384, 408, 330);
    light.addColorStop(0, '#a8844e');
    light.addColorStop(.28, '#597646');
    light.addColorStop(.58, '#21534a');
    light.addColorStop(1, '#103734');
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, 768, 768);
    for (let i = 0; i < 11000; i++) {
      const u = rng() * 768, v = rng() * 768;
      const a = rng() * tau, r = 2 + 7 * rng();
      ctx.fillStyle = pick(rng, ['#19433445','#b2c05e20','#efbf6a26','#07313445']);
      ctx.beginPath();
      ctx.ellipse(u,v,r,r * .37,a,0,tau);
      ctx.fill();
    }
  });
  const clearing = new T.Mesh(new T.PlaneGeometry(4.4 * w, 4.4 * w), new T.MeshBasicMaterial({ map: ground }));
  clearing.rotation.x = -Math.PI / 2;
  clearing.position.set(x,-.68,z);
  scene.add(clearing);
  contact(scene, shade, w * 1.99, h * 2.32, .91).position.set(x,-.662,z);
  const wood = new Shapes().paint('wood');
  // Three steps down to a footpath with two amber beacons.
  for (let i = 0; i < 3; i++) {
    const y = -.17 - i * .207;
    wood.box(0xad6632,[x,y-.14,h+.28+i*.385],[3.36+i*.29,.26,.61],.045);
    wood.box(0xeeb768,[x,y,h+.32+i*.385],[3.46+i*.29,.12,.53],.025);
  }
  for (const side of [-1,1]) {
    const u = x + side * 2.19;
    wood.paint('wood').rod(0x915233,[u,-.66,h+.89],[u,.58,h+.89],.13,.13,7);
    wood.paint().rod(0x113f40,[u,.54,h+.89],[u,.65,h+.89],.254,.214,8);
    wood.rod(0xffd969,[u,.65,h+.89],[u,.98,h+.89],.182,.212,8);
    wood.rod(0x187868,[u,.98,h+.89],[u,1.144,h+.89],.29,.115,8);
    wood.ball(0xff982c,[u,1.174,h+.89],[.078,.09,.078],undefined,5);
  }
  for (let i = 0; i < 14; i++) {
    const d = h + 1.66 + i * .67;
    wood.paint('wood').box(i % 3 === 0 ? 0x997047 : 0x926342,
      [x + Math.sin(.74*i)*.12, -.631, d], [2.7 - rng()*.27,.14,.57],.034,[0,rng()*.036,0]);
  }
  scene.add(wood.mesh(.016));

  const bank = new Shapes();
  for (let i = 0; i < 132; i++) {
    const a = rng() * tau;
    const d = (1 + rng() ** 2 * 1.13) * w;
    const p: Point = [x + d * .68 * Math.sin(a),-.67,z + d * .69 * Math.cos(a)];
    const r = .72 + rng() * 1.94;
    if (Math.abs(p[0] - x) < 1.7 + r && p[2] > h) continue;
    const color = pick(rng, [0x185146,0x246244,0x275d36,0x1c6252,0x12423b]);
    bank.paint('canopy').ball(color, p, [r,r*.75,r], [0,a,0], 6,.56);
    for (let j = 0; j < 3; j++) {
      const b = polar(p, j*2.4, r*.56, r*.49);
      bank.ball(color,b,[r*.62,r*.43,r*.54], [0,a,0], 4,.6);
    }
  }
  for (const side of [-1,1]) {
    for (let i = 0; i < 11; i++) {
      const u = side > 0 ? w + .79 : -.79;
      tuft(bank, rng, [u + rng() * side,-.63,1 + rng()*h], .94 + rng()*.62);
    }
    for (let i = 0; i < 33; i++) {
      const at: Point = [x + side * (1.68 + rng()**1.4 * (w*.41 - 1.68)), -.66, h + 1.72 + rng() * w * .6];
      tuft(bank,rng,at,.49 + rng()*.91, i%4===0, 9);
      if (i%3 === 0) wildflower(bank, i%2 ? 'bidens':'greeneyes',at,1.12 + .32*rng(),rng()*tau,false,
        flowerStage(i%2 ? 'bidens':'greeneyes',day,i,side));
    }
    for (const [u,v] of [[w*.52, .9],[w*.44, h+.5],[w*.29, h+3.64],[w*.2, h+6.8]]) {
      palmetto(bank,rng,[x + side*u,-.61,v],1.04,true);
    }
  }
  const plants = bank.mesh(.017, false);
  plants.material.color.set(0xa6c5b0);
  scene.add(plants);
}
