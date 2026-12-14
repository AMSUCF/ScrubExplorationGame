import { artUrl } from '../art/url';
import * as T from 'three';
import { MAP_H, MAP_W } from '../config';
import { zoneAt } from '../data/map';
import { flowerPatch, flowerStage, wildflowers } from '../data/wildflowers';
import { hash2, mulberry32, pick, Rng } from '../systems/rng';
import { wildflower } from './wildflowers';
import { wiregrassPatch } from '../data/plantCycles';
import { tuft, wiregrass } from './flora';
import { canvasMap, clamp, Point, polar, Shapes, tau } from './shapes';

// The game's painted, tileable quartz surface adds flecks and twigs at close range.
const quartz = new Image();
quartz.src = artUrl('ground_sand.png');

/** Low, rolling ridges with a level landing site. Map coordinates stay in tiles. */
export function elevation(x: number, z: number) {
  const edge = clamp((Math.hypot(x - 28.5, z - 34) - 3) * 0.24, 0, 1);
  return edge * (0.32 * Math.sin(x * 0.31 + z * 0.13) + 0.26 * Math.sin(z * 0.41) + 0.085 * Math.sin(x * 0.8 - z * 0.52));
}

export function landscapeLighting(scene: T.Scene, hero = false) {
  const hemi = new T.HemisphereLight(0xfff9f0, 0xffe5da, 1.56);
  const sun = new T.DirectionalLight(0xffeed0, 2.08);
  const back = new T.DirectionalLight(0xfff6c5, 1.13);
  back.position.set(3, 4, -7);
  sun.castShadow = true;
  const size = hero ? 5 : 13;
  sun.shadow.mapSize.setScalar(hero ? 1536 : 1024);
  Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.1, far: 65 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = hero ? 0.009 : 0.033;
  sun.shadow.bias = -0.00028;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target, hemi, back);
  // Snap in the light's two image axes. Translating a fractional shadow texel
  // makes the same leaf or blade sample different depths as the player drives.
  const offset = new T.Vector3(-12, 18, 7);
  const right = new T.Vector3().crossVectors(sun.up, offset).normalize();
  const up = new T.Vector3().crossVectors(offset, right).normalize();
  const texel = (2 * size) / sun.shadow.mapSize.x;
  function follow(x: number, z: number) {
    const center = sun.target.position.set(x, 0, z);
    const u = center.dot(right), v = center.dot(up);
    center.addScaledVector(right, Math.round(u / texel) * texel - u);
    center.addScaledVector(up, Math.round(v / texel) * texel - v);
    sun.position.copy(center).add(offset);
  }
  follow(0, 0);
  const fog = new T.FogExp2(0xfaf3d6, hero ? 0.046 : 0.033);
  scene.fog = fog;
  const sky = new T.Mesh(
    new T.SphereGeometry(104, 24, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        horizon: { value: new T.Color(0xfff4ce) },
        zenith: { value: new T.Color(0x12a7e6) },
        cloud: { value: new T.Color(0xfffef3) },
      },
      vertexShader: `
      varying vec3 v;
      void main() {
        v=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 v;
      uniform vec3 horizon, zenith, cloud;
      float noise(vec2 p) {
        vec2 a=floor(p), b=fract(p);
        b=b*b*(3.-2.*b);
        vec4 k=vec4(0.,1.,61.,62.)+dot(a,vec2(1.,61.));
        vec4 h=fract(sin(k)*43758.545);
        return mix(mix(h.x,h.y,b.x),mix(h.z,h.w,b.x),b.y);
      }
      void main(){
        vec3 d=normalize(v);
        float t=smoothstep(-.04,.41,d.y);
        vec3 sky=mix(horizon,zenith,pow(t,.38));
        // Broad cloud banks with a cool scalloped underside and a soft sunlit cap.
        vec2 p=d.xz/max(.05,d.y+.12)*2.24+vec2(1.1,1.54);
        float n=noise(p)*.7+noise(p*2.4)*.22+noise(p*5.)*.08;
        float alpha=smoothstep(.57,.61,n)*smoothstep(.0,.158,d.y);
        float rim=smoothstep(.592,.74,n+.055*noise(p+vec2(.31,.23)));
        vec3 c=mix(sky,mix(mix(sky,horizon,.69),cloud,rim),alpha);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  sky.renderOrder = -1;
  scene.add(sky);
  return { sun, hemi, back, sky, fog, follow };
}

export function terrain(scene: T.Scene, hero = false) {
  const rng = mulberry32(7393);
  const tex = canvasMap(512, 512, (ctx) => {
    ctx.fillStyle = '#f8f4eb';
    ctx.fillRect(0, 0, 512, 512);
    if (quartz.naturalWidth) {
      ctx.globalAlpha = hero ? 0.20 : 0.38;
      ctx.drawImage(quartz, 0, 0, 512, 512);
    }
    for (let i = 0; i < 8200; i++) {
      const alpha = rng(),
        r = i < 540 ? 2 + rng() * 5 : rng() * 1.8;
      ctx.fillStyle = i % 2 ? '#fff' : '#bb8148';
      ctx.globalAlpha = alpha * (r > 2 ? 0.064 : 0.27);
      ctx.beginPath();
      ctx.ellipse(rng() * 512, rng() * 512, r, r * 0.74, rng() * tau, 0, tau);
      ctx.fill();
    }
  });
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  // Extend the sand beneath the distant pines without changing the field's
  // tile scale, texture alignment or triangle spacing used for ground shadows.
  const segments = hero ? 36 : 120;
  const extent = hero ? 88 : (88 * segments) / 92;
  tex.repeat.setScalar((24 * extent) / 88);
  tex.offset.setScalar((24 - tex.repeat.x) / 2);
  tex.anisotropy = 2;
  const g = new T.PlaneGeometry(extent, extent, segments, segments);
  g.rotateX(-Math.PI / 2);
  if (!hero) g.translate(MAP_W / 2, 0, MAP_H / 2);
  const pos = g.attributes.position,
    colors = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i);
    pos.setY(i, hero ? 0 : elevation(x, z));
    const zone = hero ? 'sand' : zoneAt(Math.floor(x), Math.floor(z));
    const c = new T.Color({ sand: 0xffefca, base: 0xffecc7, rosemary: 0xffffef, oak: 0xd6bb82 }[zone]);
    const patch = (Math.sin(x * 1.98 + z) + Math.sin(z * 1.66 - x * 0.48) + Math.sin(z * 0.72 + x)) * 0.32;
    const edge = hero
      ? clamp((Math.abs(x - z * 0.26) - 1.45) * 0.69, 0, 1)
      : zone === 'base'
        ? 0.27
        : zone === 'rosemary'
          ? 0.32
          : 1;
    c.lerp(new T.Color(0x94a348), clamp((patch + 0.26) * edge, 0, 0.88));
    c.multiplyScalar(0.893 + rng() * 0.112);
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const mat = new T.MeshLambertMaterial({ vertexColors: true, map: tex });
  const ground = new T.Mesh(g, mat);
  ground.receiveShadow = true;
  scene.add(ground);
  return ground;
}

/** Compressed backdrop for the title and story's fixed camera. */
export function storyHorizon(scene: T.Scene, lite = false) {
  const rng = mulberry32(144);
  const colors = [0x6c933f, 0x4c894a, 0x86ae4a, 0x93a63f, 0x3a753b];
  const border = new Shapes();
  function bush(p: Point, r: number) {
    const c = pick(rng, colors);
    border.ball(c, p, [r, r * 0.77, r * 0.9], [rng(), rng(), 0], 5, 0.62);
    for (let i = 0; i < (lite ? 2 : 9); i++)
      border.ball(
        pick(rng, colors),
        polar(p, i * 2.4, r * 0.65, r * rng() * 0.57),
        [r * 0.56, r * 0.481, r * 0.51],
        undefined,
        3,
        0.49,
      );
  }
  for (let i = 0; i < 112; i++) {
    const o: Point = [(rng() - 0.5) * 52, 0, -10 - rng() * 25];
    bush(o, 0.83 + rng() * 2.24);
    if (i % 5) continue;
    const h = 3 + rng() * 6.47;
    const base = polar(o, 0, 0, h * 0.45),
      top = polar(o, rng() * tau, h * 0.091, h);
    border.rod(0x755038, o, base, 0.13, 0.1, 6);
    border.rod(0x80593b, base, top, 0.105, 0.038, 5);
    for (let j = 0; j < 12; j++) {
      const f = j / 12,
        d = 0.37 + f * 1.296;
      const b = polar(top, 0, 0, -h * f * 0.52),
        a = j * 2.4;
      const end = polar(b, a, d, 0.54);
      border.rod(0x6e4a2f, b, end, 0.059, 0.014, 5);
      border.ball(
        pick(rng, [0x245734, 0x375f34, 0x47733a, 0x59923a]),
        end,
        [0.772, 0.869, 0.709],
        [rng() * 0.84, a, j * 0.38],
        5,
        0.58,
      );
    }
  }
  const backdrop = border.mesh(0, false);
  backdrop.scale.y = 0.51;
  scene.add(backdrop);
}

export function pebbles(s: Shapes, rng: Rng, o: Point, size: number) {
  for (let j = 0; j < 6; j++) {
    const p = polar(o, rng() * tau, rng() * 0.34);
    const r = (0.019 + rng() * 0.055) * size;
    s.ball(pick(rng, [0xdaad74, 0xf0c486, 0xfffbda, 0xc69055]), p, [r, r * 0.46, r * 0.73], [0, rng() * tau, 0], 3);
  }
}

export function groundCover(scene: T.Scene, lite: boolean, day: number, burned: number[]) {
  const rng = mulberry32(85125);
  const patches: T.Mesh[] = [];
  // Separate patches let Three cull most of the cover in a close view.
  for (let u = 0; u < MAP_W; u += 8)
    for (let v = 0; v < MAP_H; v += 8) {
      const s = new Shapes();
      for (let i = 0; i < (lite ? 63 : 96); i++) {
        const x = u + rng() * 8,
          z = v + rng() * 8;
        const zone = zoneAt(Math.floor(x), Math.floor(z));
        const dist = Math.hypot(x - 28.5, z - 34.5);
        const o: Point = [x, elevation(x, z) - 0.014, z];
        const bald = zone === 'rosemary';
        if (i % 4 === 0) {
          if (!lite) pebbles(s, rng, o, 1.34);
          continue;
        }
        if (dist < 2.65) continue;
        if (bald && i % 2 === 1) {
          // Reindeer lichen, low ivory tufts punctuating the open white sand.
          if (i % 5 === 0)
            for (let k = 0; k < (lite ? 6 : 12); k++)
              s.ball(0xebebc1, polar(o, k * 0.91, 0.048 * k), [0.149, 0.057 + rng() * 0.067, 0.114], undefined, 3);
          continue;
        }
        const tall = rng() > 0.7;
        tuft(s, rng, o, (tall ? 0.41 : 0.19) * (0.6 + rng()), i % 3 === 0);
        if (i % 11 === 2 && !bald) {
          // Low mats of groundcover leave open sightlines across the sand.
          for (let k = 0; k < 14; k++) {
            const pt = polar(o, k * 2.4, rng() * 0.42);
            tuft(s, rng, pt, 0.23 + rng() * 0.33, i % 2 === 0, 5);
          }
        }
        if (zone === 'oak' && !lite) {
          for (let k = 0; k < 4; k++)
            s.ball(0xbd7434, polar(o, k * 2, 0.35, 0.026), [0.061, 0.016, 0.144], [0, rng() * tau, 0], 3);
        }
      }
      // Batch the flowers with the grass, independently of the grass detail level.
      for (let tx = u; tx < Math.min(MAP_W, u + 8); tx++) {
        for (let ty = v; ty < Math.min(MAP_H, v + 8); ty++) {
          const bunch = wiregrassPatch(tx, ty, day, burned);
          if (bunch) {
            const { x, z, id, phase } = bunch;
            wiregrass(s, mulberry32(id), [x, elevation(x, z) - 0.014, z], 0.53, phase);
          }
          const bloom = flowerPatch(tx, ty);
          if (!bloom) continue;
          const { kind, x, z } = bloom;
          const stems = kind === 'bidens' ? 2 : 1;
          for (let j = 0; j < stems; j++) {
            const a = hash2(tx, ty, 92 + j) * tau;
            const pt = polar([x, 0, z], a, stems === 1 ? 0 : 0.136);
            pt[1] = elevation(pt[0], pt[2]) - 0.012;
            const h = wildflowers[kind].height * (0.84 + hash2(tx, ty, 94 + j) * 0.32);
            wildflower(s, kind, pt, h, a, false, flowerStage(kind, day, tx, ty, j));
          }
        }
      }
      const patch = s.mesh(0, false);
      scene.add(patch);
      patches.push(patch);
    }
  // Flowering verge around the pod. Keep the steps, paths and wildlife pad clear.
  const edge = new Shapes();
  const beds = mulberry32(3491);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      const a = side * (0.52 + i * 0.123);
      const p: Point = [28.5 + Math.sin(a) * 1.76, 0, 33 + Math.cos(a) * 1.44];
      // Taper the side beds so flowers stay below the bot's face when the pod cuts away.
      const height = 1 - 0.45 * T.MathUtils.smoothstep(Math.abs(a), 0.92, 1.37);
      tuft(edge, beds, p, (0.4 + beds() * 0.39) * height, false, 24);
      if (i % 2 === 0) {
        const stage = flowerStage('bidens', day, 28 + side, 33, i / 2);
        wildflower(edge, 'bidens', p, (0.39 + beds() * 0.24) * height, beds() * tau, true, stage);
      }
      if (i % 2 === 1) pebbles(edge, beds, p, 2.3);
    }
    for (let k = 0; k < 7; k++) {
      const x = 28.5 + side * (1.37 + beds() * 2.34),
        z = 36.85 + beds() * 2.28;
      const at: Point = [x, elevation(x, z), z];
      for (let i = 0; i < 6; i++) {
        const o = polar(at, i * 2.4, 0.33 * beds());
        tuft(edge, beds, o, 0.19 + beds() * 0.35, i % 3 === 0, 10);
        // Keep the approach to the pod low. Taller stems stand beyond the path.
        if (i >= (k === 0 ? 1 : 2)) continue;
        const kind = k === 0 ? 'goldenrod' : k % 3 === 1 ? 'greeneyes' : 'bidens';
        const h = k === 0 ? 0.68 : wildflowers[kind].height * (0.84 + beds() * 0.33);
        const stage = flowerStage(kind, day, Math.floor(x), Math.floor(z), i + k);
        wildflower(edge, kind, o, h, beds() * tau, false, stage);
      }
    }
  }
  scene.add(edge.mesh());
  return patches;
}
