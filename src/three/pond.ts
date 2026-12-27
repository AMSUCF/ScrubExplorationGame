import * as T from 'three';
import { visibleCells } from './visibility';
import { onDeck, POND, pondRadius } from '../data/pond';
import { seasonOf } from '../systems/calendar';
import { mulberry32, pick } from '../systems/rng';
import { palmetto } from './flora';
import { elevation, type landscapeLighting } from './landscape';
import { canvasMap, contact, group, type Point, polar, Shapes, tau } from './shapes';
import { pondWater, reflectInPond } from './water';
import { cypress, knees, marginPlants, waterLily } from './wetland';
import type { Weather } from '../systems/weather';

function trailMarker(scene: T.Scene) {
  const post = group(scene, 32.77, elevation(32.77, 34.26), 34.26);
  post.rotation.y = -0.54;
  const wood = new Shapes().paint('wood');
  wood.box(0x856446, [0, 0.64, 0], [0.118, 1.31, 0.126], 0.015);
  wood.box(0xaf8650, [0, 1.11, 0], [2.07, 0.65, 0.127], 0.043);
  post.add(wood.mesh());
  const map = canvasMap(768, 224, (c) => {
    c.fillStyle = '#144639';
    c.fillRect(0, 0, 768, 224);
    c.fillStyle = '#fff1bf';
    c.font = 'bold 91px sans-serif';
    c.textAlign = 'center';
    c.fillText('Cypress Pond', 328, 139, 594);
    c.fillStyle = '#ffd067';
    c.fill(new Path2D('M634 96h43V65l53 47-53 47v-31h-43Z'));
  });
  const face = new T.Mesh(new T.PlaneGeometry(1.98, 0.57), new T.MeshLambertMaterial({ map }));
  face.position.set(0, 1.11, 0.067);
  post.add(face);
  return post;
}

function crossing() {
  const s = new Shapes();
  const { x, deck: y, crossing: z } = POND;
  const rng = mulberry32(270);
  for (let i = -22; i <= 22; i++) {
    const u = x + i * 0.25;
    s.paint('wood').box(
      pick(rng, [0xc0976c, 0xcba37e, 0xb28e69, 0xb69369]),
      [u, y - 0.053, z],
      [0.244, 0.106, 1.53],
      0.009,
      undefined,
      1,
    );
    s.paint();
    for (const side of [-1, 1]) {
      s.ball(0x5d5446, [u, y, z + side * 0.57], [0.023, 0.007, 0.023], undefined, 3);
    }
  }
  for (const side of [-1, 1]) {
    s.paint('wood').box(0x735136, [x, y - 0.16, z + side * 0.54], [11.27, 0.17, 0.126]);
    s.box(0x8a6242, [x, y + 0.04, z + side * 0.72], [11.27, 0.1, 0.08], 0.012);
    for (let i = -3; i < 3; i++) {
      const u = x + (i + 0.5) * 1.83,
        v = z + side * 0.777;
      s.paint('bark').rod(0x866244, [u, -0.88, v], [u, y + 0.34, v], 0.107, 0.104, 9);
      s.paint('rings').rod(0xdbb277, [u, y + 0.34, v], [u, y + 0.354, v], 0.103, 0.103, 9);
      s.paint();
      s.rod(0x464f48, [u, y + 0.235, v], [u, y + 0.287, v], 0.108, 0.107, 9);
    }
  }
  return s.mesh();
}

