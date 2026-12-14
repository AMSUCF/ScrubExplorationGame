import * as T from 'three';
import { mulberry32 } from '../../systems/rng';
import { palmetto, sandPine, tuft } from '../flora';
import { terrain } from '../landscape';
import { clamp, contact, group, type Point, shadeMap, Shapes } from '../shapes';
import { stage, type View } from '../stage';
import { wildflower } from '../wildflowers';

export const ease = (value: number) => 1 - (1 - clamp(value, 0, 1)) ** 3;
export const point = (x: number, y: number, z = 0): Point => [x, -y, z];

/** A second camera on the main renderer. Its framing follows the accessible
 * controls in CSS pixels, even on a rotated phone or a zoomed desktop. */
export class Closeup implements View {
  readonly scene = new T.Scene();
  readonly camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 5600);
  readonly reduced = !!stage?.reduced.matches;
  readonly ground = group(this.scene);
  readonly light = new T.HemisphereLight(0xfff9ec, 0xffe0be, 1.63);
  readonly sun = new T.DirectionalLight(0xfff0cf, 2.12);
  private shade?: T.Texture;
  private surface?: Element;
  private span = 540;
  private start = 0;
  private release?: () => void;
  private animate?: (time: number) => void;
  private base = 0;
  private slope = 1;
  panX = 0;
  panY = 0;

  constructor(readonly root: HTMLElement) {
    root.classList.add('fieldwork');
    this.camera.position.z = 1900;
    this.scene.background = new T.Color(0xbfe8ee);
    this.scene.fog = new T.Fog(0xfff3ce, 2110, 3350);
    this.sun.position.set(-250, 640, 440);
    this.sun.target.position.set(270, -300, 0);
    this.sun.castShadow = !stage?.lite;
    this.sun.shadow.mapSize.setScalar(1024);
    Object.assign(this.sun.shadow.camera, { left: -550, right: 550, top: 550, bottom: -550, near: 30, far: 2300 });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.shadow.normalBias = 1.2;
    this.sun.shadow.bias = -0.00028;
    this.scene.add(this.light, this.sun, this.sun.target);
  }

  /** Camera looks down on the ground. A point at (x, y) projects back onto
   * that same control coordinate at any elevation. */
  floor(base: number, tilt: number, sand = true) {
    this.base = base;
    this.slope = Math.sin(tilt);
    this.ground.position.y = -base;
    this.ground.rotation.x = tilt;
    if (sand) {
      const earth = terrain(this.scene, true);
      this.ground.add(earth);
      earth.position.x = 270;
      earth.scale.setScalar(108);
    }
  }
  at(x: number, y: number, height = 0): Point {
    return [x, height, (y - this.base + height * Math.cos(this.ground.rotation.x)) / this.slope];
  }
  shadow(x: number, y: number, width: number, depth = width * .79, alpha = .58) {
    const patch = contact(this.ground, this.shade ??= shadeMap(), width, depth, alpha);
    patch.position.set(...this.at(x, y));
    patch.position.y = .85;
    return patch;
  }

  /** Reuse the field's painted sand, upland pines, fans and small ground cover.
   * Keep the work area clear of decorative stems. */
  clearing(seed: number, baseline = 454, tilt = .37, margin = 0) {
    this.floor(baseline, tilt);
    const rng = mulberry32(seed);
    const shrubs = new Shapes();
    const edge = baseline - this.slope * 1010;
    for (let i = 0; i < 20; i++) {
      const x = (i - 10) * 132 + 260;
      if (i % 3 === 1) sandPine(shrubs, rng, this.at(x, edge - 100), 260 + rng() * 231, 3, true);
      palmetto(shrubs, rng, this.at(x, edge + rng() * 105 - 70), 61 + rng() * 68, true);
    }
    for (let i = 0; i < 230; i++) {
      const x = rng() * 1870 - 654, y = rng() * 980 - 86;
      if (x > -margin && x < 540 + margin && y > edge && y < 546 + margin) continue;
      const p = this.at(x, y);
      tuft(shrubs, rng, p, 7 + rng() * 24, i % 7 === 0, 10);
      if (i % 13 === 0) palmetto(shrubs, rng, p, 33 + rng() * 51, true);
      else if (i % 6 === 1) wildflower(shrubs, i % 4 === 1 ? 'bidens' : 'greeneyes', p, 28 + rng() * 31, rng() * 6);
    }
    this.ground.add(shrubs.mesh(0, false));
  }

  mount(surface: Element, span: number, animate?: (time: number) => void) {
    this.surface = surface;
    this.span = span;
    this.animate = animate;
    this.start = performance.now();
    this.release = stage!.focus(this);
  }
  draw(_time: number, width: number, height: number) {
    if (!this.surface) return;
    const now = (performance.now() - this.start) / 1000;
    this.animate?.(now);
    const rect = this.surface.getBoundingClientRect();
    if (!rect.width) return;
    const unit = this.span / rect.width;
    const cam = this.camera;
    cam.left = this.panX - rect.left * unit;
    cam.top = rect.top * unit - this.panY;
    cam.right = cam.left + width * unit;
    cam.bottom = cam.top - height * unit;
    // Settle into the task. The interactive plane stays fixed under the finger.
    const approach = this.reduced ? 0 : 1 - ease(now / .42);
    cam.zoom = 1 - approach * .145;
    cam.updateProjectionMatrix();
  }
  /** Save just the photograph, without the reticle, HUD or surrounding controls. */
  print(focus: number) {
    if (!stage || !this.surface) return;
    stage.render(0);
    const source = stage.renderer.domElement;
    const bounds = source.getBoundingClientRect(), crop = this.surface.getBoundingClientRect();
    const sx = source.width / bounds.width, sy = source.height / bounds.height;
    // Keep the sharp, larger crop only while reviewing the shot. The saved
    // game holds at most one 336 × 224 JPEG per species.
    const review = document.createElement('canvas');
    review.width = clamp(Math.round(crop.width * sx), 336, 1440);
    review.height = Math.round(review.width * 2 / 3);
    const ctx = review.getContext('2d')!;
    ctx.filter = `blur(${(1 - focus) * review.width / 168}px)`;
    ctx.drawImage(source, (crop.x - bounds.x) * sx, (crop.y - bounds.y) * sy, crop.width * sx, crop.height * sy, 0, 0, review.width, review.height);
    const print = document.createElement('canvas');
    print.width = 336;
    print.height = 224;
    print.getContext('2d')!.drawImage(review, 0, 0, 336, 224);
    return { review, thumb: print.toDataURL('image/jpeg', .84) };
  }
  close() { this.release?.(); }
  destroy() {
    this.root.classList.remove('fieldwork');
    this.root.classList.add('fieldwork-ended');
    if (stage) stage.renderer.domElement.style.removeProperty('filter');
  }
}

export function closeup(root: HTMLElement) {
  return stage ? new Closeup(root) : undefined;
}
