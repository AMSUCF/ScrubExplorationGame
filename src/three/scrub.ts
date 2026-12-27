import * as T from 'three';
import { onDeck, POND, pondTile } from '../data/pond';
import { cypressPond } from './pond';
import { fieldShadows, visibleCells } from './visibility';
import { reflectInPond } from './water';
import { MAP_W, TILE } from '../config';
import { ROBOT_SPAWN, STATIONS, zoneAt } from '../data/map';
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
import { clearingView, coversSpecimen, fieldCamera, framePair, openCanopy, sideAngle, vineTurn } from './framing';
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
  hostId?: number;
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
  private understory: ReturnType<typeof groundCover>;
  private lighting = landscapeLighting(this.scene);
  // A little light bounced from the sand keeps the bot legible against a bright sky.
  private bounce = new T.PointLight(0xfff3df, 5.2, 3.65);
  private sand = terrain(this.scene);
  private trimSand = visibleCells(this.sand, 6);
  private visible = new T.Frustum();
  private reflected = new T.Frustum();
  private trimShadows = this.lite ? undefined : fieldShadows(this.scene, this.camera, this.lighting.direction, this.visible);
  private projection = new T.Matrix4();
  private mirror = new T.Matrix4().makeScale(1, -1, 1).setPosition(0, 2 * POND.water, 0);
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
  private lookAtTarget?: T.Object3D;
  private featured?: Resident;
  private cutaway?: ReturnType<typeof openCanopy>;
  private ice = new T.Color(0xd5f4ff);
  private subjectCenter = new T.Vector3();
  private subjectWidth = 0;
  private subjectHeight = 0;
  private pitchBias = 0;
  private outline = new T.Box3();
  private sideAngle = 0;
  private zoomBias = 1;
  private aim = new T.Vector3();
  private focus = new T.Vector3();
  private offset = new T.Vector3();
  private tutorial = '';
  private next?: (key: string) => void;
  private rain = 0;
  private charred = '';

  constructor(readonly state: GameState) {
    super();
    this.season = seasonOf(state.day);
    this.boundary = preserveBoundary(this.scene, this.lite, undefined, state.day);
    this.understory = groundCover(this.scene, this.lite, state.day, state.burned, this.sand);
    this.controls(innerWidth / innerHeight < 0.8 ? -0.096 : -0.51);
    this.opening = state.day === 1 && !state.scanned.includes('cogon');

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
    const instance: Resident = { root, signature, species, hostId: host?.id };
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
    for (const r of this.residents.values()) this.tint(r);
    this.sand.material.emissive.copy(this.ice).multiplyScalar(amount * .18);
  }

  private tint(r: Resident) {
    if (!r.body) return;
    const mat = r.body.material;
    const low = r.species === 'rosemary' || r.species === 'palmetto' || r.species === 'cogon' || r.species === 'natal';
    mat.color.setHex(r.base!).lerp(this.ice, this.frost);
    mat.emissive.copy(this.ice).multiplyScalar(this.frost * (low ? .53 : .19));
    if (r === this.featured) {
      // A little reflected light from the bot's scanner. Keep leaf colour,
      // burn marks and frost legible even inside a dense oak thicket.
      mat.color.multiplyScalar(1.35);
      mat.emissive.r += .022;
      mat.emissive.g += .018;
      mat.emissive.b += .006;
    }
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
    this.bounce.position.set(x + 1.75 * Math.sin(this.yaw + this.orbitOffset + .35), this.bot.root.position.y + 1.76,
      z + 1.75 * Math.cos(this.yaw + this.orbitOffset + .35));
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
    if (this.opening && this.robot) {
      const { x, y } = this.robot;
      if (this.tray || Math.hypot(x - ROBOT_SPAWN.x, y - ROBOT_SPAWN.y) > TILE * .45) this.opening = false;
    }
    this.begin(time, w, h, this.opening ? clearingView(w / h) : undefined);
    if (!isOverlayOpen()) this.clock = time;
    const t = this.clock;
    const bot = this.bot.root;
    this.moveBotShade(bot.position);
    const { pitch, distance, close } = fieldCamera(w / h, this.zoom);
    const hit = this.inspecting;
    const subject = hit && (!this.manual || hit.root === this.lookAtTarget) &&
      hit.root.position.distanceToSquared(bot.position) < (1.88 + hit.radius * .62) ** 2
      ? hit : undefined;
    if (subject?.root !== this.lookAtTarget) {
      this.lookAtTarget = subject?.root;
      // A vine's tap target is at its base. Its leaves can actually be
      // several metres up a neighbouring tree. Measure the current model,
      // without the shadows, once on approach.
      const previous = this.featured;
      this.featured = subject ? this.residents.get(Number(this.selected)) : undefined;
      if (previous) this.tint(previous);
      if (this.featured) this.tint(this.featured);
      const foliage = this.featured?.body;
      this.outline.makeEmpty();
      if (subject && foliage) this.outline.setFromObject(foliage, true);
      this.cutaway?.restore();
      this.cutaway = undefined;
      this.greetingYaw = undefined;
      this.sideAngle = 0;
      if (subject) {
        const p = subject.root.position;
        const dx = p.x - bot.position.x, dz = p.z - bot.position.z;
        const host = this.featured?.hostId === undefined ? undefined : this.residents.get(this.featured.hostId);
        if (!stage?.reduced.matches) this.sideAngle = host
          ? vineTurn(bot.position, p, host.root.position, this.yaw) : sideAngle(dx, dz, this.yaw);
        const eye = this.yaw + this.sideAngle;
        // Turn back towards the player to present a find. Keep this
        // heading fixed if they decide to orbit it for a closer look.
        this.greetingYaw = eye + Math.sign(dx * Math.cos(eye) - dz * Math.sin(eye)) * .88;
        const tree = host?.body ?? foliage;
        if (tree) this.cutaway = openCanopy(tree, bot.position, eye, host ? p : undefined);
      }
    }
    const follow = this.ease * .82;
    // A pinch or drag starts from the current close-up. Keep its framing
    // until the tray closes, so zooming in never moves the model away.
    const adjust = !subject || !this.manual;
    if (adjust) this.orbitOffset += (this.sideAngle - this.orbitOffset) * follow;
    const yaw = this.yaw + this.orbitOffset;
    const sn = Math.sin(yaw), cs = Math.cos(yaw);
    // Keep the same heading and zoom settings for when the tray closes. The
    // temporary framing must fit both the item and the bot above the tray.
    const forward = .086 * distance;
    const aim = this.aim.set(-sn * forward, .43 + .31 * close, -cs * forward);
    let bias = 1;
    if (subject) {
      const p = subject.root.position;
      const bounds = this.outline;
      if (bounds.isEmpty()) this.subjectCenter.copy(p).y += subject.height * .5;
      else bounds.getCenter(this.subjectCenter);
      this.focus.copy(this.subjectCenter).sub(bot.position);
      const width = Math.max(w * .47, w - (this.tray?.right ?? 0)) / h;
      const freeHeight = Math.max(.42, 1 - ((this.tray?.bottom ?? 0) + this.headroom) / h);
      const height = bounds.isEmpty() ? subject.height : bounds.max.y - p.y;
      const radius = bounds.isEmpty() ? subject.radius :
        Math.max(.37, (bounds.max.x - bounds.min.x + bounds.max.z - bounds.min.z) * .245);
      this.subjectWidth = clamp(radius * .64, .36, 1.2);
      this.subjectHeight = height;
      const across = this.focus.x * cs - this.focus.z * sn;
      const pair = framePair(across, radius, height, width, freeHeight);
      this.focus.x += (pair.center - across) * cs;
      this.focus.z -= (pair.center - across) * sn;
      // A climbing vine's centre is well behind the bot's tracks.
      // Move our focus towards the nearer feet to keep the wheels
      // and the bottom of the stem clear of the action tray.
      const front = Math.max(0, (p.x - bot.position.x) * sn + (p.z - bot.position.z) * cs);
      const depth = Math.max(0, front - this.focus.x * sn - this.focus.z * cs);
      this.focus.x += sn * depth * .72;
      this.focus.z += cs * depth * .72;
      this.focus.y = pair.lift + (p.y - bot.position.y) * .75 - depth * .09;
      bias = clamp(pair.distance / distance, .42, 1.52);
      this.focus.sub(aim);
    } else this.focus.set(0,0,0);
    this.offset.lerp(this.focus, follow);
    if (adjust) this.zoomBias += (bias - this.zoomBias) * follow;
    const lower = subject && this.subjectHeight > 2.1 && !stage?.reduced.matches ? Math.max(0, pitch - .315) : 0;
    if (adjust) this.pitchBias += (lower - this.pitchBias) * follow;
    const angle = Math.max(.18, pitch - this.pitchBias);
    const d = distance * this.zoomBias;
    aim.add(bot.position).add(this.offset);
    this.camera.position
      .set(sn * d * Math.cos(angle), d * Math.sin(angle), cs * d * Math.cos(angle))
      .add(aim);
    this.camera.lookAt(aim);
    const { x, z } = bot.position;
    this.atmosphere(t, x, z);
    const low = this.zoom < 0.87;
    // Even when the sky is above the main viewport, it is visible in the water.
    if (low) this.lighting.sky.layers.enable(0);
    else this.lighting.sky.layers.disable(0);
    this.pond.draw(t, bot.position, this.camera.position, this.state.weather, this.rain);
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
        if (root.position.distanceToSquared(bot.position) > (low ? 30 : 23) ** 2) continue;
        instance.moveShade?.();
        if (!(e.species === 'iguana' && this.state.weather.kind === 'cold')) actor.animate(e.id + t, moving);
      }
      if (body) {
        const distance2 = root.position.distanceToSquared(bot.position);
        if (distance2 > (low ? 30 : 23) ** 2) continue;
        const close = distance2 < (this.lite ? 64 : 121);
        const coarse = body.geometry.userData.silhouette;
        if (coarse && this.cutaway?.mesh !== body) body.geometry.setDrawRange(0, close ? Infinity : coarse);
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
      if (key !== 'robot') {
        const range = low ? (this.lite ? 22 : 29) : (this.lite ? 16 : 22);
        const dx = hit.root.position.x - x, dz = hit.root.position.z - z;
        hit.root.visible = dx * dx + dz * dz < range * range;
        if (!hit.root.visible) continue;
      }
      this.shadows.get(hit.root)?.cast(this.lighting.direction, this.lighting.sun.intensity, hit.height);
      // Small plantings also need to come back after a close-up.
      if (hit.height < 1.22 && !subject && !this.residents.get(Number(key))?.body) continue;
      const dx = hit.root.position.x - x,
        dz = hit.root.position.z - z;
      if (key === 'pod') {
        hit.root.visible = hit === subject || !podObstructs(this.state.homeLevel, dx, dz, yaw, slope);
        continue;
      }
      const near = dx * sn + dz * cs;
      const lateral = Math.abs(dx * cs - dz * sn);
      const resident = this.residents.get(Number(key));
      const foliage = resident?.body;
      // Wide crowns can hide the robot even when the trunk is off to one side.
      const clearance = foliage && hit.radius > 1.5 ? hit.radius + 0.28 : hit.radius * 0.72 + 0.15;
      let blocking = near > .12 && lateral < clearance && near * slope < hit.height - .36;
      if (subject) {
        const rx = hit.root.position.x - subject.root.position.x, rz = hit.root.position.z - subject.root.position.z;
        const ahead = rx * sn + rz * cs;
        blocking = hit !== subject && (blocking ||
          (ahead > .12 && Math.abs(rx * cs - rz * sn) < clearance && ahead * slope < hit.height - .36));
      }
      // Keep an air potato and its host together even in a crowded thicket.
      const host = this.featured?.hostId === Number(key);
      const attached = resident?.hostId === Number(this.selected);
      if (subject && hit !== subject && !host && !attached && resident?.canopy &&
          coversSpecimen(resident.canopy, this.subjectCenter, this.subjectWidth, this.subjectHeight, sn, cs, slope)) {
        hit.root.visible = false;
        continue;
      }
      if (hit.height < 1.22 && !foliage) continue;
      // Keep a plant selectable and its field marks visible even if it is in front of the player.
      if (foliage && resident.canopy) {
        const mat = foliage.material;
        // Dozens of overlapping leaves can become opaque when the camera is in the crown.
        const gap = resident.canopy.distanceToPoint(this.camera.position);
        const opacity = blocking && !attached && !host ? (hit.radius > 1.5 ? .04 : .052) : 1;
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
    this.projection.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this.visible.setFromProjectionMatrix(this.projection);
    // The reflected eye sees some of the bank above the top edge of the main view.
    const nearWater = Math.hypot(x - POND.x, z - POND.z) < (this.lite ? 8.6 : 10.5);
    const mirror = this.pond.waterVisible(this.visible) && nearWater
      ? this.reflected.setFromProjectionMatrix(this.projection.multiply(this.mirror)) : undefined;
    this.trimShadows?.(mirror);
    this.trimSand(this.visible, mirror);
    this.pond.trim(this.visible, mirror);
    this.understory.trim?.(this.visible);
    // Tight boxes are useful here: a flat patch's bounding sphere sticks
    // out several metres above the grass along the far edge of the screen.
    const range = this.lite ? 13 : 19;
    for (const patch of this.understory.patches) {
      const geometry = patch.geometry;
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      const c = geometry.boundingSphere!.center;
      const dx = c.x - x, dz = c.z - z;
      patch.visible = dx * dx + dz * dz < range * range;
      if (!patch.visible) continue;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      patch.visible = this.visible.intersectsBox(geometry.boundingBox!);
    }
  }
}
