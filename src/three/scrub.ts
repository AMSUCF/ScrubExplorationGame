import * as T from 'three';
import { onDeck, POND, pondTile } from '../data/pond';
import { cypressPond } from './pond';
import { reflectInPond } from './water';
import { MAP_W, TILE } from '../config';
import { STATIONS, zoneAt } from '../data/map';
import { plantState } from '../data/plantCycles';
import { flowerStage, wildflowerAt, wildflowers } from '../data/wildflowers';
import { vineHost, worldSize, WORLD_SIZE } from '../data/visuals';
import { seasonOf } from '../systems/calendar';
import { batteryFraction } from '../systems/battery';
import { Entity, entityPos, GameState, isAnimal, isChoked } from '../systems/state';
import { frostThisWinter, WEATHER } from '../systems/weather';
import { hash2, mulberry32 } from '../systems/rng';
import { isOverlayOpen } from '../ui/overlays';
import { butterfly } from './cover';
import { wildflower } from './wildflowers';
import { daylight } from './daylight';
import { fieldFire, lightning } from './fire';
import { plant } from './flora';
import { groundShade } from './groundShade';
import { elevation, groundCover, landscapeLighting, terrain } from './landscape';
import { PlayView } from './play';
import { preserveBoundary } from './preserve';
import { carrier, debris, podObstructs, station } from './props';
import { clamp, disposeTree, group, Point, Shapes } from './shapes';
import { stage } from './stage';
import { animal } from './wildlife';

type Resident = {
  root: T.Group;
  signature: string;
  species: string;
  body?: ReturnType<typeof plant>;
  canopy?: T.Box3;
  actor?: ReturnType<typeof animal>;
  moveShade?: ReturnType<typeof groundShade>;
  base?: number;
  wing?: ReturnType<typeof butterfly>;
  flowers?: T.Mesh;
};

export class Scrub extends PlayView {
  private lite = stage?.lite ?? false;
  private boundary: ReturnType<typeof preserveBoundary>;
  private patches: T.Mesh[];
  private lighting = landscapeLighting(this.scene);
  // A little light bounced from the sand keeps the bot legible against a bright sky.
  private bounce = new T.PointLight(0xfff3df, 5.2, 3.65);
  private sand = terrain(this.scene);
  private moveBotShade = groundShade(this.sand.geometry, this.scene, this.shade, 1.44, 1.16, 0.84);
  private shadows = new Map<T.Object3D, ReturnType<typeof groundShade>>();
  private residents = new Map<number, Resident>();
  private waiting = carrier();
  private pond: ReturnType<typeof cypressPond>;
  private rainTime = 0;
  private weather: T.LineSegments | undefined;
  private sparks: T.Points<T.BufferGeometry, T.PointsMaterial>;
  private sparkleTime = { value: 0 };
  private fires = new Map<string, ReturnType<typeof fieldFire>>();
  private scars = new T.Group();
  private frost = 0;
  private strike = lightning();
  private flash = -Infinity;
  private fieldDay = -1;
  private season: ReturnType<typeof seasonOf>;
  private water?: T.Mesh;
  private clock = 0;
  private tutorial = '';
  private next?: (key: string) => void;
  private rain = 0;
  private charred = '';

