import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { type Paint, paintMap, paintUV, sharedPaint } from './paint';

export type Point = [number, number, number];
export const tau = Math.PI * 2;
export const up = new T.Vector3(0, 1, 0);
export const V = (p: Point) => new T.Vector3(...p);
export const clamp = T.MathUtils.clamp;
export const polar = ([x, y, z]: Point, a: number, r: number, h = 0): Point => [
  x + Math.sin(a) * r,
  y + h,
  z + Math.cos(a) * r,
];
const unit: Point = [1, 1, 1];
const zero: Point = [0, 0, 0];
type UVs = [number, number, number, number, number, number];
const triangle: UVs = [0.5, 0, 0, 1, 1, 1];
const primitives = new Map<string, T.BufferGeometry>();
function primitive(key: string, make: () => T.BufferGeometry) {
  if (!primitives.has(key)) primitives.set(key, make());
  return primitives.get(key)!;
}

/** Combine colored parts into one indexed draw per independently moving piece. */
export class Shapes {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private silhouette: number[] = [];
  private fine: number[] = [];
  private indices = this.silhouette;

  /** Keep fine parts at the end of the same draw. Distant plants can omit
   * them while keeping the very same trunks, branches and leaf clusters. */
  detail(fine: boolean) {
    this.indices = fine ? this.fine : this.silhouette;
    return this;
  }
  /** Offsets into both index ranges before they are packed into one mesh. */
  mark() {
    return { coarse: this.silhouette.length, fine: this.fine.length };
  }

  private swatch: Paint = 'plain';
  private uvs?: number[];

  /** Select a swatch for the following parts. The material stays batched. */
  paint(swatch: Paint = 'plain') {
    this.swatch = swatch;
    if (!this.uvs && swatch !== 'plain') {
      this.uvs = [];
      for (let i = 0; i < this.positions.length; i += 3) paintUV(this.uvs, 'plain', 0.5, 0.5);
    }
    return this;
  }

