import * as THREE from 'three';

/**
 * Small procedural-modelling kit used to build the runner.
 *
 * Everything here is plain math on arrays (no THREE objects) until `toGeometry`,
 * so shapes can be lofted, merged, transformed and shaded before they become meshes.
 * Colours are linear RGB triplets baked into vertex colours (cheap ambient occlusion
 * and skin / fabric variation without extra textures).
 */

export type Vec3 = [number, number, number];
export type RGB = [number, number, number];

export interface MeshData {
  position: number[];
  normal: number[];
  uv: number[];
  color: number[];
  /** 0..1 position along a strand; drives the hair bend deformer. */
  param: number[];
  index: number[];
}

export const newData = (): MeshData => ({ position: [], normal: [], uv: [], color: [], param: [], index: [] });

/* ------------------------------------------------------------------ math */

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Soft bump centred on `c` with half-width `w` (1 at the centre, ~0 outside). */
export const bump = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

/** 0xRRGGBB (sRGB) -> linear RGB, the space vertex colours are read in. */
export function hex(value: number): RGB {
  return [
    toLinear(((value >> 16) & 255) / 255),
    toLinear(((value >> 8) & 255) / 255),
    toLinear((value & 255) / 255)
  ];
}
export const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const tint = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

function catmull(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

function spline(values: number[], f: number) {
  const n = values.length;
  const i = Math.min(n - 2, Math.max(0, Math.floor(f)));
  return catmull(values[Math.max(0, i - 1)], values[i], values[i + 1], values[Math.min(n - 1, i + 2)], f - i);
}

/** Deterministic hash noise in [0,1). */
function hash(x: number, y: number, seed: number) {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Tileable value noise (period `p` cells), smooth interpolation. */
function tileNoise(x: number, y: number, p: number, seed: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const at = (ix: number, iy: number) => hash(((ix % p) + p) % p, ((iy % p) + p) % p, seed);
  return lerp(lerp(at(xi, yi), at(xi + 1, yi), sx), lerp(at(xi, yi + 1), at(xi + 1, yi + 1), sx), sy);
}

/* ------------------------------------------------------------ mesh data */

export function append(dst: MeshData, src: MeshData): MeshData {
  const base = dst.position.length / 3;
  for (const v of src.position) dst.position.push(v);
  for (const v of src.normal) dst.normal.push(v);
  for (const v of src.uv) dst.uv.push(v);
  for (const v of src.color) dst.color.push(v);
  for (const v of src.param) dst.param.push(v);
  for (const i of src.index) dst.index.push(i + base);
  return dst;
}

export interface Xf {
  scale?: Vec3 | number;
  /** Euler angles applied about world X, then Y, then Z. */
  rot?: Vec3;
  pos?: Vec3;
}

/** Transforms vertices (and normals) in place. */
export function xform(d: MeshData, t: Xf): MeshData {
  const s: Vec3 = typeof t.scale === 'number' ? [t.scale, t.scale, t.scale] : (t.scale ?? [1, 1, 1]);
  const [rx, ry, rz] = t.rot ?? [0, 0, 0];
  const [px, py, pz] = t.pos ?? [0, 0, 0];
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  const rotate = (x: number, y: number, z: number): Vec3 => {
    let y1 = y * cx - z * sx;
    let z1 = y * sx + z * cx;
    const x2 = x * cy + z1 * sy;
    const z2 = -x * sy + z1 * cy;
    const x3 = x2 * cz - y1 * sz;
    y1 = x2 * sz + y1 * cz;
    z1 = z2;
    return [x3, y1, z1];
  };
  for (let i = 0; i < d.position.length; i += 3) {
    const p = rotate(d.position[i] * s[0], d.position[i + 1] * s[1], d.position[i + 2] * s[2]);
    d.position[i] = p[0] + px;
    d.position[i + 1] = p[1] + py;
    d.position[i + 2] = p[2] + pz;
    const nx = d.normal[i] / s[0], ny = d.normal[i + 1] / s[1], nz = d.normal[i + 2] / s[2];
    const len = Math.hypot(nx, ny, nz) || 1;
    const n = rotate(nx / len, ny / len, nz / len);
    d.normal[i] = n[0];
    d.normal[i + 1] = n[1];
    d.normal[i + 2] = n[2];
  }
  return d;
}

export function toGeometry(d: MeshData): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(d.position), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(d.normal), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(d.uv), 2));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(d.color), 3));
  g.setIndex(d.index);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/**
 * Turns a rows x cols vertex grid (cols includes the duplicated seam column) into
 * indexed triangles with smooth normals. Winding is chosen automatically so faces
 * point away from the per-row centres.
 */
