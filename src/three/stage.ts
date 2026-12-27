import * as T from 'three';
import type { CoverCast } from './cover';
import { drawSize, FrameBudget, FramePacer } from './pacing';
import { disposeTree } from './shapes';

function softwareGL(context: WebGL2RenderingContext) {
  const info = context.getExtension('WEBGL_debug_renderer_info');
  return !!info && /swiftshader|llvmpipe|software/i.test(context.getParameter(info.UNMASKED_RENDERER_WEBGL));
}

export interface View {
  cover?: boolean;
  cast?: CoverCast;
  scene: T.Scene;
  camera: T.Camera;
  draw(time: number, w: number, h: number): void;
  destroy?(): void;
}

/** A single WebGL context for the title and playable scenes. Phaser's canvas handles input and is the
 * playable compatibility renderer on devices without WebGL 2. */
export class Stage {
  readonly renderer: T.WebGLRenderer;
  readonly software: boolean;
  readonly lite: boolean;
  private pending: WebGLSync | null = null;
  private view?: View;
  private activity?: View;
  get cast() { return this.view?.cast; }
  private width = 0;
  private height = 0;
  intermediate = false;
  private elapsed = 0;
  private last = 0;
  private delta = 0;
  private resize = true;
  readonly frames = new FrameBudget();
  private pacer = new FramePacer();
  readonly reduced = matchMedia('(prefers-reduced-motion: reduce)');
  constructor(parent: HTMLElement, canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
    this.software = softwareGL(context);
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    this.lite = this.software || (memory !== undefined && memory <= 4);
    const renderer = (this.renderer = new T.WebGLRenderer({ canvas, context, alpha: false }));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    // Keep the casts in the same pose as the visible characters and swaying plants.
    renderer.shadowMap.autoUpdate = true;
    canvas.className = 'three-view';
    canvas.setAttribute('aria-hidden', 'true');
    parent.append(canvas);
    document.documentElement.classList.add('in-3d');
    // Avoid flushing layout just to read the size after moving the HUD every frame.
    new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      this.resize = Math.round(width) !== this.width || Math.round(height) !== this.height;
      // The preserve stops drawing under a guide or pause panel. On rotation
      // give even a paused scene one frame at the new aspect ratio.
      if (this.resize && width && height && !document.hidden) this.render(0);
    }).observe(parent);
    canvas.addEventListener('webglcontextrestored', () => {
      this.pending = null;
      this.render(0);
    });
  }
  /** Temporarily use this canvas for a field task. Leave the preserve, camera
   * heading and resident meshes intact until the task returns its result. */
  focus(view: View): () => void {
    this.activity = view;
    let last = performance.now(), request = 0;
    const frame = (now: number) => {
      if (this.activity !== view) return;
      if (!document.hidden) this.render(Math.max(1, now - last));
      last = now;
      request = requestAnimationFrame(frame);
    };
    request = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(request);
      if (this.activity !== view) return;
      this.activity = undefined;
      this.release(view);
      this.render(0);
    };
  }
  private release(view: View) {
    view.destroy?.();
    view.scene.traverse(o => { if (o instanceof T.Light) o.dispose(); });
    disposeTree(view.scene);
  }
  display(view?: View) {
    if (this.activity) {
      this.release(this.activity);
      this.activity = undefined;
    }
    if (this.view) this.release(this.view);
    this.renderer.shadowMap.enabled = !this.lite || !!view?.cover;
    this.view = view;
    this.renderer.domElement.hidden = !view;
    this.elapsed = this.delta = 0;
    this.frames.reset();
    this.render(0);
  }
  render(ms: number, still = false) {
    if (!this.view || (ms && document.hidden)) return;
    if (this.intermediate && ms) {
      if (!still) this.delta += ms;
      return;
    }
    const active = this.activity ?? this.view;
    const { scene, camera, cover } = active;
    const r = this.renderer;
    const now = performance.now();
    const interval = now - this.last;
    const forced = !ms || this.resize;
    if (!forced) {
      if (still || (cover && (this.reduced.matches || (this.software && !this.cast?.active)))) return;
      this.delta += Math.min(ms, 100);
    }
    // The gently moving title can use half the refresh rate. Keep the
    // simulation and input independent of the presentation schedule.
    if (!this.pacer.due(now, cover && !this.cast?.active ? 30 : 60, forced)) return;
    const gl = r.getContext() as WebGL2RenderingContext;
    if (this.pending) {
      if (!forced && gl.clientWaitSync(this.pending, 0, 0) === gl.TIMEOUT_EXPIRED) return;
      gl.deleteSync(this.pending);
      this.pending = null;
    }
    if (forced) {
      this.width = r.domElement.parentElement!.clientWidth;
      this.height = r.domElement.parentElement!.clientHeight;
      if (!this.width || !this.height) return;
      this.resize = false;
    } else if (!cover) this.frames.sample(interval);

    const pixels = cover ? (this.software ? 1300000 : 2100000)
      : this.software ? 520000 : this.lite ? 1100000 : 2100000;
    // On a small software surface the cover is a still until tapped.
    // Give the fine outlines a few more samples within the same ceiling.
    const dpr = cover && this.software ? Math.max(window.devicePixelRatio, 1.5) : window.devicePixelRatio;
    const size = drawSize(this.width, this.height, dpr, pixels, cover || this.software ? 1 : this.frames.scale);
    if (size.width !== r.domElement.width || size.height !== r.domElement.height) {
      r.setSize(size.width, size.height, false);
    }
    this.last = now;
    if (!this.activity && ms) this.elapsed += Math.min(200, this.delta) * .001;
    this.delta = 0;
    active.draw(this.reduced.matches ? 0 : this.elapsed, this.width, this.height);
    r.render(scene, camera);
    if (this.software) this.pending = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  }
}

export let stage: Stage | undefined;
/** Decide once, before Phaser sizes its input surface or queues any illustrations. */
export function prepareStage(parent: HTMLElement) {
  if (new URLSearchParams(location.search).has('flat')) return;
  let canvas = document.createElement('canvas');
  const msaa = window.devicePixelRatio < 2;
  let gl = canvas.getContext('webgl2', { antialias: msaa, alpha: false });
  if (!gl) return;
  // Software multisampling is particularly costly. Request a single-sample
  // surface before allocating any scene resources and release the probe.
  if (msaa && softwareGL(gl) && gl.getContextAttributes()?.antialias) {
    const plain = document.createElement('canvas');
    const single = plain.getContext('webgl2', { antialias: false, alpha: false });
    if (single) {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas = plain;
      gl = single;
    }
  }
  stage = new Stage(parent, canvas, gl);
  canvas.hidden = true;
}
