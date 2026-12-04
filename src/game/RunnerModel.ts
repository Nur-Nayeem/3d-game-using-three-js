import * as THREE from 'three';
import {
  append, bump, clamp, ellipsoid, hex, lerp, loft, makeDetailTexture, mix, newData, smoothstep, sweep, tint, toGeometry, xform
} from './humanKit';
import type { MeshData, RGB, Section, Vec3 } from './humanKit';

/**
 * Procedural, realistically proportioned runner (~7 heads tall) with sculpted
 * torso / limbs, clothing that sits on top of the body, shaped shoes, a detailed
 * hand and face, and hair that is deformed every frame. Authored facing +Z.
 */

export interface LegRig { hip: THREE.Group; knee: THREE.Group; ankle: THREE.Group }
export interface ArmRig { shoulder: THREE.Group; elbow: THREE.Group }

export interface HairRig {
  mesh: THREE.Mesh;
  /** Bends the ponytail about its tie; pitch > 0 streams it backwards. */
  bend(pitch: number, roll: number): void;
}

export interface RunnerRig {
  root: THREE.Group;
  hips: THREE.Group;
  chest: THREE.Group;
  head: THREE.Group;
  legs: [LegRig, LegRig];
  arms: [ArmRig, ArmRig];
  hair: HairRig;
}

const HIP_Y = 1.13;
const WAIST_Y = 1.34;
const SHOULDER_Y = 1.78;
const HEAD_Y = 2.15;
const SHOULDER_X = 0.27;
const HIP_X = 0.105;
const THIGH = 0.5;
const SHIN = 0.5;
const UPPER_ARM = 0.34;

/* ---------------------------------------------------------------- torso */

// a, half width, half depth, centre z
const TORSO: [number, number, number, number][] = [
  [1.0, 0.17, 0.11, -0.005],
  [1.1, 0.21, 0.14, -0.01],
  [1.2, 0.21, 0.14, -0.01],
  [1.34, 0.165, 0.108, 0],
  [1.5, 0.185, 0.12, 0],
  [1.62, 0.205, 0.13, 0.01],
  [1.72, 0.225, 0.125, 0.005],
  [1.8, 0.235, 0.1, 0],
  [1.84, 0.17, 0.08, 0],
  [1.87, 0.1, 0.065, 0],
  [1.92, 0.064, 0.06, 0.005],
  [2.02, 0.06, 0.058, 0.012]
];

function torsoAt(a: number): [number, number, number] {
  const last = TORSO.length - 1;
  if (a <= TORSO[0][0]) return [TORSO[0][1], TORSO[0][2], TORSO[0][3]];
  if (a >= TORSO[last][0]) return [TORSO[last][1], TORSO[last][2], TORSO[last][3]];
  for (let i = 0; i < last; i++) {
    const [a0, x0, z0, c0] = TORSO[i];
    const [a1, x1, z1, c1] = TORSO[i + 1];
    if (a >= a0 && a <= a1) {
      const t = (a - a0) / (a1 - a0);
      return [lerp(x0, x1, t), lerp(z0, z1, t), lerp(c0, c1, t)];
    }
  }
  return [0.1, 0.1, 0];
}

const TWO_PI = Math.PI * 2;

/** Pecs, shoulder blades and glutes. theta 0 = front, PI = back. */
function torsoShape(theta: number, a: number): number {
  const front = bump(theta, 0.62, 0.34) + bump(theta, TWO_PI - 0.62, 0.34);
  const back = bump(theta, Math.PI - 0.5, 0.3) + bump(theta, Math.PI + 0.5, 0.3);
  const pecs = bump(a, 1.64, 0.06) * front * 0.05;
  const blades = bump(a, 1.68, 0.08) * back * 0.05;
  const spine = bump(a, 1.58, 0.16) * bump(theta, Math.PI, 0.16) * -0.03;
  const glutes = bump(a, 1.1, 0.07) * back * 0.085;
  const waist = bump(a, 1.36, 0.05) * -0.02;
  return 1 + pecs + blades + spine + glutes + waist;
}

function torsoSections(from: number, to: number, step: number, offset: (a: number) => number): Section[] {
  const out: Section[] = [];
  const n = Math.max(1, Math.round(Math.abs(to - from) / step));
  for (let i = 0; i <= n; i++) {
    const a = lerp(from, to, i / n);
    const [rx, rz, cz] = torsoAt(a);
    const o = offset(a);
    out.push({ a, rx: rx + o, rz: rz + o, cz });
  }
  return out;
}