function finishGrid(
  position: number[],
  uv: number[],
  color: number[],
  param: number[],
  centers: Vec3[],
  rows: number,
  cols: number
): MeshData {
  const index: number[] = [];
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols;
      const e = c + 1;
      index.push(a, b, c, b, e, c);
    }
  }

  const faceNormal = (ia: number, ib: number, ic: number): Vec3 => {
    const ax = position[ia * 3], ay = position[ia * 3 + 1], az = position[ia * 3 + 2];
    const e1x = position[ib * 3] - ax, e1y = position[ib * 3 + 1] - ay, e1z = position[ib * 3 + 2] - az;
    const e2x = position[ic * 3] - ax, e2y = position[ic * 3 + 1] - ay, e2z = position[ic * 3 + 2] - az;
    return [e1y * e2z - e1z * e2y, e1z * e2x - e1x * e2z, e1x * e2y - e1y * e2x];
  };

  // Decide winding by checking whether faces look away from the ring centres.
  let outward = 0;
  for (let t = 0; t < index.length; t += 3) {
    const n = faceNormal(index[t], index[t + 1], index[t + 2]);
    const row = Math.floor(index[t] / cols);
    const c = centers[row];
    const vx = position[index[t] * 3] - c[0], vy = position[index[t] * 3 + 1] - c[1], vz = position[index[t] * 3 + 2] - c[2];
    outward += n[0] * vx + n[1] * vy + n[2] * vz;
  }
  if (outward < 0) {
    for (let t = 0; t < index.length; t += 3) {
      const tmp = index[t + 1];
      index[t + 1] = index[t + 2];
      index[t + 2] = tmp;
    }
  }

  const normal = new Array<number>(position.length).fill(0);
  for (let t = 0; t < index.length; t += 3) {
    const n = faceNormal(index[t], index[t + 1], index[t + 2]);
    for (let k = 0; k < 3; k++) {
      normal[index[t + k] * 3] += n[0];
      normal[index[t + k] * 3 + 1] += n[1];
      normal[index[t + k] * 3 + 2] += n[2];
    }
  }
  // Weld the seam so shading is continuous around the loop.
  for (let i = 0; i < rows; i++) {
    const first = i * cols * 3;
    const last = (i * cols + cols - 1) * 3;
    for (let k = 0; k < 3; k++) {
      const sum = normal[first + k] + normal[last + k];
      normal[first + k] = sum;
      normal[last + k] = sum;
    }
  }
  for (let i = 0; i < normal.length; i += 3) {
    const len = Math.hypot(normal[i], normal[i + 1], normal[i + 2]) || 1;
    normal[i] /= len;
    normal[i + 1] /= len;
    normal[i + 2] /= len;
  }
  return { position, normal, uv, color, param, index };
}

/* ------------------------------------------------------------------ loft */

export interface Section {
  /** Position along the loft axis. */
  a: number;
  /** Half width (x). */
  rx: number;
  /** Half depth: z for axis 'y', y for axis 'z'. */
  rz: number;
  cx?: number;
  cz?: number;
}

export interface LoftOptions {
  sections: Section[];
  axis?: 'y' | 'z';
  radial?: number;
  /** Rings generated between two control sections. */
  subdiv?: number;
  /** Rounded end cap length as a fraction of the end radius (0 = open end). */
  capStart?: number;
  capEnd?: number;
  /** Radius multiplier by angle (0 = +z / +y "front", PI/2 = +x) and axis position. */
  shape?: (theta: number, a: number) => number;
  color?: (theta: number, a: number) => RGB;
  /** Texture tiles per world unit. */
  tiling?: number;
  paramRange?: [number, number];
}

const CAP_STEPS = 5;