  add(geometry: T.BufferGeometry, tint: number, at = zero, scale = unit, rotation: Point | T.Quaternion = zero, shade = 0) {
    const q = Array.isArray(rotation) ? new T.Quaternion().setFromEuler(new T.Euler(...rotation)) : rotation;
    const m = new T.Matrix4().compose(V(at), q, V(scale));
    const n = new T.Matrix3().getNormalMatrix(m);
    const { position, normal, color, uv } = geometry.attributes;
    const v = new T.Vector3(),
      c = new T.Color(tint);
    const offset = this.positions.length / 3;
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(m);
      this.positions.push(v.x, v.y, v.z);
      const light = shade ? 1 - shade * clamp(0.5 - (v.y - at[1]) / scale[1], 0, 1) : 1;
      this.colors.push(
        c.r * light * (color?.getX(i) ?? 1),
        c.g * light * (color?.getY(i) ?? 1),
        c.b * light * (color?.getZ(i) ?? 1),
      );
      v.fromBufferAttribute(normal, i).applyMatrix3(n).normalize();
      this.normals.push(v.x, v.y, v.z);
      if (this.uvs) paintUV(this.uvs, this.swatch, uv?.getX(i) ?? 0.5, uv?.getY(i) ?? 0.5);
    }
    const index = geometry.index;
    for (let i = 0; i < (index?.count ?? position.count); i++) this.indices.push(offset + (index?.getX(i) ?? i));
  }

  ball(c: number, at: Point, radii: Point, rotation: Point = zero, detail = 10, shade = 0.22) {
    const shape = primitive('b' + detail, () =>
      detail < 6
        ? new T.IcosahedronGeometry(1, detail <= 3 ? 0 : 1)
        : new T.SphereGeometry(1, detail, Math.max(5, Math.round(detail * 0.65))),
    );
    this.add(shape, c, at, radii, rotation, shade);
  }
  box(c: number, at: Point, size: Point, bevel = 0, rotation: Point = zero, segments = 2) {
    const geo = bevel
      ? primitive('r' + [...size, bevel, segments], () => new RoundedBoxGeometry(...size, segments, bevel))
      : primitive('box', () => new T.BoxGeometry());
    this.add(geo, c, at, bevel ? unit : size, rotation, 0.12);
  }
  rod(c: number, start: Point, end: Point, r: number, tip = r, sides = 8) {
    const delta = V(end).sub(V(start)),
      length = delta.length();
    if (length < 0.00001 || !r) return;
    const taper = Math.round((tip / r) * 100) / 100;
    const geo = primitive('c' + sides + '/' + taper, () => new T.CylinderGeometry(taper, 1, 1, sides));
    this.add(
      geo,
      c,
      V(start).lerp(V(end), 0.5).toArray(),
      [r, length, r],
      new T.Quaternion().setFromUnitVectors(up, delta.normalize()),
    );
  }
  ring(c: number, at: Point, radius: number, tube: number, rotation: Point = zero, arc = tau, segments = 28) {
    this.add(
      primitive('t' + [radius, tube, arc, segments], () => new T.TorusGeometry(radius, tube, 8, segments, arc)),
      c,
      at,
      unit,
      rotation,
    );
  }
  /** Flat folded leaves and ribbon surfaces with a lighter tip. */
  face(a: Point, b: Point, c: Point, tint: number, light: Point = unit, uv: UVs = triangle) {
    const i = this.positions.length / 3;
    const normal = V(b)
      .sub(V(a))
      .cross(V(c).sub(V(a)))
      .normalize();
    const color = new T.Color(tint);
    this.positions.push(...a, ...b, ...c);
    if (this.uvs) for (let k = 0; k < 6; k += 2) paintUV(this.uvs, this.swatch, uv[k], uv[k + 1]);
    for (const f of light) {
      this.normals.push(normal.x, normal.y, normal.z);
      this.colors.push(color.r * f, color.g * f, color.b * f);
    }
    this.indices.push(i, i + 1, i + 2);
  }
  geometry() {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    if (this.uvs) geo.setAttribute('uv', new T.Uint16BufferAttribute(this.uvs, 2, true));
    if (this.fine.length) geo.userData.silhouette = this.silhouette.length;
    geo.setIndex(this.fine.length ? this.silhouette.concat(this.fine) : this.silhouette);
    return geo;
  }
  mesh(shine = 0, cast = true) {
    const mat = new T.MeshPhongMaterial({
      map: this.uvs ? paintMap() : null,
      vertexColors: true,
      side: T.DoubleSide,
      shadowSide: T.DoubleSide,
      specular: new T.Color(shine, shine, shine),
      shininess: 36,
    });
    const mesh = new T.Mesh(this.geometry(), mat);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    return mesh;
  }
}

export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const root = new T.Group();
  root.position.set(x, y, z);
  parent.add(root);
  return root;
}

export function canvasMap(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d')!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

/** Feathered contact shade under wheels, feet and canopies, including in cloudy weather. */
export function shadeMap() {
  const map = canvasMap(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.38, '#ffffffaf');
    g.addColorStop(0.7, '#ffffff42');
    g.addColorStop(1, '#ffffff00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  // Keep the transparent rim clear even where a terrain triangle extends beyond the shade.
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  return map;
}
export function contact(parent: T.Object3D, map: T.Texture, w: number, d: number, opacity = 0.56, cols = 1, rows = 1) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, d, cols, rows),
    new T.MeshBasicMaterial({
      map,
      color: 0x503020,
      transparent: true,
      depthWrite: false,
      opacity,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.015;
  parent.add(mesh);
  return mesh;
}

export function disposeTree(root: T.Object3D) {
  const disposed = new Set<T.BufferGeometry | T.Material | T.Texture>();
  root.traverse((obj) => {
    if (!(obj instanceof T.Mesh || obj instanceof T.Points || obj instanceof T.Line || obj instanceof T.Sprite)) return;
    if (!(obj instanceof T.Sprite)) disposed.add(obj.geometry);
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of materials) {
      disposed.add(m);
      if (m.map && !sharedPaint(m.map)) disposed.add(m.map);
      if (m.aoMap) disposed.add(m.aoMap);
    }
  });
  disposed.forEach((r) => r.dispose());
}