  constructor(readonly state: GameState) {
    super();
    this.season = seasonOf(state.day);
    this.boundary = preserveBoundary(this.scene, this.lite, undefined, state.day);
    this.patches = groundCover(this.scene, this.lite, state.day, state.burned, this.sand);
    this.controls(innerWidth / innerHeight < 0.8 ? -0.096 : -0.51);

    for (const st of STATIONS) {
      const isPod = st.kind === 'pod';
      const o = group(this.scene, st.tx + 0.5, 0, st.ty + (isPod ? 0.035 : 0.5));
      o.position.y = elevation(o.position.x, o.position.z);
      const model = station(st.kind, state.homeLevel, state.day);
      if (st.kind === 'pad') o.add(this.waiting);
      o.add(model);
      groundShade(this.sand.geometry, o, this.shade, isPod ? 4.89 : 2.25, isPod ? 3.93 : 2.07, 0.79);
      if (this.lite) {
        this.shadows.set(o, groundShade(this.sand.geometry, o, this.shade, isPod ? 5.7 : 2.43, isPod ? 4.25 : 2.22, .53));
      }
      this.register(st.kind, o, isPod ? 1.62 : 0.73, isPod ? 2.64 : 1.23);
    }
    this.pond = cypressPond(this.scene, this.lighting, state.day, this.lite, this.shade);
    this.register('cypress', this.pond.sign, 1.02, 1.67);
    reflectInPond(this.bot.root);
    reflectInPond(this.sand);
    reflectInPond(this.bounce);
    this.scene.add(this.scars, this.strike, this.bounce);
    this.scene.background = this.lighting.fog.color;
    this.rain = WEATHER[state.weather.kind].rain;
    const rng = mulberry32(state.seed);
    if (this.rain) {
      this.sand.material.color.set(0xd0c9b7);
      this.sand.material.specular.set(0x6b7b85);
      this.sand.material.shininess = 53;
      const lines = new T.BufferGeometry();
      const points = [];
      const drops = 1550 * this.rain * (1 + .6 * state.weather.windSpeed ** 2);
      for (let i = 0; i < drops; i++) {
        const x = (rng() - 0.5) * 21,
          y = rng() * 12,
          z = (rng() - 0.5) * 21;
        points.push(x, y, z, x, y + 0.31, z);
      }
      lines.setAttribute('position', new T.Float32BufferAttribute(points, 3));
      this.weather = new T.LineSegments(
        lines,
        new T.LineBasicMaterial({ color: 0xe6ffff, transparent: true, opacity: 0.59, depthWrite: false }),
      );
      this.scene.add(this.weather);
      const spills = new Shapes();
      for (let j = 0; j < 53; j++) {
        const x = rng() * 54 + 1,
          z = rng() * 42 + 1;
        if (pondTile(Math.floor(x), Math.floor(z)) || onDeck(x,z)) continue;
        spills.ball(0x73979f, [x, elevation(x, z) + 0.008, z], [0.58 + rng() * 0.41, 0.043, 0.41], undefined, 10);
      }
      this.water = spills.mesh(0.21, false);
      const puddles = this.water.material as T.MeshPhongMaterial;
      puddles.transparent = true;
      puddles.opacity = .44;
      puddles.depthWrite = false;
      puddles.specular.set(0xffffff);
      puddles.shininess = 96;
      this.scene.add(this.water);
    }
    const motes = new T.BufferGeometry();
    motes.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        Array.from({ length: 330 }, (_, i) => (i % 3 === 1 ? rng() * 1.79 : rng() * 20 - 10)),
        3,
      ),
    );
    this.sparks = new T.Points(
      motes,
      new T.PointsMaterial({
        color: 0xffed92, size: .083, transparent: true, blending: T.AdditiveBlending, depthWrite: false,
      }),
    );
    this.sparks.material.onBeforeCompile = shader => {
      shader.uniforms.clock = this.sparkleTime;
      shader.vertexShader = 'uniform float clock; varying float glimmer;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', `#include <begin_vertex>
         float phase = 17.3 * position.x + position.z * 9.1;
         glimmer = .18 + .82 * pow(.5 + .5 * sin(clock * (1.5 + sin(phase)) + phase), 2.);
         transformed.xz += vec2(sin(clock*.86+phase), cos(clock*.56+phase)) * .13;`);
      shader.fragmentShader = 'varying float glimmer;\n' + shader.fragmentShader.replace(
        '#include <color_fragment>', `#include <color_fragment>
          float r = length(gl_PointCoord-.5);
          diffuseColor.a *= glimmer * (.74 * (1.-smoothstep(.05,.21,r)) + .45 * (1.-smoothstep(0.,.5,r)));`);
    };
    this.scene.add(this.sparks);
    this.sync();
  }

  destroy() {
    this.pond.dispose();
    super.destroy();
  }

  height(x: number, z: number) {
    return elevation(x, z);
  }
  bolt(tx: number, ty: number) {
    this.strike.position.set(tx + 0.5, elevation(tx + 0.5, ty + 0.5), ty + 0.5);
    // Start on the first playable frame, even if a discovery card pauses rendering.
    this.flash = this.clock;
  }
  play(select: (key: string) => void) {
    this.next = select;
    this.guide();
  }
  private guide() {
    const s = this.state;
    const target =
      s.entities.find((e) => e.kind === 'invasivePlant' && e.species === 'cogon' && e.tx === 26 && e.ty === 29) ??
      s.entities.find((e) => e.kind === 'invasivePlant' && e.species === 'cogon' && e.tx === 27 && e.ty === 28) ??
      (!s.scanned.includes('cogon')
        ? s.entities.find((e) => e.kind === 'invasivePlant' && e.species === 'cogon')
        : undefined) ??
      s.entities.find((e) => e.kind === 'invasivePlant' && e.species === 'airpotato' && e.tx === 31 && e.ty === 28);
    if (this.tutorial !== String(target?.id)) {
      this.tutorial = String(target?.id);
      this.unlabel('objective');
      if (target && s.day === 1 && target.kind === 'invasivePlant') {
        const vine = target.species === 'airpotato';
        this.label('objective', this.residents.get(target.id)!.root, vine ? 1.19 : 2.21, '!', true, () =>
          this.next?.(this.tutorial),
        ).setAttribute('aria-label', vine ? 'Find the climbing vine' : 'Find cogon grass');
      }
    }
  }

  /** Rebuild only affected individuals on a cut, rescue, planting or fire. */
  sync() {
    const s = this.state;
    const browned = s.weather.kind === 'cold' || frostThisWinter(s.seed, s.day);
    const living = new Set<number>();
    for (const e of s.entities) {
      living.add(e.id);
      const native = e.kind === 'nativePlant';
      const host = e.kind === 'invasivePlant' && e.species === 'airpotato' ? vineHost(s, e) : undefined;
      const choked = native && isChoked(s, e);
      const care = e.kind === 'invasivePlant' ? e.care : undefined;
      const signature = [s.day, care?.cuts.length, care?.bagged.length, 'hp' in e ? e.hp : 0, host?.id, choked, native ? e.burnedDay : 0].join('/');
      const prev = this.residents.get(e.id);
      if (prev?.signature === signature) continue;
      if (prev) this.removeResident(e.id, prev);
      this.createResident(e, signature, browned, host, choked);
    }
    for (const [id, res] of this.residents) if (!living.has(id)) this.removeResident(id, res);
    if (this.robot) this.guide();
    this.bot.crate.visible = !!s.crate;
    this.waiting.visible = s.pad.length + s.padAnoles > 0;
    this.syncFire();
  }

  private removeResident(id: number, old: Resident) {
    old.root.removeFromParent();
    this.shadows.delete(old.root);
    // The contact texture is shared with the player and disposed with the whole view.
    old.root.traverse((obj) => {
      if (obj instanceof T.Mesh && obj.material.map === this.shade) obj.material.map = null;
    });
    disposeTree(old.root);
    this.targets.delete(String(id));
    this.residents.delete(id);
  }
  private createResident(e: Entity, signature: string, browned: boolean, host: Entity | undefined, choked: boolean) {
    const { x, y } = entityPos(e),
      u = x / TILE,
      z = y / TILE;
    const root = group(this.scene, u, elevation(u, z), z);
    const species = e.kind === 'burrow' ? 'burrow' : e.species;
    const instance: Resident = { root, signature, species };
    const [w, h] = worldSize(e, this.state.day);
    let radius = w / (2 * TILE),
      height = h / TILE;
    const native = e.kind === 'nativePlant';
    if (isAnimal(e)) {
      instance.actor = animal(root, e.species);
      instance.actor.root.rotation.y = (e.id * 2.4) % 6.28;
      height = { cat: 0.78, anole: 0.16, tegu: 0.32, iguana: 0.4, jay: 0.69, indigo: 0.19, mouse: 0.38, tortoise: 0.69 }[
        e.species
      ];
      radius = Math.max(0.27, radius * 0.79);
    } else if (native || e.kind === 'invasivePlant' || species === 'thicket') {
      let attach: Point | undefined;
      if (host && host.kind === 'nativePlant') {
        const dx = host.tx - e.tx,
          dz = host.ty - e.ty;
        attach = [dx, (worldSize(host, this.state.day)[1] / TILE) * 0.76 + elevation(u + dx, z + dz) - root.position.y, dz];
        radius = 0.62;
        height = 1.29;
      }
      const state = plantState(e, this.state.day, browned);
      const mesh = plant(state.form, e.id, {
        ...state, care: e.kind === 'invasivePlant' ? e.care : undefined, stems: 'hp' in e ? e.hp : 3, frost: browned, host: attach, lite: this.lite,
      });
      mesh.scale.setScalar(attach ? 1 : w / WORLD_SIZE[species][0]);
      mesh.rotation.y = attach ? 0 : e.id * 2.392;
      root.add(mesh);
      instance.body = mesh;
      // Vines can reach away from their small tap target into a nearby tree.
      // Measure the actual foliage once, including its growth and orientation.
      root.updateMatrixWorld();
      instance.canopy = new T.Box3().setFromObject(mesh);
      const charred = native && e.burnedDay === this.state.day;
      instance.base = charred ? 0x675041 : choked ? 0xc0ad86 : 0xffffff;
      mesh.material.color.setHex(instance.base);
      if (native && !choked && !state.juvenile) {
        const kind = wildflowerAt(zoneAt(e.tx, e.ty), hash2(e.tx, e.ty, 72));
        if (kind) {
          const fringe = new Shapes(), rng = mulberry32(e.id);
          const count = kind === 'orchid' ? 1 : kind === 'goldenrod' ? 2 : 4;
          for (let i = 0; i < count; i++) {
            const a = i * 2.4 + e.id;
            const foot: Point = [Math.sin(a) * radius * 0.68, 0, Math.cos(a) * radius * 0.68];
            foot[1] = elevation(u + foot[0], z + foot[2]) - root.position.y - 0.01;
            const stage = flowerStage(kind, this.state.day, e.tx, e.ty, i);
            wildflower(fringe, kind, foot, wildflowers[kind].height * (0.69 + rng() * 0.28), rng() * Math.PI * 2, false, stage);
          }
          instance.flowers = fringe.mesh(0, false);
          root.add(instance.flowers);
        }
      }
      if (native && !choked && !charred) instance.wing = butterfly(root);
    } else {
      root.add(debris(e.kind === 'burrow' ? 'burrow' : e.species, e.kind === 'burrow' ? 1 : e.hp));
      if (species === 'burrow') height = 0.48;
      else if (species === 'bottle') height = 0.25;
      else if (species === 'tire') height = 0.34;
      radius = Math.max(radius, 0.361);
    }
    const place = groundShade(this.sand.geometry, root, this.shade, radius * 2.84, radius * 2.47, isAnimal(e) ? 0.8 : 0.57);
    if (instance.actor) instance.moveShade = place;
    if (height > 1.22 && this.lite) {
      this.shadows.set(root, groundShade(this.sand.geometry, root, this.shade, radius * 2.9, radius * 2.34, .51));
    }
    this.register(String(e.id), root, radius, height);
    if (Math.hypot(u - POND.x, z - POND.z) < 6.8 && instance.body) reflectInPond(instance.body);
    this.residents.set(e.id, instance);
  }

  syncFire() {
    const s = this.state,
      live = new Set<string>();
    for (const f of s.fires) {
      const k = 'fire' + f.tx + '/' + f.ty;
      live.add(k);
      if (this.fires.has(k)) continue;
      const o = group(this.scene, f.tx + 0.5, elevation(f.tx + 0.5, f.ty + 0.5), f.ty + 0.5);
      this.fires.set(k, fieldFire(o, f));
      this.register(k, o, 0.59, 0.98);
    }
    for (const [key, f] of this.fires)
      if (!live.has(key)) {
        this.fires.delete(key);
        this.targets.delete(key);
        f.root.removeFromParent();
        disposeTree(f.root);
      }
    const charred = s.fireToday.tiles + '/' + s.firebreaks.length;
    if (charred === this.charred && this.fieldDay === s.day) return;
    this.charred = charred;
    this.fieldDay = s.day;
    disposeTree(this.scars);
    this.scars.clear();
    const patches = new Shapes();
    for (let i = 0; i < s.burned.length; i++) {
      const x = i % MAP_W,
        z = Math.floor(i / MAP_W),
        age = s.day - s.burned[i];
      if (age >= 10 || pondTile(x, z) || zoneAt(x, z) === 'base') continue;
      patches.ball(
        age < 3 ? 0x513f36 : age < 6 ? 0x987049 : 0xc79867,
        [x + 0.5, elevation(x + 0.5, z + 0.5), z + 0.5],
        [0.827 - age * 0.069, 0.057, 0.78 - age * 0.066],
        undefined,
        8,
      );
    }
    for (const f of s.firebreaks)
      if (f.until >= s.day) {
        for (let i = -2; i <= 2; i++)
          patches.box(
            0xffedc9,
            [f.tx + 0.5, elevation(f.tx + 0.5, f.ty + 0.5) + 0.046, f.ty + 0.5 + i * 0.193],
            [0.968, 0.05, 0.132],
          );
      }
    this.scars.add(patches.mesh(0, false));
  }

  setFrost(amount: number) {
    if ((Math.abs(this.frost - amount) < 0.012 && amount !== 0) || (!this.frost && !amount)) return;
    if (this.frost && !amount) {
      const p = this.sparks.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(i * 2.39) * 0.92 + 1);
      p.needsUpdate = true;
    }
    this.frost = amount;
    const ice = new T.Color(0xd5f4ff);
    for (const r of this.residents.values())
      if (r.body) {
        const low = ['rosemary', 'palmetto', 'cogon', 'natal'].includes(r.species);
        r.body.material.color.setHex(r.base!).lerp(ice, amount);
        r.body.material.emissive.copy(ice).multiplyScalar(amount * (low ? 0.53 : 0.19));
      }
    this.sand.material.emissive.copy(ice).multiplyScalar(amount * 0.18);
  }

  private atmosphere(t: number, x: number, z: number) {
    const s = this.state,
      w = s.weather.kind,
      wind = s.weather.wind;
    const charge = batteryFraction(s);
    this.bot.setCharge(charge);
    const light = stage?.reduced.matches ? 0 : clamp(1 - (t - this.flash) / .42, 0, 1);
    this.strike.visible = light > 0;
    this.strike.material.opacity = Math.min(1, light * 1.8);
    const mist = w === 'fog';
    const dusk = daylight(this.lighting, s.weather, this.season, charge, s.seed, s.day, t, light);
    this.lighting.sky.position.copy(this.camera.position);
    this.lighting.follow(x, z);
    this.bounce.position.set(x + 1.75 * Math.sin(this.yaw + .35), this.bot.root.position.y + 1.76,
      z + 1.75 * Math.cos(this.yaw + .35));
    this.bounce.color.copy(this.lighting.hemi.color).lerp(this.lighting.sun.color, .36);
    this.bounce.intensity = 5.2 - dusk * 1.4;
    if (this.weather) {
      this.weather.position.set(x, 0, z);
      const fall = Math.min(0.12, Math.max(0, t - this.rainTime)) * 21;
      this.rainTime = t;
      const pos = this.weather.geometry.attributes.position;
      // A streak and its path have the same slope. Strong gusts drive rain sideways.
      const slope = s.weather.windSpeed ** 2 * (1 + .17 * Math.sin(t * 3.1));
      const dx = wind.x * slope, dz = wind.y * slope;
      for (let j = 0; j < pos.count; j += 2) {
        const x = (pos.getX(j) + dx * fall + 31.5) % 21 - 10.5;
        const z = (pos.getZ(j) + dz * fall + 31.5) % 21 - 10.5;
        const y = (pos.getY(j) - fall + 12) % 12;
        pos.setXYZ(j, x, y, z);
        pos.setXYZ(j + 1, x - .31 * dx, y + .31, z - .31 * dz);
      }
      pos.needsUpdate = true;
    }
    this.sparks.visible = !this.rain && !mist;
    this.sparkleTime.value = t;
    this.sparks.material.size = this.frost ? .097 : .083 + dusk * .093;
    if (this.frost > 0) {
      // Ground glints, not falling snow.
      const p = this.sparks.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, elevation(x + p.getX(i), z + p.getZ(i)) + 0.068);
      p.needsUpdate = true;
    }
    if (this.frost > 0) this.sparks.position.set(x, 0, z);
    else this.sparks.position.set(x + Math.sin(t * 0.72), 0.17 + 0.16 * Math.cos(t * 0.79), z + Math.cos(t * 0.56));
    this.sparks.material.opacity = this.frost ? (0.49 + 0.47 * Math.sin(t * 7)) * this.frost : 0.39 + dusk * 0.46;
    this.sparks.material.color.set(this.frost ? 0xeaffff : this.season === 'fall' ? 0xffae30 : 0xffed8e);
    for (const fire of this.fires.values()) fire.animate(t, s.weather);
  }

  draw(time: number, w: number, h: number) {
    this.begin(time, w, h);
    if (!isOverlayOpen()) this.clock = time;
    const t = this.clock;
    const bot = this.bot.root;
    this.moveBotShade(bot.position);
    const angle = clamp(0.586 + (this.zoom - 1) * 0.935, 0.17, 1.195);
    const d = this.zoom * (11.7 + clamp(0.96 - w / h, 0, 0.63) * 7.9);
    const aim = bot.position.clone();
    aim.y += 0.38 + .39 * (1 - T.MathUtils.smoothstep(this.zoom, .58, .95));
    const forward = 0.089 * d;
    aim.x -= Math.sin(this.yaw) * forward;
    aim.z -= Math.cos(this.yaw) * forward;
    this.camera.position
      .set(Math.sin(this.yaw) * d * Math.cos(angle), d * Math.sin(angle), Math.cos(this.yaw) * d * Math.cos(angle))
      .add(aim);
    this.camera.lookAt(aim);
    const { x, z } = bot.position;
    this.atmosphere(t, x, z);
    const low = this.zoom < 0.87;
    // Even when the sky is above the main viewport, it is visible in the water.
    if (low) this.lighting.sky.layers.enable(0);
    else this.lighting.sky.layers.disable(0);
    this.pond.draw(t, bot.position, this.camera.position, this.state.weather, this.rain);
    for (const patch of this.patches) {
      if (!patch.geometry.boundingSphere) patch.geometry.computeBoundingSphere();
      const c = patch.geometry.boundingSphere!.center;
      patch.visible = Math.hypot(c.x - x, c.z - z) < (this.lite ? 13 : 19);
    }
    for (const e of this.state.entities) {
      const instance = this.residents.get(e.id);
      if (!instance) continue;
      const { root, body, actor, wing } = instance;
      if (isAnimal(e) && actor) {
        const dx = e.x / TILE - root.position.x,
          dz = e.y / TILE - root.position.z;
        const moving = Math.abs(dx) + Math.abs(dz) > 0.00001;
        if (moving) actor.root.rotation.y = Math.atan2(dx, dz);
        root.position.set(e.x / TILE, elevation(e.x / TILE, e.y / TILE), e.y / TILE);
        instance.moveShade?.();
        if (!(e.species === 'iguana' && this.state.weather.kind === 'cold')) actor.animate(e.id + t, moving);
      }
      if (body) {
        const close = root.position.distanceToSquared(bot.position) < (this.lite ? 64 : 121);
        const coarse = body.geometry.userData.silhouette;
        if (coarse) body.geometry.setDrawRange(0, close ? Infinity : coarse);
        if (instance.flowers) instance.flowers.visible = close;
        const { wind, windSpeed } = this.state.weather;
        const sway = windSpeed * .096 + Math.sin(t * (1.73 + windSpeed) + e.id) * (.012 + windSpeed * .061);
        body.rotation.set(wind.y * sway, body.rotation.y, -wind.x * sway, 'ZXY');
        if (wing) {
          wing.root.visible = close && !this.rain && this.state.weather.kind !== 'cold' && !this.fires.size;
          if (!wing.root.visible) continue;
          wing.root.position.set(Math.sin(t * 0.73) * 1.17, 1.13 + 0.38 * Math.sin(t * 1.54), Math.cos(t * 0.75) * 1.24);
          wing.flap(t);
        }
      }
    }
    const slope = Math.tan(angle);
    // Cut away foliage between the camera and bot, including the pod when driving behind it.
    for (const [key, hit] of this.targets) {
      const dist = Math.hypot(hit.root.position.x - x, hit.root.position.z - z);
      if (key !== 'robot') {
        hit.root.visible = dist < (low ? (this.lite ? 22 : 29) : (this.lite ? 16 : 22));
        if (!hit.root.visible) continue;
      }
      this.shadows.get(hit.root)?.cast(this.lighting.direction, this.lighting.sun.intensity, hit.height);
      if (hit.height < 1.22) continue;
      const dx = hit.root.position.x - x,
        dz = hit.root.position.z - z;
      if (key === 'pod') {
        hit.root.visible = !podObstructs(this.state.homeLevel, dx, dz, this.yaw, slope);
        continue;
      }
      const near = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw);
      const lateral = Math.abs(dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw));
      const resident = this.residents.get(Number(key));
      const foliage = resident?.body;
      // Wide crowns can hide the robot even when the trunk is off to one side.
      const clearance = foliage && hit.radius > 1.5 ? hit.radius + 0.28 : hit.radius * 0.72 + 0.15;
      const blocking =
        near > 0.12 &&
        lateral < clearance &&
        near * slope < hit.height - 0.36;
      // Keep a plant selectable and its field marks visible even if it is in front of the player.
      if (foliage && resident.canopy) {
        const mat = foliage.material;
        // Dozens of overlapping leaves can become opaque when the camera is in the crown.
        const gap = resident.canopy.distanceToPoint(this.camera.position);
        const opacity = blocking ? (hit.radius > 1.5 ? 0.04 : 0.052) : 1;
        mat.opacity = opacity * T.MathUtils.smoothstep(gap, 0.16, 1.25);
        const fading = mat.opacity < 1;
        if (mat.transparent !== fading) {
          mat.transparent = fading;
          mat.depthWrite = !fading;
          mat.side = fading ? T.FrontSide : T.DoubleSide;
          mat.needsUpdate = true;
        }
      } else hit.root.visible = !blocking;
    }
    this.finish(time);
    this.boundary(bot.position, this.camera);
  }
}