export function loft(opts: LoftOptions): MeshData {
  const { sections, axis = 'y', radial = 20, subdiv = 4, capStart = 0, capEnd = 0, tiling = 6 } = opts;
  const channel = (key: 'rx' | 'rz' | 'cx' | 'cz') => sections.map((s) => s[key] ?? 0);
  const rxs = channel('rx'), rzs = channel('rz'), cxs = channel('cx'), czs = channel('cz');

  interface Ring { a: number; rx: number; rz: number; cx: number; cz: number }
  const rings: Ring[] = [];
  for (let g = 0; g < sections.length - 1; g++) {
    for (let k = 0; k < subdiv; k++) {
      const f = g + k / subdiv;
      rings.push({
        a: lerp(sections[g].a, sections[g + 1].a, k / subdiv),
        rx: Math.max(0.0006, spline(rxs, f)),
        rz: Math.max(0.0006, spline(rzs, f)),
        cx: spline(cxs, f),
        cz: spline(czs, f)
      });
    }
  }
  const lastIdx = sections.length - 1;
  rings.push({ a: sections[lastIdx].a, rx: rxs[lastIdx], rz: rzs[lastIdx], cx: cxs[lastIdx], cz: czs[lastIdx] });

  const makeCap = (ring: Ring, neighbour: Ring, length: number): Ring[] => {
    const dir = Math.sign(ring.a - neighbour.a) || 1;
    const len = length * (ring.rx + ring.rz) * 0.5;
    const out: Ring[] = [];
    for (let k = 1; k <= CAP_STEPS; k++) {
      const phi = (k / CAP_STEPS) * Math.PI * 0.5;
      out.push({
        a: ring.a + dir * len * Math.sin(phi),
        rx: Math.max(0.0006, ring.rx * Math.cos(phi)),
        rz: Math.max(0.0006, ring.rz * Math.cos(phi)),
        cx: ring.cx,
        cz: ring.cz
      });
    }
    return out;
  };
  const startCap = capStart > 0 ? makeCap(rings[0], rings[1], capStart).reverse() : [];
  const endCap = capEnd > 0 ? makeCap(rings[rings.length - 1], rings[rings.length - 2], capEnd) : [];
  const all = [...startCap, ...rings, ...endCap];

  const rows = all.length;
  const cols = radial + 1;
  const position: number[] = [];
  const uv: number[] = [];
  const color: number[] = [];
  const param: number[] = [];
  const centers: Vec3[] = [];

  const meanR = all.reduce((acc, r) => acc + (r.rx + r.rz) * 0.5, 0) / rows;
  const uTiles = Math.max(1, Math.round(2 * Math.PI * meanR * tiling));
  const [p0, p1] = opts.paramRange ?? [0, 1];
  const a0 = all[0].a;

  for (let i = 0; i < rows; i++) {
    const ring = all[i];
    centers.push(axis === 'y' ? [ring.cx, ring.a, ring.cz] : [ring.cx, ring.cz, ring.a]);
    for (let j = 0; j < cols; j++) {
      const theta = (j / radial) * Math.PI * 2;
      const m = opts.shape ? opts.shape(theta, ring.a) : 1;
      const u = ring.rx * Math.sin(theta) * m + ring.cx;
      const v = ring.rz * Math.cos(theta) * m + ring.cz;
      if (axis === 'y') position.push(u, ring.a, v);
      else position.push(u, v, ring.a);
      uv.push((j / radial) * uTiles, (ring.a - a0) * tiling);
      const c = opts.color ? opts.color(theta, ring.a) : ([1, 1, 1] as RGB);
      color.push(c[0], c[1], c[2]);
      param.push(lerp(p0, p1, i / (rows - 1)));
    }
  }
  return finishGrid(position, uv, color, param, centers, rows, cols);
}

/** Ellipsoid built on the loft pipeline (shares normals / vertex colour handling). */
export function ellipsoid(
  rx: number,
  ry: number,
  rz: number,
  opts: { radial?: number; rings?: number; color?: (theta: number, y: number) => RGB; shape?: (theta: number, y: number) => number } = {}
): MeshData {
  const n = opts.rings ?? 10;
  const sections: Section[] = [];
  for (let k = 0; k <= n; k++) {
    const phi = Math.PI * (k / n);
    sections.push({ a: -ry * Math.cos(phi), rx: Math.max(0.0006, rx * Math.sin(phi)), rz: Math.max(0.0006, rz * Math.sin(phi)) });
  }
  return loft({ sections, subdiv: 1, radial: opts.radial ?? 16, color: opts.color, shape: opts.shape, tiling: 4 });
}

/* ----------------------------------------------------------------- sweep */

