import { artUrl } from '../art/url';
import * as T from 'three';
import { TILE } from '../config';
import type { Robot } from '../entities/Robot';
import type { Target } from '../systems/actions';
import { renderIcons } from '../ui/icons';
import { isOverlayOpen } from '../ui/overlays';
import { makeBot } from './robot';
import { clamp, group, shadeMap } from './shapes';
import { stage, View } from './stage';

export function targetKey(target: Target) {
  switch (target.type) {
    case 'station':
      return target.station.kind;
    case 'fire':
      return 'fire' + target.tx + '/' + target.ty;
    case 'entity':
      return String(target.entity.id);
    case 'home':
      return target.item.kind + (target.item.index ?? '');
    case 'self':
      return 'robot';
  }
}
type Label = { element: HTMLElement; anchor: T.Object3D; height: number; edge: boolean };
type Hit = { root: T.Object3D; radius: number; height: number };
type GuideTarget = string | { x: number; y: number };

export abstract class PlayView implements View {
  readonly camera = new T.PerspectiveCamera(43, 1, 0.07, 145);
  readonly scene = new T.Scene();
  readonly shade = shadeMap();
  readonly bot = makeBot(this.scene);
  readonly markers = document.createElement('div');
  readonly signal = new AbortController();
  readonly labels = new Map<string, Label>();
  readonly landmarks = new Map<string, () => void>();
  readonly targets = new Map<string, Hit>();
  readonly cursor = new T.Mesh(
    new T.RingGeometry(0.935, 1, 48),
    new T.MeshBasicMaterial({
      color: 0xffed71,
      side: T.DoubleSide,
      depthTest: true,
      transparent: true,
      depthWrite: false,
    }),
  );
  readonly pulse = this.cursor.clone();
  private ray = new T.Raycaster();
  private heading = 0;
  private lastYaw = 0;
  private targetYaw = 0;
  private targetZoom = 1;
  private drag?: number;
  private pulseAt = 0;
  private w = 1;
  private h = 1;
  private markerTime = 0;
  protected selected?: string;
  protected ease = 1;
  protected tray?: { bottom: number; right: number };
  private sideShift = 0;
  protected manual = false;
  protected opening = true;
  protected orbitOffset = 0;
  protected greetingYaw?: number;
  canOrbit = false;
  private readonly hand = document.createElement('button');
  private guideTarget: GuideTarget | null = null;
  private coachTop = 0;
  private shift = 0;
  protected headroom = 0;
  protected coachHeight = 0;
  protected coachAtSide = false;
  robot?: Robot;
  working = false;
  yaw = 0;
  zoom = 1;
  abstract draw(time: number, w: number, h: number): void;
  abstract height(x: number, z: number): number;

  constructor() {
    this.markers.className = 'world-labels';
    this.hand.className = 'guide-hand';
    this.hand.hidden = true;
    this.hand.setAttribute('aria-label', 'Go to the tutorial target');
    this.markers.append(this.hand);
    document.getElementById('ui')!.prepend(this.markers);
    this.bot.root.scale.setScalar(0.787);
    this.register('robot', this.bot.root, 0.47, 1.17);
    this.cursor.rotation.x = this.pulse.rotation.x = -Math.PI / 2;
    this.cursor.visible = this.pulse.visible = false;
    this.cursor.renderOrder = this.pulse.renderOrder = 10;
    this.pulse.material = this.cursor.material.clone();
    this.pulse.geometry = new T.RingGeometry(.87, 1, 32);
    this.scene.add(this.cursor, this.pulse);
  }

  face(yaw: number, zoom: number) {
    this.opening = false;
    // Use the nearest equivalent heading after a player has orbited the scene.
    this.targetYaw = this.yaw + Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
    this.targetZoom = zoom;
  }

  /** Preserve a chosen camera angle while the player is inspecting a target. */
  protected get inspecting() {
    return this.tray && this.selected && this.selected !== 'robot' ? this.targets.get(this.selected) : undefined;
  }

  orbit(dx: number, ratio: number) {
    this.opening = false;
    this.manual = !!this.tray;
    this.targetYaw -= dx * Math.min(.011, 6 / this.w);
    this.targetZoom = clamp(this.targetZoom * ratio, .53, 1.57);
  }

