import * as T from 'three';
import { cover, type CoverCast } from './cover';
import { disposeTree } from './shapes';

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
  private elapsed = 0;
  readonly reduced = matchMedia('(prefers-reduced-motion: reduce)');
  constructor(parent: HTMLElement, canvas: HTMLCanvasElement, context: WebGL2RenderingContext) {
    const info = context.getExtension('WEBGL_debug_renderer_info');
    this.software = !!info && /swiftshader|llvmpipe|software/i.test(context.getParameter(info.UNMASKED_RENDERER_WEBGL));
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    this.lite = this.software || (memory !== undefined && memory <= 4);
    const renderer = (this.renderer = new T.WebGLRenderer({ canvas, context, antialias: true, alpha: false }));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    // Keep the casts in the same pose as the visible characters and swaying plants.
    renderer.shadowMap.autoUpdate = true;
    canvas.className = 'three-view';
    canvas.setAttribute('aria-hidden', 'true');
    parent.append(canvas);
    document.documentElement.classList.add('in-3d');
    canvas.addEventListener('webglcontextrestored', () => this.render(0));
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
    this.elapsed = 0;
    this.render(0);
  }
  render(ms: number, still = false) {
    if (
      !this.view ||
      (!this.activity && (still || (this.view.cover && (this.reduced.matches || (this.software && !this.cast?.active)))) &&
        ms &&
        this.width === innerWidth &&
        this.height === innerHeight)
    )
      return;
    const active = this.activity ?? this.view;
    const { scene, camera } = active;
    const r = this.renderer;
    const w = r.domElement.parentElement!.clientWidth,
      h = r.domElement.parentElement!.clientHeight;
    if (!w || !h) return;
    const gl = r.getContext() as WebGL2RenderingContext;
    if (this.pending) {
      if (ms && gl.clientWaitSync(this.pending, 0, 0) === gl.TIMEOUT_EXPIRED) return;
      gl.deleteSync(this.pending);
      this.pending = null;
    }
    if (!ms || this.width !== w || this.height !== h) {
      this.width = w;
      this.height = h;
      const scale = Math.min(
        window.devicePixelRatio,
        2,
        Math.sqrt((this.view.cover || !this.lite ? 2100000 : this.software ? 520000 : 1000000) / (w * h)),
      );
      r.setSize(Math.round(w * scale), Math.round(h * scale), false);
    }
    if (!this.activity) this.elapsed += Math.min(ms, 100) * 0.001;
    active.draw(this.reduced.matches ? 0 : this.elapsed, w, h);
    r.render(scene, camera);
    if (this.software) this.pending = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  }
}

export let stage: Stage | undefined;
export function startCover(parent: HTMLElement) {
  if (new URLSearchParams(location.search).has('flat')) return;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!gl) return;
  stage = new Stage(parent, canvas, gl);
  stage.display(cover());
}