export interface SweepOptions {
  path: Vec3[];
  /** Half width across the ribbon at t in 0..1. */
  width: (t: number) => number;
  /** Half thickness at t in 0..1. */
  thick: (t: number) => number;
  /** Direction the thin side faces (e.g. outward from the body). */
  hint: Vec3 | ((t: number, p: Vec3) => Vec3);
  radial?: number;
  samples?: number;
  color?: (t: number, theta: number) => RGB;
  /** Wave the width with this phase to break up identical locks. */
  tiling?: number;
  paramRange?: [number, number];
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Catmull-Rom resample of a 3D polyline. */
export function resamplePath(path: Vec3[], samples: number): Vec3[] {
  const xs = path.map((p) => p[0]);
  const ys = path.map((p) => p[1]);
  const zs = path.map((p) => p[2]);
  const out: Vec3[] = [];
  for (let i = 0; i < samples; i++) {
    const f = (i / (samples - 1)) * (path.length - 1);
    out.push([spline(xs, f), spline(ys, f), spline(zs, f)]);
  }
  return out;
}

export function sweep(opts: SweepOptions): MeshData {
  const radial = opts.radial ?? 8;
  const samples = opts.samples ?? Math.max(8, opts.path.length * 4);
  const pts = resamplePath(opts.path, samples);
  const cols = radial + 1;
  const position: number[] = [];
  const uv: number[] = [];
  const color: number[] = [];
  const param: number[] = [];
  const centers: Vec3[] = [];
  const tiling = opts.tiling ?? 1;
  const [p0, p1] = opts.paramRange ?? [0, 1];

  let travelled = 0;
  for (let i = 0; i < pts.length; i++) {
    const t = i / (pts.length - 1);
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const tangent = norm(sub(next, prev));
    if (i > 0) travelled += Math.hypot(...sub(pts[i], pts[i - 1]));
    const hintRaw = typeof opts.hint === 'function' ? opts.hint(t, pts[i]) : opts.hint;
    let n = norm(hintRaw);
    const along = dot(n, tangent);
    n = norm([n[0] - tangent[0] * along, n[1] - tangent[1] * along, n[2] - tangent[2] * along]);
    const side = norm(cross(tangent, n));
    const w = Math.max(0.0005, opts.width(t));
    const h = Math.max(0.0005, opts.thick(t));
    centers.push(pts[i]);
    for (let j = 0; j < cols; j++) {
      const theta = (j / radial) * Math.PI * 2;
      const s = Math.sin(theta) * w;
      const c = Math.cos(theta) * h;
      position.push(
        pts[i][0] + side[0] * s + n[0] * c,
        pts[i][1] + side[1] * s + n[1] * c,
        pts[i][2] + side[2] * s + n[2] * c
      );
      uv.push((j / radial) * Math.max(1, Math.round(w * 40)) * tiling, travelled * 6 * tiling);
      const col = opts.color ? opts.color(t, theta) : ([1, 1, 1] as RGB);
      color.push(col[0], col[1], col[2]);
      param.push(lerp(p0, p1, t));
    }
  }
  return finishGrid(position, uv, color, param, centers, pts.length, cols);
}

/* -------------------------------------------------------------- textures */

export type TextureKind = 'skin' | 'knit' | 'hair' | 'rubber' | 'mesh';

/**
 * Tileable greyscale detail textures, painted once at start-up. They are used as
 * bump maps so the surfaces catch light like skin / fabric / hair instead of plastic.
 */
export function makeDetailTexture(kind: TextureKind, size = 128): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const image = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const fx = x / size;
        const fy = y / size;
        let v = 0.5;
        if (kind === 'skin') {
          v = 0.5 + (tileNoise(fx * 48, fy * 48, 48, 3) - 0.5) * 0.55 + (tileNoise(fx * 12, fy * 12, 12, 5) - 0.5) * 0.35;
        } else if (kind === 'knit') {
          const row = Math.floor(fy * 32);
          const sx = fx * 32 + (row % 2) * 0.5;
          const cell = Math.abs(((sx % 1) + 1) % 1 - 0.5) * 2;
          const rib = Math.sin(fy * 32 * Math.PI * 2);
          v = 0.5 + (0.5 - cell) * 0.55 + rib * 0.18 + (tileNoise(fx * 64, fy * 64, 64, 9) - 0.5) * 0.12;
        } else if (kind === 'mesh') {
          const a = Math.sin((fx + fy) * 24 * Math.PI * 2);
          const b = Math.sin((fx - fy) * 24 * Math.PI * 2);
          v = 0.5 + a * b * 0.3 + (tileNoise(fx * 64, fy * 64, 64, 4) - 0.5) * 0.1;
        } else if (kind === 'hair') {
          const streak = tileNoise(fx * 64, fy * 3, 64, 7);
          const fine = tileNoise(fx * 128, fy * 6, 128, 8);
          v = 0.5 + (streak - 0.5) * 0.9 + (fine - 0.5) * 0.35;
        } else {
          v = 0.5 + (tileNoise(fx * 64, fy * 64, 64, 12) - 0.5) * 0.7;
        }
        const g = Math.round(clamp(v, 0, 1) * 255);
        const k = (y * size + x) * 4;
        image.data[k] = g;
        image.data[k + 1] = g;
        image.data[k + 2] = g;
        image.data[k + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  }
  const texture = new THREE.Texture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