function skimmer() {
  const insect = new T.Group(),
    body = new Shapes(),
    veins = new Shapes();
  body.rod(0x137395, [0, 0, -0.21], [0, 0, 0.08], 0.009, 0.026, 6);
  body.ball(0x169eae, [0, 0, 0.056], [0.036, 0.038, 0.064]);
  for (const side of [-1, 1]) {
    body.ball(0x063456, [side * 0.023, 0, 0.119], [0.026, 0.024, 0.026]);
    for (const pair of [-1, 1]) {
      const a: Point = [side * 0.27, 0, pair * 0.089 + 0.04];
      veins.ball(0xaeedf6, [a[0] * 0.53, 0, a[2] * 0.68], [0.142, 0.005, 0.031], [0, -side * pair * 0.28, 0], 7);
      veins.ball(0x153c41, a, [0.021, 0.008, 0.014], undefined, 4);
    }
  }
  const wings = veins.mesh(0.5, false);
  Object.assign(wings.material, { transparent: true, opacity: 0.76, depthWrite: false });
  insect.add(body.mesh(0.46, false), wings);
  return { insect, wings };
}

/** Light scattered in the gaps between the cypress crowns. Each strip runs
 * parallel to the sun, narrowing into a gap. Trunks and foliage occlude it. */
function canopyLight(scene: T.Scene) {
  const beams = new T.BufferGeometry();
  const xy: number[] = [],
    anchors: number[] = [],
    indices: number[] = [];
  for (const [x, z, width] of [
    [-3.1, -0.6, 0.74],
    [-1.73, 0.04, 0.42],
    [-1.29, 0.67, 0.18],
    [0.45, -1.55, 0.94],
    [1.96, 1.24, 0.81],
    [2.48, 1.25, 0.24],
  ]) {
    const n = xy.length / 3;
    for (let i = 0; i < 4; i++) {
      xy.push(i % 2 ? width : -width, i < 2 ? 0 : 1, width);
      anchors.push(POND.x + x, POND.water, POND.z + z);
    }
    indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
  }
  beams.setIndex(indices);
  beams.setAttribute('position', new T.Float32BufferAttribute(xy, 3));
  beams.setAttribute('anchor', new T.Float32BufferAttribute(anchors, 3));
  const uniforms = {
    direction: { value: new T.Vector3() },
    tint: { value: new T.Color() },
    intensity: { value: 0 },
    time: { value: 0 },
  };
  const shafts = new T.Mesh(
    beams,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      attribute vec3 anchor;
      uniform vec3 direction;
      varying vec3 ray;
      void main(){
        vec3 side=cross(direction,normalize(cameraPosition-anchor));
        float k=length(side);
        vec3 at=anchor+direction*position.y*5.6
                +side/max(k,.01)*position.x*(1.-.48*position.y);
        ray=vec3(position.x/position.z,position.y,k);
        gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
      }`,
      fragmentShader: `
      uniform float intensity, time;
      uniform vec3 tint;
      varying vec3 ray;
      void main(){
        float x=ray.x+.037*sin(time*1.26+ray.x);
        float beams=.71+.21*cos(13.*x+sin(time*.78))+.08*sin(52.*x);
        float falloff=smoothstep(0.,.21,ray.y)*(1.-smoothstep(.38,.96,ray.y));
        float alpha=intensity*(1.-smoothstep(0.,1.,abs(x)))*falloff*beams*smoothstep(.12,.7,ray.z);
        gl_FragColor=vec4(tint,alpha);
        #include <colorspace_fragment>
      }`,
    }),
  );
  shafts.frustumCulled = false;
  shafts.renderOrder = 1;
  scene.add(shafts);
  return (t: number, light: ReturnType<typeof landscapeLighting>, distance: number) => {
    const f =
      T.MathUtils.smoothstep(light.sun.intensity, 0.61, 3.1) * (1 - T.MathUtils.smoothstep(distance, 5, 10));
    shafts.visible = f > 0;
    uniforms.intensity.value = 0.132 * f;
    uniforms.direction.value.copy(light.direction).normalize();
    uniforms.tint.value.copy(light.sun.color);
    uniforms.time.value = t;
  };
}

export function cypressPond(
  scene: T.Scene,
  light: ReturnType<typeof landscapeLighting>,
  day: number,
  lite: boolean,
  shade: T.Texture,
) {
  const season = seasonOf(day),
    summer = season === 'summer';
  const rng = mulberry32(852);
  const shore = new T.Group();
  const { pool, animate } = pondWater(lite);
  const { x, z, water } = POND;
  const root = (dx: number, dz: number): Point => [x + dx, water, z + dz];
  const trees = [
    [-3.89, -0.83, 5.07],
    [-2.76, -2.19, 7.24],
    [-1.35, -3.71, 6.38],
    [2.05, -3.43, 6.3],
    [2.88, -2.46, 5.16],
    [3.9, -0.71, 7.12],
    [3.25, 2.71, 5.47],
    [-3.45, 2.42, 4.98],
  ].map(([dx, dz, h]) => {
    const s = new Shapes();
    const at = root(dx, dz);
    cypress(s, rng, at, h, season, lite);
    const mesh = s.mesh(0.016);
    mesh.position.set(...at);
    mesh.geometry.translate(-at[0], -at[1], -at[2]);
    shore.add(mesh);
    return mesh;
  });
  const wood = new Shapes(),
    reeds = new Shapes(),
    leaves = new Shapes();
  for (const [u, v] of [
    [-3.33, -0.79],
    [-1.68, -2.14],
    [1.65, -1.99],
    [2.99, -0.33],
    [2.21, 2.18],
    [-2.42, 2.92],
  ]) {
    knees(wood, rng, root(u, v));
  }
  for (let j = 0; j < 93; j++) {
    const a = rng() * tau,
      r = 0.88 + rng() * 0.16;
    const p = root(Math.cos(a) * POND.rx * r, Math.sin(a) * POND.rz * r);
    if (Math.abs(p[2] - POND.crossing) < 1.18 || (Math.abs(p[0] - x) < 2.22 && p[2] > z)) continue;
    p[1] = Math.max(elevation(p[0], p[2]), water) - 0.13;
    marginPlants(reeds, rng, p, season !== 'winter' && j % 4 === 0);
  }
  // A broken fringe at the transition back to the sandy upland.
  const edge = mulberry32(8527);
  for (const a of [-2.33, -1.94, -1.53, -1.44, -1.06, -0.75]) {
    const r = 1.07 + 0.05 * edge();
    const p = root(Math.cos(a) * POND.rx * r, Math.sin(a) * POND.rz * r);
    p[1] = elevation(p[0], p[2]) - 0.04;
    palmetto(reeds, edge, p, 0.46 + 0.29 * edge(), true);
  }
  const pads: Point[] = [];
  for (const [u, v] of [
    [-2.73, -1.3],
    [-1.44, -0.33],
    [0.77, -1.78],
    [2.33, -0.39],
    [1.82, 2.89],
    [-2.41, 2.29],
    [-0.92, 3.11],
  ]) {
    for (let j = 0; j < 15; j++) {
      const p = polar(root(u, v), j * 2.4, 0.232 * Math.sqrt(j), 0.014 + rng() * 0.013);
      if (Math.abs(p[2] - POND.crossing) < 0.88 || pondRadius(p[0], p[2]) > 0.91) continue;
      const size = 0.133 + rng() * 0.136;
      if (pads.some((b) => Math.hypot(b[0] - p[0], b[2] - p[2]) < size + 0.16)) continue;
      pads.push(p);
      waterLily(leaves, p, j * 2.4, size, season !== 'winter' && j % (summer ? 4 : 7) === 0, rng);
    }
  }
  // Flecks of drifting cypress litter give the eye a reference for the current.
  const debris = new Shapes();
  for (let i = 0; i < (season === 'fall' ? 86 : 31); i++) {
    const a = edge() * tau,
      r = Math.sqrt(edge()) * 0.91;
    const at = polar(root(POND.rx * r * Math.cos(a), POND.rz * r * Math.sin(a)), a, 0, 0.008);
    const tint = pick(edge, [0xb37630, 0xdcac4d, 0x97714a]);
    for (let j = 0; j < 3; j++) {
      const b = edge() * tau;
      const start = polar(at, b, edge() * 0.12);
      debris.face(start, polar(start, b + 0.28, 0.045), polar(start, b, 0.11), tint, [0.5, 1.1, 1.4]);
    }
  }
  const litter = debris.mesh(0, false);
  const deck = crossing(),
    growth = reeds.mesh(0.036, false);
  const lilyMesh = leaves.mesh(0.094, false);
  shore.add(wood.mesh(0.03), growth, lilyMesh, deck);
  // The pond can just graze the corner of the home view. Keep the few
  // clumps at that edge and include both cameras when water is reflecting.
  const reedsInView = visibleCells(growth, 1.6);
  const padsInView = visibleCells(lilyMesh, 1.6);
  const trim = (camera: T.Frustum, mirror?: T.Frustum) => {
    if (!shore.visible) return;
    reedsInView(camera, mirror);
    padsInView(camera, mirror);
  };
  const boardShade = contact(shore, shade, 1.44, 1.13, 0.7);
  const { insect, wings } = skimmer();
  shore.add(insect);
  const sign = trailMarker(scene);
  const shafts = canopyLight(scene);
  reflectInPond(shore);
  shore.add(litter);
  reflectInPond(light.sky);
  for (const lamp of [light.hemi, light.back, light.sun]) reflectInPond(lamp);
  scene.add(shore, pool);
  const surface = new T.Box3().setFromObject(pool);
  function waterVisible(view: T.Frustum) {
    // The flat sheet fits a box much more closely than a sphere. Avoid
    // rendering a mirror of the forest if no water can be on screen.
    pool.visible = view.intersectsBox(surface);
    return pool.visible;
  }
  const dir = new T.Vector3(),
    delta = new T.Vector3();

  function draw(t: number, bot: T.Vector3, eye: T.Vector3, weather: Weather, rain: number) {
    const distance = Math.hypot(bot.x - x, bot.z - z);
    const near = distance < (lite ? 18 : 27);
    shafts(t, light, distance);
    shore.visible = near;
    // Keep the water in the distant depression when the trees are culled.
    animate(t, distance, weather, rain, light);
    if (!near) return;
    litter.position.set(0.06 * Math.sin(t * 0.37), 0, 0.084 * Math.cos(t * 0.22));
    boardShade.visible = onDeck(bot.x, bot.z);
    boardShade.position.set(bot.x, POND.deck + 0.007, bot.z);
    const f = t * 0.91 + 0.49 * Math.sin(t * 0.97);
    insect.visible = season !== 'winter' && !rain;
    insect.position.set(x + Math.sin(f) * 1.33, 0.21 + 0.108 * Math.sin(t * 3.1), z - 0.28 + 0.72 * Math.cos(f));
    insect.rotation.y = f + Math.PI * 0.5;
    wings.rotation.z = 0.71 * Math.sin(75 * t);
    const length = dir.subVectors(eye, bot).length();
    dir.normalize();
    // Cut away only trunks that actually cross the sightline to the wheels.
    for (const tree of trees) {
      const geo = tree.geometry;
      const full = tree.position.distanceToSquared(bot) < (lite ? 49 : 81);
      geo.setDrawRange(0, full ? Infinity : (geo.userData.silhouette ?? Infinity));
      delta.subVectors(tree.position, bot);
      const along = delta.x * dir.x + delta.z * dir.z;
      const side = Math.abs(dir.x * delta.z - dir.z * delta.x);
      const high = bot.y + along * dir.y;
      tree.visible = !(along > 0 && along < length + 1.8 && side < (high > 1.6 ? 2.16 : 1.02) && high < 7.6);
    }
  }
  return { draw, sign, trim, waterVisible, dispose: () => pool.getRenderTarget().dispose() };
}
