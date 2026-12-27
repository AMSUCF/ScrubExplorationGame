import * as T from 'three';
import { drawSize } from './pacing';
import { disposeTree, group } from './shapes';
import { pair } from './gesture';

/** The model turns relative to a straight-on orthographic camera. Tight bounds
 * after rotation keep both a coiled snake and a very tall stalk in the frame.
 * Recalculate only when the model or its orientation changes. */
export function specimenFrame(bounds: T.Box3, w: number, h: number) {
  const width = bounds.max.x - bounds.min.x;
  const height = bounds.max.y - bounds.min.y;
  const unit = Math.max(width / (.865 * w), height / (.832 * h), .00001);
  return { x: (bounds.min.x + bounds.max.x) * .5, y: (bounds.min.y + bounds.max.y) * .5, width, height, unit };
}

// One context for every specimen. A still model never needs an animation loop.
let renderer: T.WebGLRenderer | undefined;

export function specimenView(box: HTMLElement, yaw: number, pitch: number) {
  if (!renderer) {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
    if (!context) return;
    renderer = new T.WebGLRenderer({ canvas, context, alpha: true });
    canvas.setAttribute('role', 'img');
  }
  const r = renderer;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .01, 56);
  camera.position.z = 26;
  const pivot = group(scene);
  const sun = new T.DirectionalLight(0xffefd2, 2.12);
  const rim = new T.DirectionalLight(0xe3f9ff, 1.86);
  sun.position.set(-4, 7, 5);
  rim.position.set(3, 4, -5);
  scene.add(sun, rim, new T.HemisphereLight(0xfffcf3, 0xffd0ab, 1.68));
  const bounds = new T.Box3();
  const controls = box.closest<HTMLElement>('.instrument')!;
  const out = controls.querySelector<HTMLButtonElement>('[data-zoom="-1"]')!;
  const closer = controls.querySelector<HTMLButtonElement>('[data-zoom="1"]')!;
  const max = 3;
  let zoom = 1, panX = 0, panY = 0;
  let request = 0, dirty = true;
  const pointer = new Map<number, { x: number; y: number }>();
  const changes = new AbortController();
  const opts = { signal: changes.signal };
  box.append(r.domElement);

  function draw() {
    request = 0;
    if (!pivot.children.length) return;
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    const size = drawSize(w, h, Math.max(1.5, devicePixelRatio), 1500000, 1);
    if (r.domElement.width !== size.width || r.domElement.height !== size.height) {
      r.setSize(size.width, size.height, false);
    }
    if (dirty) {
      pivot.updateMatrixWorld();
      bounds.setFromObject(pivot, true);
      dirty = false;
    }
    const frame = specimenFrame(bounds, w, h);
    const unit = frame.unit / zoom;
    // At fit, keep a little room for a soft contact shade below the specimen.
    panX = T.MathUtils.clamp(panX, -.45 * (zoom - 1), .45 * (zoom - 1));
    panY = T.MathUtils.clamp(panY, -.45 * (zoom - 1), .45 * (zoom - 1));
    const x = frame.x - panX * w * unit;
    const y = frame.y + (panY - .018) * h * unit;
    camera.left = x - w * unit / 2;
    camera.right = x + w * unit / 2;
    camera.bottom = y - h * unit / 2;
    camera.top = y + h * unit / 2;
    camera.updateProjectionMatrix();
    box.style.setProperty('--ground', (48.2 + 100 * panY + 50 * frame.height / (h * unit)) + '%');
    box.style.setProperty('--center', (50 + panX * 100) + '%');
    box.style.setProperty('--shadow-width', Math.max(30, .82 * frame.width / unit) + 'px');
    r.render(scene, camera);
  }

  function schedule() { request ||= requestAnimationFrame(draw); }
  function turn(dx: number, dy: number) {
    pivot.rotation.y += dx;
    pivot.rotation.x = T.MathUtils.clamp(pivot.rotation.x + dy, -1.28, 1.42);
    dirty = true;
    schedule();
  }
  function magnify(value: number, cx = 0, cy = 0) {
    const next = T.MathUtils.clamp(value, 1, max);
    panX = cx - (cx - panX) * next / zoom;
    panY = cy - (cy - panY) * next / zoom;
    zoom = next;
    out.disabled = zoom === 1;
    closer.disabled = zoom === max;
    schedule();
  }
  function frame() {
    pivot.rotation.set(pitch, yaw, 0);
    dirty = true;
    panX = panY = 0;
    magnify(1);
  }
  controls.addEventListener('click', (e) => {
    const button = (e.target as Element).closest('button');
    if (!button) return;
    if (button.dataset.turn) turn(Number(button.dataset.turn) * Math.PI / 5, 0);
    if (button.dataset.zoom) magnify(zoom * Math.pow(1.42, Number(button.dataset.zoom)));
    if (button.hasAttribute('data-fit')) frame();
  }, opts);
  box.addEventListener('keydown', e => {
    switch (e.key) {
      case 'ArrowLeft': turn(-.32, 0); break;
      case 'ArrowRight': turn(.32, 0); break;
      case 'ArrowUp': turn(0, -.24); break;
      case 'ArrowDown': turn(0, .24); break;
      case '+': case '=': magnify(zoom * 1.22); break;
      case '-': magnify(zoom / 1.22); break;
      case '0': case 'Home': frame(); break;
      default: return;
    }
    e.preventDefault();
  }, opts);
  box.addEventListener('wheel', e => {
    e.preventDefault();
    const b = box.getBoundingClientRect();
    magnify(zoom * Math.exp(-e.deltaY * .002), (e.clientX - b.left) / b.width - .5, (e.clientY - b.top) / b.height - .5);
  }, { ...opts, passive: false });
  box.addEventListener('pointerdown', e => {
    if (e.button || pointer.size >= 2) return;
    box.setPointerCapture(e.pointerId);
    pointer.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }, opts);
  box.addEventListener('pointermove', e => {
    const prev = pointer.get(e.pointerId);
    if (!prev) return;
    const curr = { x: e.clientX, y: e.clientY };
    const dx = (curr.x - prev.x) / box.clientWidth, dy = (curr.y - prev.y) / box.clientHeight;
    if (pointer.size === 2) {
      const other = [...pointer.values()].find(p => p !== prev)!;
      const a = pair(prev, other), b = pair(curr, other);
      const rect = box.getBoundingClientRect();
      panX += (b.x - a.x) / rect.width;
      panY += (b.y - a.y) / rect.height;
      magnify(zoom * b.span / a.span, (b.x - rect.left) / rect.width - .5, (b.y - rect.top) / rect.height - .5);
    } else if (e.shiftKey) {
      panX += dx;
      panY += dy;
      schedule();
    } else turn(dx * 5.5, dy * 2.65);
    pointer.set(e.pointerId, curr);
  }, opts);
  for (const key of ['pointercancel', 'pointerup', 'lostpointercapture'] as const)
    box.addEventListener(key, e => pointer.delete(e.pointerId), opts);
  box.addEventListener('dblclick', frame, opts);
  r.domElement.addEventListener('webglcontextrestored', schedule, opts);
  const observer = new ResizeObserver(schedule);
  observer.observe(box);
  frame();
  return {
    set(model: T.Object3D, name: string) {
      disposeTree(pivot);
      pivot.clear();
      const center = new T.Box3().setFromObject(model.removeFromParent(), true).getCenter(new T.Vector3());
      model.position.sub(center);
      pivot.add(model);
      dirty = true;
      r.domElement.setAttribute('aria-label', name);
      schedule();
    },
    dispose() {
      changes.abort();
      observer.disconnect();
      cancelAnimationFrame(request);
      disposeTree(scene);
      r.renderLists.dispose();
      r.domElement.remove();
      // Retain the viewer context across specimens, but release the large
      // multisample buffer while the player is driving through the preserve.
      r.setSize(1, 1, false);
    },
  };
}