  controls(yaw: number) {
    this.canOrbit = true;
    this.targetYaw = this.yaw = yaw;
    const nav = document.createElement('nav');
    nav.className = 'camera-controls';
    nav.setAttribute('aria-label', 'Camera');
    const rotate = 'M7 6 2 11l5 5M2 11c.8-4 10-5 16-2s3 9-7 9';
    const options = [
      ['left', 'Turn left (Q)', rotate],
      ['view', 'Change view (V)', 'M20 21l-5-5 M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M7 10h7 M10.5 6.5v7'],
      ['right', 'Turn right (R)', rotate],
    ];
    const act = (key?: string) => {
      if (!key || isOverlayOpen()) return;
      this.opening = false;
      this.manual = !!this.tray;
      if (key === 'view') this.targetZoom = this.targetZoom < 0.93 ? 1.42 : this.targetZoom > 1.07 ? 1 : 0.58;
      else this.targetYaw += ((key === 'left' ? -1 : 1) * Math.PI) / 4;
    };
    for (const [key, label, path] of options) {
      const el = document.createElement('button');
      el.setAttribute('aria-label', label);
      el.title = label;
      el.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round"><path d="' +
        path +
        '"/></svg>';
      el.addEventListener('click', e => {
        act(key);
        if (e.detail) el.blur();
      });
      nav.append(el);
    }
    this.markers.append(nav);
    const opts = { signal: this.signal.signal };
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !this.robot) return;
        if (e.code === 'KeyQ') act('left');
        if (e.code === 'KeyR') act('right');
        if (e.code === 'KeyV') act('view');
      },
      opts,
    );
    const area = document.getElementById('game')!;
    area.addEventListener(
      'wheel',
      (e) => {
        if (isOverlayOpen() || !this.robot) return;
        e.preventDefault();
        this.orbit(0, Math.exp(e.deltaY * 0.00135));
      },
      { ...opts, passive: false },
    );
    area.addEventListener('contextmenu', (e) => e.preventDefault(), opts);
    area.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button === 2 && this.robot) this.drag = e.clientX;
      },
      opts,
    );
    window.addEventListener(
      'pointermove',
      (e) => {
        if (this.drag === undefined || isOverlayOpen()) return;
        this.orbit(e.clientX - this.drag, 1);
        this.drag = e.clientX;
      },
      opts,
    );
    const release = () => { this.drag = undefined; };
    window.addEventListener('pointerup', release, opts);
    window.addEventListener('pointercancel', release, opts);
    window.addEventListener('blur', release, opts);
  }

  register(key: string, root: T.Object3D, radius: number, height: number) {
    this.targets.set(key, { root, radius, height });
  }

  label(key: string, anchor: T.Object3D, height: number, html: string, edge = false, action?: () => void) {
    this.unlabel(key);
    const element = document.createElement(action ? 'button' : 'span');
    element.className = 'scene-label pin-' + key;
    element.innerHTML = renderIcons(html);
    if (action) element.addEventListener('click', action);
    this.markers.append(element);
    this.labels.set(key, { element, anchor, height, edge });
    return element;
  }
  unlabel(key: string) {
    this.labels.get(key)?.element.remove();
    this.labels.delete(key);
  }

  /** Straight down each pixel's perspective ray, with a few refinements on rolling sand. */
  ground(sx: number, sy: number) {
    this.ray.setFromCamera(new T.Vector2((sx / this.w) * 2 - 1, 1 - (sy / this.h) * 2), this.camera);
    const ray = this.ray.ray;
    if (ray.direction.y >= -0.01) return null;
    const p = new T.Vector3();
    let h = 0;
    for (let i = 0; i < 5; i++) {
      ray.at((h - ray.origin.y) / ray.direction.y, p);
      h = this.height(p.x, p.z);
    }
    return { x: p.x * TILE, y: p.z * TILE };
  }
  project(x: number, y: number, z: number) {
    const p = new T.Vector3(x, y, z).project(this.camera);
    return { x: ((p.x + 1) * this.w) / 2, y: ((1 - p.y) * this.h) / 2, depth: p.z };
  }
  /** A generous silhouette around thin stems, legs and antennae, also used by touch. */
  screen(key: string) {
    const hit = this.targets.get(key);
    if (!hit) return null;
    const pos = hit.root.position;
    return this.project(pos.x, pos.y + hit.height * 0.48, pos.z);
  }
  pick(sx: number, sy: number, touch = false) {
    let best = Infinity,
      selected: string | undefined;
    for (const [key, hit] of this.targets) {
      if (!hit.root.visible) continue;
      const p = this.screen(key)!;
      if (p.depth >= 1 || p.depth <= 0) continue;
      const d = this.camera.position.distanceTo(hit.root.position);
      const unit = this.h / (2 * d * Math.tan((this.camera.fov * Math.PI) / 360));
      const radius = Math.max(touch ? 22 : 17, unit * hit.radius);
      const h = Math.max(touch ? 22 : 18, unit * (hit.height * 0.44 + hit.radius * 0.61));
      const score = Math.hypot((sx - p.x) / radius, (sy - p.y) / h);
      if (score > 1) continue;
      const weighted = score + d * 0.012 + (hit.radius > 1 ? 0.12 : 0);
      if (weighted < best) {
        best = weighted;
        selected = key;
      }
    }
    return selected;
  }

  highlight(target?: Target, tray?: { bottom: number; right: number }) {
    const key = target ? targetKey(target) : undefined;
    if (key !== this.selected || !tray) this.manual = false;
    this.tray = tray;
    if (key === this.selected) return;
    if (this.selected) this.labels.get(this.selected)?.element.classList.remove('pointed');
    this.selected = key;
    if (key) this.labels.get(key)?.element.classList.add('pointed');
  }

  /** The same coach drives both views. Project its target only once the current camera is ready. */
  guideTo(target: GuideTarget | null, active: boolean, top: number, cover: number, visit: () => void) {
    this.guideTarget = target;
    this.coachTop = top;
    this.coachHeight = active ? cover : 0;
    this.coachAtSide = active && cover === 0 && innerHeight <= 540 && innerWidth > innerHeight;
    this.markers.classList.toggle('guided', active);
    this.hand.onclick = target ? visit : null;
    if (!target) this.hand.hidden = true;
  }

  private placeHand() {
    const target = this.guideTarget;
    if (target === null) return;
    const p = typeof target === 'string'
      ? this.screen(target)
      : this.project(target.x / TILE, this.height(target.x / TILE, target.y / TILE), target.y / TILE);
    this.hand.hidden = !p;
    if (!p) return;
    // Keep a tappable arrow inside the play area if the goal is behind the camera or under the HUD.
    const left = 30;
    const right = this.w - 30 - (this.coachAtSide ? Math.min(290, this.w * 0.36) + 10 : 0);
    const bottom = this.h - 102;
    const top = Math.min(this.coachTop + 34, bottom - 55);
    const cx = (left + right) / 2, cy = (top + bottom) / 2;
    const behind = p.depth > 1 || p.depth < 0;
    const dx = (p.x - cx) * (behind ? -1 : 1);
    const dy = (p.y - cy) * (behind ? -1 : 1);
    const scale = Math.min((right - left) / 2 / Math.max(0.001, Math.abs(dx)), (bottom - top) / 2 / Math.max(0.001, Math.abs(dy)));
    const edge = behind || scale < 1;
    this.hand.classList.toggle('edge', edge);
    this.hand.style.left = Math.round(edge ? cx + dx * scale : p.x) + 'px';
    this.hand.style.top = Math.round(edge ? cy + dy * scale : p.y) + 'px';
    this.hand.style.setProperty('--direction', Math.atan2(dy, dx) + 'rad');
  }
  movement(input: { x: number; y: number }) {
    const c = Math.cos(this.yaw + this.orbitOffset),
      s = Math.sin(this.yaw + this.orbitOffset);
    return { x: input.x * c + input.y * s, y: input.y * c - input.x * s };
  }
  ping(x: number, y: number) {
    this.pulseAt = performance.now();
    this.pulse.position.set(x / TILE, this.height(x / TILE, y / TILE) + 0.07, y / TILE);
  }
  float(x: number, y: number, text: string, texture?: string) {
    const id = 'gain' + this.markerTime++;
    const point = group(this.scene, x / TILE, this.height(x / TILE, y / TILE), y / TILE);
    const label = this.label(id, point, 1.48, (texture ? '<img src="' + artUrl(texture + '.png') + '" alt=""/>' : '') + text);
    label.classList.add('gain');
    setTimeout(() => {
      this.unlabel(id);
      point.removeFromParent();
    }, 1150);
  }
  protected begin(t: number, w: number, h: number, opening?: { yaw: number; slide: number }) {
    // Recompose on rotation only before the first move. Once the player
    // takes the camera, keep their heading through every resize.
    if (opening) this.targetYaw = this.yaw = opening.yaw;
    this.w = w;
    this.h = h;
    this.camera.aspect = w / h;
    const now = performance.now();
    const dt = clamp((now - this.lastYaw) / 1000, 0, 0.15);
    this.lastYaw = now;
    const speed = stage?.reduced.matches ? 1 : 1 - Math.exp(-dt * 10);
    this.ease = speed;
    const side = this.coachAtSide ? Math.min(290, w * .36) * .4 : 0;
    const below = Math.min(this.tray?.bottom ?? 0, h * .48);
    const beside = Math.min(this.tray?.right ?? 0, w * .53);
    this.headroom = Math.max(this.tray ? clamp(.1 * h, 56, 92) : 0, Math.min(this.coachHeight, h * .26));
    this.shift += ((this.headroom - below) * .5 - this.shift) * speed;
    if (opening) this.sideShift = side - w * opening.slide;
    else this.sideShift += (Math.max(side, beside * .5) - this.sideShift) * speed;
    this.camera.setViewOffset(w, h, this.sideShift, -this.shift, w, h);
    this.yaw += (this.targetYaw - this.yaw) * speed;
    this.zoom += (this.targetZoom - this.zoom) * speed;
    if (this.robot) {
      const { feet, facing, busy, body } = this.robot;
      const x = feet.x / TILE,
        z = feet.y / TILE;
      this.bot.root.position.set(x, this.height(x, z) + 0.012, z);
      const angle = this.greetingYaw !== undefined && this.inspecting && !busy && !this.working
        ? this.greetingYaw : Math.atan2(facing.x, facing.y);
      const turn = angle - this.heading;
      this.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * speed;
      this.bot.root.rotation.y = this.heading;
      this.bot.animate(t, busy || body.body?.velocity.lengthSq() ? 1 : 0, body.texture.key === 'robot_happy', this.working);
    }
  }

  protected finish(t: number) {
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.placeHand();
    const hit = this.selected && this.targets.get(this.selected);
    this.cursor.visible = !!hit;
    if (hit) {
      const p = hit.root.position;
      const r = clamp(hit.radius * .83, .46, 1.02);
      const cursor = this.cursor;
      if (!cursor.position.equals(p) || r !== cursor.scale.x) {
        // Follow the ground instead of drawing through feet and leaves.
        cursor.position.copy(p);
        cursor.scale.setScalar(r);
        const pos = cursor.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const y = this.height(p.x + pos.getX(i) * r, p.z - pos.getY(i) * r);
          pos.setZ(i, (y - p.y + .04) / r);
        }
        pos.needsUpdate = true;
      }
      cursor.material.opacity = stage?.reduced.matches ? .9 : .82 + .14 * Math.sin(t * 4);
    }
    const f = (performance.now() - this.pulseAt) / 630;
    this.pulse.visible = f < 1;
    if (f < 1) {
      this.pulse.scale.setScalar(0.23 + f * 0.51);
      this.pulse.material.opacity = 1 - f;
    }
    for (const { element, anchor, height, edge } of this.labels.values()) {
      const pos = anchor.position;
      const p = this.project(pos.x, pos.y + height, pos.z);
      if (!edge && (p.depth <= 0 || p.depth >= 1 || p.y < 0 || p.x < 0 || p.x > this.w)) {
        element.hidden = true;
        continue;
      }
      element.hidden = false;
      const x = edge ? clamp(p.x, 54, this.w - 54) : p.x;
      // Clear the actual tools rather than pushing the objective deep into the scene.
      const minY = Math.max(110, this.coachTop + 54);
      const y = edge ? clamp(p.y, Math.min(minY, this.h - 100), this.h - 100) : p.y;
      element.style.left = x + 'px';
      element.style.top = y + 'px';
    }
  }
  destroy() {
    this.markers.remove();
    this.signal.abort();
  }
}