function torsoPoint(a: number, theta: number, offset: number): Vec3 {
  const [rx, rz, cz] = torsoAt(a);
  const m = torsoShape(theta, a);
  return [(rx + offset) * Math.sin(theta) * m, a, (rz + offset) * Math.cos(theta) * m + cz];
}

/* -------------------------------------------------------------- helpers */

const SKIN = hex(0xe3a67f);
const SKIN_WARM = hex(0xcc8362);
const TOP = hex(0x1f2b5e); // navy sports bra
const TOP_LIGHT = hex(0xff5d6c); // coral piping
const PANTS = hex(0x222f66); // navy running shorts
const SHOE_NAVY = hex(0x2c3b82);
const SHOE_TEAL = hex(0x2fbfae);
const SHOE_PINK = hex(0xff6f96);
const SHOE_WHITE = hex(0xf4f2ee);
const HAIR = hex(0x4a2a1f);
const HAIR_LIGHT = hex(0x7d4b30);
const TRIM = hex(0xff5d6c);

function hash1(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

class Bucket {
  private readonly group: THREE.Group;
  private readonly pivot: Vec3;
  private readonly parts = new Map<THREE.Material, MeshData>();

  constructor(group: THREE.Group, pivot: Vec3) {
    this.group = group;
    this.pivot = pivot;
  }

  add(material: THREE.Material, data: MeshData) {
    const target = this.parts.get(material) ?? newData();
    this.parts.set(material, append(target, data));
  }

  flush() {
    for (const [material, data] of this.parts) {
      xform(data, { pos: [-this.pivot[0], -this.pivot[1], -this.pivot[2]] });
      const mesh = new THREE.Mesh(toGeometry(data), material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
    this.parts.clear();
  }
}

/** Ring of triangles -> removes faces for which `drop` is true. */
function cropFaces(data: MeshData, drop: (x: number, y: number, z: number) => boolean): MeshData {
  const kept: number[] = [];
  for (let t = 0; t < data.index.length; t += 3) {
    let x = 0, y = 0, z = 0;
    for (let k = 0; k < 3; k++) {
      const i = data.index[t + k] * 3;
      x += data.position[i] / 3;
      y += data.position[i + 1] / 3;
      z += data.position[i + 2] / 3;
    }
    if (!drop(x, y, z)) kept.push(data.index[t], data.index[t + 1], data.index[t + 2]);
  }
  data.index = kept;
  return data;
}

/* ------------------------------------------------------------ materials */

function makeMaterials() {
  const skinBump = makeDetailTexture('skin');
  const knit = makeDetailTexture('knit');
  const mesh = makeDetailTexture('mesh');
  const hairTex = makeDetailTexture('hair');
  const rubber = makeDetailTexture('rubber');
  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, ...p });
  return {
    skin: std({ roughness: 0.6, bumpMap: skinBump, bumpScale: 0.35, emissive: 0x3a1208, emissiveIntensity: 0.28 }),
    top: std({ roughness: 0.82, bumpMap: mesh, bumpScale: 0.5 }),
    pants: std({ roughness: 0.88, bumpMap: knit, bumpScale: 0.55 }),
    shoe: std({ roughness: 0.62, bumpMap: knit, bumpScale: 0.25 }),
    sole: std({ roughness: 0.92, bumpMap: rubber, bumpScale: 0.4 }),
    hair: std({ roughness: 0.4, bumpMap: hairTex, bumpScale: 0.6, emissive: 0x1d0b05, emissiveIntensity: 0.35 }),
    trim: std({ roughness: 0.7, bumpMap: knit, bumpScale: 0.3 }),
    eye: std({ roughness: 0.18 }),
    lips: std({ roughness: 0.45 })
  };
}

/* ----------------------------------------------------------------- build */

export function buildRunner(): RunnerRig {
  const m = makeMaterials();
  const root = new THREE.Group();
  const hips = new THREE.Group();
  const chest = new THREE.Group();
  const head = new THREE.Group();
  hips.position.set(0, HIP_Y, 0);
  chest.position.set(0, WAIST_Y, 0);
  head.position.set(0, HEAD_Y - WAIST_Y, 0);
  head.scale.setScalar(1.08);
  chest.add(head);
  root.add(hips, chest);

  const chestParts = new Bucket(chest, [0, WAIST_Y, 0]);
  const hipParts = new Bucket(hips, [0, HIP_Y, 0]);
  const headParts = new Bucket(head, [0, HEAD_Y, 0]);

  /* ---- skin torso + neck (visible shoulders, upper back, neck) */
  chestParts.add(m.skin, loft({
    sections: torsoSections(1.28, 2.0, 0.06, () => 0),
    radial: 28,
    subdiv: 2,
    shape: torsoShape,
    tiling: 5,
    color: (_theta, a) => {
      const shade = 0.82 + 0.18 * smoothstep(1.3, 1.8, a);
      return tint(mix(SKIN, SKIN_WARM, 0.25 * bump(a, 1.9, 0.1)), shade);
    }
  }));

  /* ---- sports bra (navy, coral piping, racerback straps) */
  chestParts.add(m.top, loft({
    sections: torsoSections(1.5, 1.72, 0.04, () => 0.012),
    radial: 32,
    subdiv: 2,
    shape: torsoShape,
    tiling: 9,
    color: (theta, a) => {
      const c: RGB = a < 1.53 || a > 1.695 ? mix(TOP, TOP_LIGHT, 0.95) : TOP;
      return tint(c, 0.82 + 0.18 * (1 - Math.abs(Math.sin(theta)) * 0.5));
    }
  }));
  for (const sign of [-1, 1]) {
    const path: Vec3[] = [];
    const rise = 1.855;
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      path.push(torsoPoint(lerp(1.7, rise, t), lerp(0.55, Math.PI / 2, t), 0.012));
    }
    for (let k = 1; k <= 4; k++) {
      const t = k / 4;
      path.push(torsoPoint(lerp(rise, 1.7, t), lerp(Math.PI / 2, Math.PI - 0.5, t), 0.012));
    }
    for (const p of path) p[0] *= sign;
    chestParts.add(m.top, sweep({
      path,
      width: () => 0.03,
      thick: () => 0.007,
      hint: (_t, p) => [p[0], p[1] - 1.55, p[2]],
      radial: 8,
      color: (_t, theta) => (Math.abs(Math.sin(theta)) > 0.88 ? TOP_LIGHT : TOP)
    }));
  }

  /* ---- head + face */
  const skullSections: Section[] = [
    { a: 0.15, rx: 0.085, rz: 0.095, cz: -0.01 },
    { a: 0.1, rx: 0.116, rz: 0.128, cz: -0.015 },
    { a: 0.04, rx: 0.132, rz: 0.148, cz: -0.012 },
    { a: -0.02, rx: 0.131, rz: 0.146, cz: -0.006 },
    { a: -0.08, rx: 0.115, rz: 0.128, cz: 0.01 },
    { a: -0.13, rx: 0.085, rz: 0.098, cz: 0.03 },
    { a: -0.165, rx: 0.048, rz: 0.062, cz: 0.052 }
  ];
  const faceShade = (theta: number, a: number): RGB => {
    const cheeks = (bump(theta, 0.75, 0.3) + bump(theta, TWO_PI - 0.75, 0.3)) * bump(a, -0.06, 0.05);
    return tint(mix(SKIN, SKIN_WARM, clamp(cheeks * 0.55, 0, 1)), 0.95);
  };
  headParts.add(m.skin, xform(loft({
    sections: skullSections,
    radial: 28,
    subdiv: 3,
    capStart: 0.9,
    capEnd: 0.7,
    shape: (theta, a) => {
      const brow = bump(a, 0.065, 0.025) * (bump(theta, 0, 0.45)) * 0.03;
      const cheek = bump(a, -0.07, 0.05) * (bump(theta, 0.8, 0.35) + bump(theta, TWO_PI - 0.8, 0.35)) * 0.035;
      return 1 + brow + cheek;
    },
    color: faceShade,
    tiling: 5
  }), { pos: [0, HEAD_Y, 0] }));

  for (const sign of [-1, 1]) {
    headParts.add(m.eye, xform(ellipsoid(0.021, 0.014, 0.013, { radial: 12, rings: 7, color: () => hex(0xf1ece6) }), { pos: [sign * 0.05, HEAD_Y + 0.025, 0.128] }));
    headParts.add(m.eye, xform(ellipsoid(0.0105, 0.0105, 0.006, { radial: 10, rings: 6, color: () => hex(0x2c1a12) }), { pos: [sign * 0.05, HEAD_Y + 0.025, 0.1405] }));
    headParts.add(m.skin, xform(ellipsoid(0.012, 0.031, 0.022, { radial: 10, rings: 7, color: () => SKIN_WARM }), { pos: [sign * 0.134, HEAD_Y - 0.01, -0.005], rot: [0, 0, sign * 0.12] }));
    headParts.add(m.hair, sweep({
      path: [[sign * 0.02, HEAD_Y + 0.062, 0.14], [sign * 0.05, HEAD_Y + 0.07, 0.137], [sign * 0.082, HEAD_Y + 0.056, 0.123]],
      width: (t) => 0.014 * (1 - t * 0.4),
      thick: () => 0.005,
      hint: [0, 0.3, 1],
      radial: 6,
      color: () => tint(HAIR, 0.8)
    }));
  }
  headParts.add(m.skin, xform(ellipsoid(0.017, 0.03, 0.026, { radial: 12, rings: 8, color: () => SKIN }), { pos: [0, HEAD_Y - 0.03, 0.148], rot: [-0.25, 0, 0] }));
  headParts.add(m.lips, xform(ellipsoid(0.03, 0.007, 0.01, { radial: 12, rings: 6, color: () => hex(0xb25a50) }), { pos: [0, HEAD_Y - 0.087, 0.131] }));
  headParts.add(m.lips, xform(ellipsoid(0.026, 0.0065, 0.009, { radial: 12, rings: 6, color: () => hex(0xa44a44) }), { pos: [0, HEAD_Y - 0.1, 0.13] }));

  /* ---- hair: scalp cap + ponytail locks (one mesh so it can be bent) */
  const hairData = newData();
  const cap = loft({
    sections: skullSections.filter((s) => s.a >= -0.115).map((s) => ({ ...s, rx: s.rx + 0.014, rz: s.rz + 0.014 })),
    radial: 32,
    subdiv: 3,
    capStart: 0.9,
    paramRange: [0, 0],
    tiling: 5,
    color: (theta, a) => tint(mix(HAIR, HAIR_LIGHT, 0.25 * smoothstep(0.0, 0.17, a) * (0.5 + 0.5 * Math.cos(theta * 2))), 0.85 + 0.2 * smoothstep(-0.05, 0.15, a))
  });
  xform(cap, { pos: [0, HEAD_Y, 0] });
  cropFaces(cap, (_x, y, z) => (z > 0.045 && y < HEAD_Y + 0.085) || (y < HEAD_Y - 0.03 && z > -0.075));
  append(hairData, cap);

  const tie: Vec3 = [0, HEAD_Y + 0.105, -0.135];
  const LOCKS = 30;
  for (let i = 0; i < LOCKS; i++) {
    const phi = (i / LOCKS) * TWO_PI + hash1(i) * 0.4;
    const ring = 0.5 + 0.5 * hash1(i + 20);
    const length = 0.3 + 0.2 * hash1(i + 40) + 0.03 * Math.cos(phi);
    const ox = Math.cos(phi) * 0.05 * (0.6 + ring * 0.6);
    const oz = Math.sin(phi) * 0.034 * (0.6 + ring * 0.6);
    const wave = 4 + hash1(i + 60) * 3;
    const waveAmp = 0.012 + 0.02 * hash1(i + 80);
    const lockTone = 0.82 + 0.3 * hash1(i + 100);
    const path: Vec3[] = [];
    for (let k = 0; k <= 5; k++) {
      const t = k / 5;
      path.push([
        tie[0] + ox * (1 + 1.5 * Math.sin(t * Math.PI * 0.5) - 0.3 * t) + Math.sin(t * wave + i) * waveAmp * t,
        tie[1] - 0.02 - length * Math.pow(t, 0.92),
        tie[2] + oz * (1 + 0.5 * t) - 0.05 * Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.5) - 0.03 * t
      ]);
    }
    const w0 = 0.03 + 0.012 * hash1(i + 120);
    append(hairData, sweep({
      path,
      samples: 28,
      width: (t) => w0 * (1 - 0.55 * t) * Math.sqrt(Math.max(0.02, 1 - Math.pow(t, 8))),
      thick: (t) => w0 * 0.8 * (1 - 0.4 * t) * Math.sqrt(Math.max(0.02, 1 - Math.pow(t, 8))),
      hint: [0, 0, 1],
      radial: 8,
      color: (t) => tint(mix(HAIR, HAIR_LIGHT, smoothstep(0.1, 1, t) * 0.7), lockTone * (0.7 + 0.4 * smoothstep(0, 0.35, t))),
      tiling: 1
    }));
  }
  // Hair tie
  const tieRing: Vec3[] = [];
  for (let k = 0; k <= 12; k++) {
    const ang = (k / 12) * TWO_PI;
    tieRing.push([tie[0] + Math.cos(ang) * 0.052, tie[1] - 0.045, tie[2] + Math.sin(ang) * 0.042 - 0.035]);
  }
  const tieData = sweep({
    path: tieRing,
    width: () => 0.016,
    thick: () => 0.016,
    hint: (_t, p) => [p[0] - tie[0], 0, p[2] - tie[2] + 0.035],
    radial: 8,
    color: () => TRIM
  });
  headParts.add(m.trim, tieData);

  headParts.flush();

  const hairBase = new Float32Array(hairData.position);
  const hairNormalBase = new Float32Array(hairData.normal);
  const hairParam = new Float32Array(hairData.param);
  xform(hairData, { pos: [0, -HEAD_Y, 0] });
  const hairGeo = toGeometry(hairData);
  const hairMesh = new THREE.Mesh(hairGeo, m.hair);
  hairMesh.castShadow = true;
  hairMesh.receiveShadow = true;
  hairMesh.frustumCulled = false;
  head.add(hairMesh);

  const pivot: Vec3 = [tie[0], tie[1] - HEAD_Y, tie[2]];
  const hairPos = hairGeo.getAttribute('position') as THREE.BufferAttribute;
  const hairNor = hairGeo.getAttribute('normal') as THREE.BufferAttribute;
  // rest positions in head space
  for (let i = 0; i < hairBase.length; i += 3) hairBase[i + 1] -= HEAD_Y;
  const hair: HairRig = {
    mesh: hairMesh,
    bend(pitch: number, roll: number) {
      const posArr = hairPos.array as Float32Array;
      const norArr = hairNor.array as Float32Array;
      for (let v = 0; v < hairParam.length; v++) {
        const i = v * 3;
        const s = hairParam[v];
        if (s <= 0) {
          posArr[i] = hairBase[i];
          posArr[i + 1] = hairBase[i + 1];
          posArr[i + 2] = hairBase[i + 2];
          norArr[i] = hairNormalBase[i];
          norArr[i + 1] = hairNormalBase[i + 1];
          norArr[i + 2] = hairNormalBase[i + 2];
          continue;
        }
        const k = Math.pow(s, 1.25);
        const ax = pitch * k;
        const az = roll * k;
        const cx = Math.cos(ax), sx = Math.sin(ax), cz = Math.cos(az), sz = Math.sin(az);
        const rot = (x: number, y: number, z: number, out: Float32Array) => {
          const y1 = y * cx - z * sx;
          const z1 = y * sx + z * cx;
          out[i] = x * cz - y1 * sz;
          out[i + 1] = x * sz + y1 * cz;
          out[i + 2] = z1;
        };
        rot(hairBase[i] - pivot[0], hairBase[i + 1] - pivot[1], hairBase[i + 2] - pivot[2], posArr);
        posArr[i] += pivot[0];
        posArr[i + 1] += pivot[1];
        posArr[i + 2] += pivot[2];
        rot(hairNormalBase[i], hairNormalBase[i + 1], hairNormalBase[i + 2], norArr);
      }
      hairPos.needsUpdate = true;
      hairNor.needsUpdate = true;
    }
  };
  hair.bend(0, 0);

  /* ---- pelvis (pants) with glutes + waistband */
  hipParts.add(m.pants, loft({
    sections: [
      { a: 1.36, rx: 0.172, rz: 0.118, cz: 0 },
      { a: 1.28, rx: 0.2, rz: 0.134, cz: -0.004 },
      { a: 1.18, rx: 0.222, rz: 0.15, cz: -0.012 },
      { a: 1.08, rx: 0.224, rz: 0.154, cz: -0.016 },
      { a: 0.99, rx: 0.19, rz: 0.13, cz: -0.012 }
    ],
    radial: 32,
    subdiv: 3,
    capEnd: 0.45,
    shape: (theta, a) => {
      const back = bump(theta, Math.PI - 0.5, 0.32) + bump(theta, Math.PI + 0.5, 0.32);
      return 1 + bump(a, 1.08, 0.08) * back * 0.07 + 0.01 * Math.sin(theta * 6 + a * 30) * bump(a, 1.04, 0.1);
    },
    tiling: 8,
    color: (theta, a) => {
      const stripe = bump(Math.abs(Math.sin(theta)), 1, 0.07) * smoothstep(1.35, 1.2, a);
      return tint(mix(PANTS, TOP_LIGHT, stripe * 0.9), 0.85 + 0.15 * smoothstep(0.95, 1.2, a));
    }
  }));
  hipParts.add(m.trim, loft({
    sections: [
      { a: 1.385, rx: 0.176, rz: 0.122, cz: 0 },
      { a: 1.31, rx: 0.196, rz: 0.133, cz: 0 }
    ],
    radial: 32,
    subdiv: 1,
    tiling: 12,
    color: () => tint(PANTS, 1.2)
  }));

  /* ---- legs: bare, toned; shorts + sneakers */
  const legs: LegRig[] = [];
  const legSkin = (_theta: number, a: number): RGB => tint(mix(SKIN, SKIN_WARM, 0.3 * bump(a, -0.5, 0.05)), 0.94 + 0.06 * smoothstep(-0.5, 0, a));
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * HIP_X, 0, 0);
    const knee = new THREE.Group();
    knee.position.set(0, -THIGH, 0);
    const ankle = new THREE.Group();
    ankle.position.set(0, -SHIN, 0);
    hip.add(knee);
    knee.add(ankle);
    hips.add(hip);

    const thigh = new Bucket(hip, [side * HIP_X, HIP_Y, 0]);
    const hipAt: Vec3 = [side * HIP_X, HIP_Y, 0];
    thigh.add(m.skin, xform(loft({
      sections: [
        { a: 0.0, rx: 0.122, rz: 0.13, cz: -0.006 },
        { a: -0.14, rx: 0.114, rz: 0.12, cz: -0.004 },
        { a: -0.3, rx: 0.092, rz: 0.098, cz: 0 },
        { a: -0.43, rx: 0.07, rz: 0.076, cz: 0.002 },
        { a: -0.5, rx: 0.066, rz: 0.07, cz: 0 }
      ],
      radial: 24,
      subdiv: 3,
      capStart: 0.7,
      capEnd: 0.8,
      shape: (theta, a) => 1 + bump(a, -0.2, 0.12) * bump(theta, 0, 0.6) * 0.035 + bump(a, -0.22, 0.12) * bump(theta, Math.PI, 0.6) * 0.03,
      tiling: 6,
      color: legSkin
    }), { pos: hipAt }));
    thigh.add(m.pants, xform(loft({
      sections: [
        { a: 0.02, rx: 0.14, rz: 0.15, cz: -0.006 },
        { a: -0.1, rx: 0.138, rz: 0.146, cz: -0.004 },
        { a: -0.2, rx: 0.136, rz: 0.142, cz: -0.002 }
      ],
      radial: 24,
      subdiv: 3,
      capStart: 0.6,
      shape: (theta, a) => 1 + 0.01 * Math.sin(theta * 4 + a * 40) * bump(a, -0.15, 0.08),
      tiling: 8,
      color: (_theta, a) => (a < -0.175 ? TOP_LIGHT : tint(PANTS, 0.95))
    }), { pos: hipAt }));
    thigh.flush();

    const shin = new Bucket(knee, [side * HIP_X, HIP_Y - THIGH, 0]);
    const kneeAt: Vec3 = [side * HIP_X, HIP_Y - THIGH, 0];
    shin.add(m.skin, xform(loft({
      sections: [
        { a: 0.0, rx: 0.068, rz: 0.072, cz: 0 },
        { a: -0.1, rx: 0.07, rz: 0.078, cz: -0.008 },
        { a: -0.2, rx: 0.064, rz: 0.08, cz: -0.014 },
        { a: -0.33, rx: 0.046, rz: 0.054, cz: -0.006 },
        { a: -0.44, rx: 0.037, rz: 0.04, cz: 0 },
        { a: -0.53, rx: 0.04, rz: 0.044, cz: 0 }
      ],
      radial: 24,
      subdiv: 3,
      capStart: 0.8,
      shape: (theta, a) => 1 + bump(a, -0.19, 0.09) * bump(theta, Math.PI, 0.7) * 0.05 + bump(a, -0.1, 0.08) * bump(theta, 0, 0.35) * 0.025,
      tiling: 6,
      color: legSkin
    }), { pos: kneeAt }));
    shin.flush();

    /* sneaker, built along Z (heel -> toe) in ankle space */
    const foot = new Bucket(ankle, [side * HIP_X, HIP_Y - THIGH - SHIN, 0]);
    const place: Vec3 = [side * HIP_X, HIP_Y - THIGH - SHIN, 0];
    foot.add(m.shoe, xform(loft({
      axis: 'z',
      sections: [
        { a: -0.1, rx: 0.042, rz: 0.062, cz: -0.066 },
        { a: -0.04, rx: 0.052, rz: 0.08, cz: -0.052 },
        { a: 0.05, rx: 0.057, rz: 0.066, cz: -0.066 },
        { a: 0.15, rx: 0.063, rz: 0.05, cz: -0.082 },
        { a: 0.245, rx: 0.052, rz: 0.04, cz: -0.092 }
      ],
      radial: 20,
      subdiv: 4,
      capStart: 0.7,
      capEnd: 0.9,
      shape: (theta, a) => 1 + bump(a, 0.1, 0.05) * bump(theta, 0, 0.5) * 0.04,
      tiling: 10,
      color: (theta, a) => {
        const top = Math.abs(Math.sin(theta)) < 0.45 && Math.cos(theta) > 0;
        const side = Math.abs(Math.sin(theta));
        let c: RGB = SHOE_NAVY;
        if (a < -0.06) c = SHOE_PINK;
        else if (side > 0.55 && a > -0.03 && a < 0.14) c = SHOE_TEAL;
        else if (a > 0.19) c = mix(SHOE_NAVY, SHOE_TEAL, 0.7);
        if (top && a > 0 && a < 0.12 && Math.sin(a * 110) > 0.2) c = SHOE_WHITE;
        return tint(c, 0.9 + 0.1 * Math.cos(theta));
      }
    }), { pos: place }));
    foot.add(m.sole, xform(loft({
      axis: 'z',
      sections: [
        { a: -0.105, rx: 0.044, rz: 0.021, cz: -0.114 },
        { a: -0.01, rx: 0.058, rz: 0.021, cz: -0.114 },
        { a: 0.15, rx: 0.064, rz: 0.021, cz: -0.114 },
        { a: 0.255, rx: 0.052, rz: 0.021, cz: -0.114 }
      ],
      radial: 16,
      subdiv: 3,
      capStart: 0.8,
      capEnd: 1.2,
      tiling: 10,
      color: (_theta, a) => (a < -0.04 ? SHOE_PINK : SHOE_WHITE)
    }), { pos: place }));
    foot.flush();

    legs.push({ hip, knee, ankle });
  }

  /* ---- arms */
  const arms: ArmRig[] = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * SHOULDER_X, SHOULDER_Y - WAIST_Y, 0);
    const elbow = new THREE.Group();
    elbow.position.set(0, -UPPER_ARM, 0);
    shoulder.add(elbow);
    chest.add(shoulder);

    const armColor = (_theta: number, a: number): RGB => {
      const elbowTone = bump(a, -0.34, 0.06) * 0.35;
      return tint(mix(SKIN, SKIN_WARM, elbowTone), 0.94 + 0.06 * smoothstep(-0.3, 0, a));
    };
    const upper = new Bucket(shoulder, [side * SHOULDER_X, SHOULDER_Y, 0]);
    upper.add(m.skin, xform(loft({
      sections: [
        { a: 0.04, rx: 0.07, rz: 0.074 },
        { a: -0.02, rx: 0.074, rz: 0.078, cx: side * 0.004 },
        { a: -0.1, rx: 0.066, rz: 0.07, cx: side * 0.004 },
        { a: -0.22, rx: 0.056, rz: 0.06 },
        { a: -0.32, rx: 0.048, rz: 0.052 },
        { a: -0.34, rx: 0.046, rz: 0.05 }
      ],
      radial: 20,
      subdiv: 3,
      capStart: 1,
      capEnd: 0.9,
      shape: (theta, a) => 1 + bump(a, -0.1, 0.08) * (bump(theta, 0, 0.6) * 0.06 + bump(theta, Math.PI, 0.6) * 0.04),
      tiling: 6,
      color: armColor
    }), { pos: [side * SHOULDER_X, SHOULDER_Y, 0] }));
    upper.flush();

    const lower = new Bucket(elbow, [side * SHOULDER_X, SHOULDER_Y - UPPER_ARM, 0]);
    const at: Vec3 = [side * SHOULDER_X, SHOULDER_Y - UPPER_ARM, 0];
    lower.add(m.skin, xform(loft({
      sections: [
        { a: 0.0, rx: 0.046, rz: 0.05 },
        { a: -0.07, rx: 0.05, rz: 0.052 },
        { a: -0.16, rx: 0.042, rz: 0.044 },
        { a: -0.25, rx: 0.031, rz: 0.036 },
        { a: -0.3, rx: 0.028, rz: 0.032 }
      ],
      radial: 18,
      subdiv: 3,
      capStart: 0.9,
      shape: (theta, a) => 1 + bump(a, -0.07, 0.06) * bump(theta, 0, 0.8) * 0.05,
      tiling: 6,
      color: (_theta, a) => tint(SKIN, 0.96 + 0.04 * smoothstep(-0.3, 0, a))
    }), { pos: at }));
    if (side > 0) {
      // smartwatch on the dorsal (outer) side of the wrist
      lower.add(m.sole, xform(loft({
        sections: [{ a: -0.215, rx: 0.036, rz: 0.04 }, { a: -0.272, rx: 0.032, rz: 0.036 }],
        radial: 18,
        subdiv: 1,
        tiling: 12,
        color: () => hex(0x1b1d26)
      }), { pos: at }));
      lower.add(m.eye, xform(ellipsoid(0.008, 0.021, 0.019, { radial: 12, rings: 6, color: () => hex(0x10131c) }), { pos: [at[0] + side * 0.036, at[1] - 0.245, 0] }));
    }

    // hand: palm + curled fingers + thumb; palm faces the body (medial = -side)
    const medial = -side;
    const palm = loft({
      sections: [
        { a: -0.29, rx: 0.022, rz: 0.028 },
        { a: -0.335, rx: 0.019, rz: 0.034 },
        { a: -0.378, rx: 0.016, rz: 0.035 }
      ],
      radial: 16,
      subdiv: 3,
      capStart: 0.3,
      capEnd: 0.6,
      color: () => tint(SKIN, 0.97),
      tiling: 8
    });
    lower.add(m.skin, xform(palm, { pos: at }));
    const zs = [0.026, 0.009, -0.009, -0.026];
    const lens = [0.078, 0.088, 0.08, 0.062];
    zs.forEach((z, f) => {
      const L = lens[f];
      const path: Vec3[] = [[medial * 0.002, -0.37, z]];
      let px = medial * 0.002;
      let py = -0.37;
      const angles = [0.55, 1.5, 2.45];
      const parts = [0.45, 0.3, 0.25];
      for (let k = 0; k < 3; k++) {
        px += medial * Math.sin(angles[k]) * L * parts[k];
        py -= Math.cos(angles[k]) * L * parts[k];
        path.push([px, py, z]);
      }
      lower.add(m.skin, xform(sweep({
        path,
        samples: 12,
        width: (t) => 0.0098 * (1 - 0.3 * t) * Math.sqrt(Math.max(0.03, 1 - Math.pow(t, 12))),
        thick: (t) => 0.0098 * (1 - 0.3 * t) * Math.sqrt(Math.max(0.03, 1 - Math.pow(t, 12))),
        hint: [1, 0, 0],
        radial: 8,
        color: (t) => tint(SKIN, 0.92 + 0.1 * t)
      }), { pos: at }));
    });
    lower.add(m.skin, xform(sweep({
      path: [[medial * 0.006, -0.315, 0.032], [medial * 0.012, -0.352, 0.047], [medial * 0.022, -0.382, 0.05], [medial * 0.03, -0.4, 0.043]],
      samples: 12,
      width: (t) => 0.0112 * (1 - 0.25 * t) * Math.sqrt(Math.max(0.03, 1 - Math.pow(t, 12))),
      thick: (t) => 0.0112 * (1 - 0.25 * t) * Math.sqrt(Math.max(0.03, 1 - Math.pow(t, 12))),
      hint: [1, 0, 0],
      radial: 8,
      color: () => tint(SKIN, 0.98)
    }), { pos: at }));
    lower.flush();

    arms.push({ shoulder, elbow });
  }

  chestParts.flush();
  hipParts.flush();

  root.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return { root, hips, chest, head, legs: [legs[0], legs[1]], arms: [arms[0], arms[1]], hair };
}
