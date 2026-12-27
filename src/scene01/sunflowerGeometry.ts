import * as THREE from "three";
import { createSeededRandom } from "@/scene01/terrainMath";

export type SunflowerLod = "hero" | "mid" | "far";

export interface SunflowerGeometrySet {
  petals: THREE.BufferGeometry;
  seedDisk: THREE.BufferGeometry;
  stemAndCalyx: THREE.BufferGeometry;
  leaves: THREE.BufferGeometry;
  /** Optional circular domed surface nestled inside the central seed disk for memory flowers */
  memoryDisk?: THREE.BufferGeometry;
  headCenter: THREE.Vector3;
  stemHeight: number;
  diskRadius: number;
  dispose: () => void;
}

interface RawBuffers {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  sway: number[]; // (stemBend, headLag, tipFlutter)
  indices: number[];
}

function createRawBuffers(): RawBuffers {
  return {
    positions: [],
    normals: [],
    uvs: [],
    colors: [],
    sway: [],
    indices: [],
  };
}

function finalizeGeometry(buf: RawBuffers, recomputeNormals = true): THREE.BufferGeometry {
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(buf.positions, 3));
  if (!recomputeNormals && buf.normals.length === buf.positions.length) {
    geom.setAttribute("normal", new THREE.Float32BufferAttribute(buf.normals, 3));
  }
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(buf.uvs, 2));
  geom.setAttribute("color", new THREE.Float32BufferAttribute(buf.colors, 3));
  geom.setAttribute("aSwayWeight", new THREE.Float32BufferAttribute(buf.sway, 3));
  geom.setIndex(buf.indices);
  if (recomputeNormals) {
    geom.computeVertexNormals();
  }
  geom.computeBoundingSphere();
  return geom;
}

/**
 * Evaluates a graceful organic sunflower stem centerline from ground (t=0) to head neck (t=1).
 */
function sampleStemPoint(
  t: number,
  stemHeight: number,
  curveX: number,
  curveZ: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const y = t * stemHeight;
  // Subtle natural S-sway along stem + slight forward nodding curve near the flower neck
  const x = Math.sin(t * Math.PI * 1.15) * curveX;
  const neckNod = Math.pow(Math.max(0, t - 0.65) / 0.35, 2.0) * 0.11;
  const z = Math.sin(t * Math.PI) * curveZ + neckNod;
  return out.set(x, y, z);
}

/**
 * Adds a curved tapered sunflower ray-floret petal to `buf`, transformed into head-local space
 * and then placed onto the stem head pivot.
 */
function addCurvedPetal(
  buf: RawBuffers,
  headMatrix: THREE.Matrix4,
  angle: number,
  innerRadius: number,
  length: number,
  maxWidth: number,
  pitchRad: number,
  twistRad: number,
  droopAmount: number,
  cupDepth: number,
  segsL: number,
  segsW: number,
  tint: THREE.Color
): void {
  const baseVertex = buf.positions.length / 3;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const radial = new THREE.Vector3(cosA, sinA, 0);
  const tangent = new THREE.Vector3(-sinA, cosA, 0);
  const forward = new THREE.Vector3(0, 0, 1);
  const pos = new THREE.Vector3();

  for (let i = 0; i <= segsL; i++) {
    const v = i / segsL; // 0 = base claw, 1 = tapered tip

    // Botanical sunflower petal width profile: narrow claw -> lush elliptical blade -> pointed tip
    let halfW: number;
    if (v < 0.18) {
      halfW = (0.34 + 0.66 * Math.sin((v / 0.18) * (Math.PI * 0.5))) * 0.45 * maxWidth;
    } else {
      const tBlade = (v - 0.18) / 0.82;
      halfW = Math.pow(Math.sin((1 - tBlade * 0.96) * Math.PI * 0.5), 0.72) * 0.5 * maxWidth;
      // Fullness around v=0.35..0.55
      halfW *= 0.85 + 0.25 * Math.sin(tBlade * Math.PI);
    }

    // Natural arch along petal length: rises slightly forward, then arches gracefully & tips slightly recurved
    const rDist = innerRadius + v * length;
    const zArch =
      Math.sin(v * Math.PI * 0.78) * (length * 0.14) -
      Math.pow(v, 2.2) * droopAmount * length +
      Math.sin(pitchRad) * v * length;

    const twistHere = twistRad * v;
    const cosTw = Math.cos(twistHere);
    const sinTw = Math.sin(twistHere);

    for (let j = 0; j <= segsW; j++) {
      const u = j / segsW; // 0..1 across width
      const uSigned = (u - 0.5) * 2.0; // -1..1

      // Transverse longitudinal cupping (gentle trough in center of petal)
      const cupZ = (uSigned * uSigned - 0.4) * cupDepth * Math.sin(v * Math.PI);
      const localW = uSigned * halfW;

      // Apply twist around radial axis
      const tOffset = localW * cosTw - cupZ * sinTw;
      const fOffset = zArch + localW * sinTw + cupZ * cosTw;

      pos
        .copy(radial)
        .multiplyScalar(rDist)
        .addScaledVector(tangent, tOffset)
        .addScaledVector(forward, fOffset)
        .applyMatrix4(headMatrix);

      buf.positions.push(pos.x, pos.y, pos.z);
      buf.uvs.push(u, v);
      buf.colors.push(tint.r, tint.g, tint.b);
      // Stem bend = 1.0, head lag = 1.0, tip flutter rises cleanly toward petal tip
      buf.sway.push(1.0, 1.0, Math.pow(v, 1.45));
    }
  }

  const stride = segsW + 1;
  for (let i = 0; i < segsL; i++) {
    for (let j = 0; j < segsW; j++) {
      const a = baseVertex + i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      buf.indices.push(a, b, d, a, d, c);
    }
  }
}

/**
 * Adds the domed sunflower capitulum (seed disk) with natural convex profile
 * and subtle outer pollen-floret ridge.
 */
function addSeedDisk(
  buf: RawBuffers,
  headMatrix: THREE.Matrix4,
  diskRadius: number,
  radialSegs: number,
  ringSegs: number
): void {
  const centerIdx = buf.positions.length / 3;
  const pos = new THREE.Vector3(0, 0, diskRadius * 0.24).applyMatrix4(headMatrix);
  buf.positions.push(pos.x, pos.y, pos.z);
  buf.uvs.push(0.5, 0.5);
  buf.colors.push(1, 1, 1);
  buf.sway.push(1.0, 1.0, 0.0);

  for (let rIdx = 1; rIdx <= ringSegs; rIdx++) {
    const frac = rIdx / ringSegs;
    const r = frac * diskRadius;
    // Gentle domed cushion + subtle raised pollen ring around frac ~ 0.78
    const baseDome = Math.cos(frac * Math.PI * 0.48) * diskRadius * 0.24;
    const pollenRidge = Math.exp(-Math.pow((frac - 0.78) / 0.16, 2)) * diskRadius * 0.045;
    const z = baseDome + pollenRidge;

    for (let s = 0; s < radialSegs; s++) {
      const ang = (s / radialSegs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      pos.set(ca * r, sa * r, z).applyMatrix4(headMatrix);
      buf.positions.push(pos.x, pos.y, pos.z);
      buf.uvs.push(0.5 + ca * frac * 0.49, 0.5 + sa * frac * 0.49);
      buf.colors.push(1, 1, 1);
      buf.sway.push(1.0, 1.0, 0.0);
    }
  }

  // Center fan
  for (let s = 0; s < radialSegs; s++) {
    const next = (s + 1) % radialSegs;
    buf.indices.push(centerIdx, centerIdx + 1 + s, centerIdx + 1 + next);
  }

  // Concentric rings
  for (let rIdx = 1; rIdx < ringSegs; rIdx++) {
    const row0 = centerIdx + 1 + (rIdx - 1) * radialSegs;
    const row1 = centerIdx + 1 + rIdx * radialSegs;
    for (let s = 0; s < radialSegs; s++) {
      const next = (s + 1) % radialSegs;
      buf.indices.push(row0 + s, row1 + s, row1 + next, row0 + s, row1 + next, row0 + next);
    }
  }
}

/**
 * Adds the green involucre cup behind the receptacle + pointed overlapping sepal bracts (phyllaries).
 */
function addCalyxAndBracts(
  buf: RawBuffers,
  headMatrix: THREE.Matrix4,
  diskRadius: number,
  lod: SunflowerLod,
  rng: () => number
): void {
  const pos = new THREE.Vector3();
  const cupSegs = lod === "hero" ? 18 : lod === "mid" ? 12 : 8;
  const cupRings = lod === "hero" ? 4 : 3;
  const baseIdx = buf.positions.length / 3;

  // Rounded cup backing from outer rim (z ~ -0.01) curving smoothly back to stem collar (z ~ -0.15)
  for (let i = 0; i <= cupRings; i++) {
    const t = i / cupRings; // 0 = rim, 1 = stem neck back
    const r = diskRadius * (1.03 - Math.pow(t, 1.35) * 0.78);
    const z = -Math.sin(t * Math.PI * 0.5) * diskRadius * 0.62 - 0.01;
    for (let s = 0; s < cupSegs; s++) {
      const ang = (s / cupSegs) * Math.PI * 2;
      pos.set(Math.cos(ang) * r, Math.sin(ang) * r, z).applyMatrix4(headMatrix);
      buf.positions.push(pos.x, pos.y, pos.z);
      buf.uvs.push(s / cupSegs, t);
      const shade = 0.78 + 0.22 * (1 - t);
      buf.colors.push(shade * 0.85, shade, shade * 0.72);
      buf.sway.push(1.0, 1.0, 0.0);
    }
  }
  for (let i = 0; i < cupRings; i++) {
    const r0 = baseIdx + i * cupSegs;
    const r1 = baseIdx + (i + 1) * cupSegs;
    for (let s = 0; s < cupSegs; s++) {
      const next = (s + 1) % cupSegs;
      // Back-facing outward normals
      buf.indices.push(r0 + s, r0 + next, r1 + next, r0 + s, r1 + next, r1 + s);
    }
  }

  // Pointed green phyllary bracts flaring slightly behind the ray petals
  const bractWhorls =
    lod === "hero"
      ? [
          { count: 16, rStart: diskRadius * 0.92, len: diskRadius * 0.68, w: diskRadius * 0.28, zOff: -0.025, flare: -0.22 },
          { count: 14, rStart: diskRadius * 0.76, len: diskRadius * 0.58, w: diskRadius * 0.26, zOff: -0.065, flare: -0.45 },
        ]
      : lod === "mid"
        ? [{ count: 11, rStart: diskRadius * 0.88, len: diskRadius * 0.62, w: diskRadius * 0.3, zOff: -0.03, flare: -0.28 }]
        : [];

  const bractTint = new THREE.Color(0.76, 0.92, 0.62);
  for (let wIdx = 0; wIdx < bractWhorls.length; wIdx++) {
    const wh = bractWhorls[wIdx];
    for (let b = 0; b < wh.count; b++) {
      const ang = ((b + wIdx * 0.5 + (rng() - 0.5) * 0.16) / wh.count) * Math.PI * 2;
      const bStart = buf.positions.length / 3;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const rad = new THREE.Vector3(ca, sa, 0);
      const tan = new THREE.Vector3(-sa, ca, 0);
      const segsL = lod === "hero" ? 3 : 2;
      for (let i = 0; i <= segsL; i++) {
        const v = i / segsL;
        const hw = (1 - Math.pow(v, 1.3)) * wh.w * 0.5 * (0.85 + 0.3 * Math.sin(v * Math.PI));
        const rr = wh.rStart + v * wh.len;
        const zz = wh.zOff + v * wh.flare * wh.len - Math.pow(v, 2) * 0.03;
        for (let j = 0; j <= 1; j++) {
          const u = j;
          const us = (u - 0.5) * 2;
          pos
            .copy(rad)
            .multiplyScalar(rr)
            .addScaledVector(tan, us * hw)
            .addScaledVector(new THREE.Vector3(0, 0, 1), zz)
            .applyMatrix4(headMatrix);
          buf.positions.push(pos.x, pos.y, pos.z);
          buf.uvs.push(u, v);
          buf.colors.push(bractTint.r, bractTint.g, bractTint.b);
          buf.sway.push(1.0, 1.0, v * 0.35);
        }
      }
      for (let i = 0; i < segsL; i++) {
        const a = bStart + i * 2;
        buf.indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
    }
  }
}

/**
 * Adds a curved tapered herbaceous stem from y=0 up to the flower neck.
 */
function addOrganicStem(
  buf: RawBuffers,
  stemHeight: number,
  baseRadius: number,
  topRadius: number,
  curveX: number,
  curveZ: number,
  heightSegs: number,
  radialSegs: number
): void {
  const baseIdx = buf.positions.length / 3;
  const p = new THREE.Vector3();
  const pNext = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const right = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const upRef = new THREE.Vector3(1, 0, 0);

  for (let i = 0; i <= heightSegs; i++) {
    const t = i / heightSegs;
    sampleStemPoint(t, stemHeight, curveX, curveZ, p);
    sampleStemPoint(Math.min(1, t + 0.02), stemHeight, curveX, curveZ, pNext);
    if (i === heightSegs) {
      sampleStemPoint(Math.max(0, t - 0.02), stemHeight, curveX, curveZ, pNext);
      tangent.subVectors(p, pNext).normalize();
    } else {
      tangent.subVectors(pNext, p).normalize();
    }

    forward.crossVectors(upRef, tangent).normalize();
    right.crossVectors(tangent, forward).normalize();

    // Gentle swell right at the base & subtly right under the receptacle
    const swell = t > 0.92 ? 1 + ((t - 0.92) / 0.08) * 0.28 : 1;
    const r = (baseRadius * (1 - t) + topRadius * t) * swell;
    const bendWeight = Math.pow(t, 1.65);

    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const ang = u * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const vx = p.x + (right.x * ca + forward.x * sa) * r;
      const vy = p.y + (right.y * ca + forward.y * sa) * r;
      const vz = p.z + (right.z * ca + forward.z * sa) * r;
      buf.positions.push(vx, vy, vz);
      buf.uvs.push(u, t * 4.5);
      const shade = 0.85 + 0.15 * t;
      buf.colors.push(shade, shade, shade);
      buf.sway.push(bendWeight, t > 0.85 ? (t - 0.85) / 0.15 : 0.0, 0.0);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < heightSegs; i++) {
    const r0 = baseIdx + i * stride;
    const r1 = baseIdx + (i + 1) * stride;
    for (let s = 0; s < radialSegs; s++) {
      buf.indices.push(r0 + s, r0 + s + 1, r1 + s + 1, r0 + s, r1 + s + 1, r1 + s);
    }
  }
}

/**
 * Adds an arched 3D cordate sunflower leaf with natural V-midrib fold,
 * downward tip droop, and petiole offset from the stem.
 */
function addCordateLeaf(
  buf: RawBuffers,
  attachPos: THREE.Vector3,
  attachFraction: number,
  azimuthRad: number,
  leafLength: number,
  leafWidth: number,
  droopStrength: number,
  segsL: number,
  segsW: number
): void {
  const baseIdx = buf.positions.length / 3;
  const dirX = Math.cos(azimuthRad);
  const dirZ = Math.sin(azimuthRad);
  const sideX = -dirZ;
  const sideZ = dirX;
  const bendWeight = Math.pow(attachFraction, 1.65);

  // Small petiole offset away from stem centerline
  const petioleOut = 0.055;
  const petioleUp = 0.025;

  for (let i = 0; i <= segsL; i++) {
    const v = i / segsL; // 0 = base near petiole, 1 = pointed tip
    // Arch rises slightly then droops organically toward tip
    const outDist = petioleOut + v * leafLength;
    const yArch = petioleUp + Math.sin(v * Math.PI * 0.65) * leafLength * 0.16 - Math.pow(v, 1.9) * droopStrength * leafLength;

    for (let j = 0; j <= segsW; j++) {
      const u = j / segsW;
      const uSigned = (u - 0.5) * 2.0; // -1..1
      const wOffset = uSigned * leafWidth * 0.5;
      // Natural V-trough fold along central midrib
      const vFoldY = Math.abs(uSigned) * leafWidth * 0.085 * Math.sin(v * Math.PI);

      const vx = attachPos.x + dirX * outDist + sideX * wOffset;
      const vy = attachPos.y + yArch + vFoldY;
      const vz = attachPos.z + dirZ * outDist + sideZ * wOffset;

      buf.positions.push(vx, vy, vz);
      buf.uvs.push(u, v);
      const shade = 0.92 + 0.14 * v;
      buf.colors.push(shade, shade, shade);
      buf.sway.push(bendWeight, 0.35 * v, 0.55 * v);
    }
  }

  const stride = segsW + 1;
  for (let i = 0; i < segsL; i++) {
    for (let j = 0; j < segsW; j++) {
      const a = baseIdx + i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      buf.indices.push(a, b, d, a, d, c);
    }
  }
}

/**
 * Builds a domed circular mesh nestled organically inside the sunflower's central
 * seed disk (`r = 0..0.80 * diskRadius`), sharing the exact `headMatrix` orientation
 * and `aSwayWeight = (1, 1, 0)` so circular video/photo memories move in complete
 * lockstep with the swaying flower head and surrounding petals.
 */
function buildMemoryDiskGeometry(
  headMatrix: THREE.Matrix4,
  diskRadius: number,
  radialSegs = 36,
  ringSegs = 6
): THREE.BufferGeometry {
  const buf = createRawBuffers();
  const outerFrac = 0.81; // Leaves a natural textured outer seed-disk collar surrounded by golden petals
  const zOffset = 0.0085;

  const centerIdx = 0;
  const pos = new THREE.Vector3(0, 0, diskRadius * 0.24 + zOffset).applyMatrix4(headMatrix);
  buf.positions.push(pos.x, pos.y, pos.z);
  buf.uvs.push(0.5, 0.5);
  buf.colors.push(1, 1, 1);
  buf.sway.push(1.0, 1.0, 0.0);

  for (let rIdx = 1; rIdx <= ringSegs; rIdx++) {
    const localFrac = rIdx / ringSegs; // 0..1 within the circular video window
    const diskFrac = localFrac * outerFrac;
    const r = diskFrac * diskRadius;
    const baseDome = Math.cos(diskFrac * Math.PI * 0.48) * diskRadius * 0.24;
    const pollenRidge =
      Math.exp(-Math.pow((diskFrac - 0.78) / 0.16, 2)) * diskRadius * 0.045;
    const z = baseDome + pollenRidge + zOffset;

    for (let s = 0; s < radialSegs; s++) {
      const ang = (s / radialSegs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      pos.set(ca * r, sa * r, z).applyMatrix4(headMatrix);
      buf.positions.push(pos.x, pos.y, pos.z);
      buf.uvs.push(0.5 + ca * localFrac * 0.5, 0.5 + sa * localFrac * 0.5);
      buf.colors.push(1, 1, 1);
      buf.sway.push(1.0, 1.0, 0.0);
    }
  }

  for (let s = 0; s < radialSegs; s++) {
    const next = (s + 1) % radialSegs;
    buf.indices.push(centerIdx, centerIdx + 1 + s, centerIdx + 1 + next);
  }
  for (let rIdx = 1; rIdx < ringSegs; rIdx++) {
    const row0 = centerIdx + 1 + (rIdx - 1) * radialSegs;
    const row1 = centerIdx + 1 + rIdx * radialSegs;
    for (let s = 0; s < radialSegs; s++) {
      const next = (s + 1) % radialSegs;
      buf.indices.push(row0 + s, row1 + s, row1 + next, row0 + s, row1 + next, row0 + next);
    }
  }

  return finalizeGeometry(buf, true);
}

/**
 * Builds a complete botanical sunflower geometry set for the requested LOD tier.
 */
export function buildSunflowerGeometry(
  lod: SunflowerLod,
  seed = 101,
  includeMemoryDisk = false
): SunflowerGeometrySet {
  const rng = createSeededRandom(seed);
  const stemHeight = 1.42;
  const curveX = includeMemoryDisk ? 0 : (rng() - 0.5) * 0.1;
  const curveZ = 0.05;

  const headCenter = new THREE.Vector3();
  sampleStemPoint(1.0, stemHeight, curveX, curveZ, headCenter);
  // Offset slightly forward along the nodding neck
  headCenter.z += 0.04;

  // Head tilts gently slightly upward (~12 deg) so the face welcomes dawn/sunlight & camera
  const headMatrix = new THREE.Matrix4()
    .makeTranslation(headCenter.x, headCenter.y, headCenter.z)
    .multiply(new THREE.Matrix4().makeRotationX(-0.22));

  const diskRadius = lod === "hero" ? 0.215 : lod === "mid" ? 0.205 : 0.195;

  const petalsBuf = createRawBuffers();
  const seedBuf = createRawBuffers();
  const stemBuf = createRawBuffers();
  const leafBuf = createRawBuffers();

  // 1. Seed disk (domed phyllotactic capitulum)
  addSeedDisk(
    seedBuf,
    headMatrix,
    diskRadius,
    lod === "hero" ? 28 : lod === "mid" ? 18 : 10,
    lod === "hero" ? 6 : lod === "mid" ? 4 : 2
  );

  // 2. Multi-whorl curved petals with organic per-petal variation
  const whorls =
    lod === "hero"
      ? [
          // Inner slightly cupped golden petals
          { count: 18, rIn: diskRadius * 0.86, len: 0.245, width: 0.095, pitch: 0.22, droop: 0.18, cup: 0.018, segsL: 6, segsW: 3, zShift: 0.016, warmShift: 0.02 },
          // Middle lush primary petals
          { count: 20, rIn: diskRadius * 0.9, len: 0.295, width: 0.108, pitch: 0.05, droop: 0.24, cup: 0.022, segsL: 6, segsW: 3, zShift: 0.002, warmShift: 0.0 },
          // Outer slightly reflexed framing petals
          { count: 20, rIn: diskRadius * 0.92, len: 0.275, width: 0.102, pitch: -0.14, droop: 0.30, cup: 0.019, segsL: 5, segsW: 2, zShift: -0.014, warmShift: -0.03 },
        ]
      : lod === "mid"
        ? [
            { count: 16, rIn: diskRadius * 0.88, len: 0.255, width: 0.104, pitch: 0.14, droop: 0.2, cup: 0.018, segsL: 4, segsW: 2, zShift: 0.01, warmShift: 0.01 },
            { count: 18, rIn: diskRadius * 0.92, len: 0.285, width: 0.112, pitch: -0.08, droop: 0.26, cup: 0.016, segsL: 4, segsW: 2, zShift: -0.01, warmShift: -0.02 },
          ]
        : [
            // Far-field real 3D cupped corolla (14 petals, super fast instancing)
            { count: 14, rIn: diskRadius * 0.85, len: 0.29, width: 0.135, pitch: 0.04, droop: 0.22, cup: 0.012, segsL: 2, segsW: 1, zShift: 0.0, warmShift: 0.0 },
          ];

  const tint = new THREE.Color();
  const shiftedHead = new THREE.Matrix4();
  const zMat = new THREE.Matrix4();

  for (let wIdx = 0; wIdx < whorls.length; wIdx++) {
    const wh = whorls[wIdx];
    zMat.makeTranslation(0, 0, wh.zShift);
    shiftedHead.multiplyMatrices(headMatrix, zMat);

    for (let p = 0; p < wh.count; p++) {
      const jitterAng = (rng() - 0.5) * (0.28 / wh.count) * Math.PI * 2;
      const angle = ((p + wIdx * 0.43) / wh.count) * Math.PI * 2 + jitterAng;
      const lenVar = wh.len * (0.89 + rng() * 0.22);
      const wVar = wh.width * (0.91 + rng() * 0.18);
      const pitchVar = wh.pitch + (rng() - 0.5) * 0.16;
      const twistVar = (rng() - 0.5) * 0.28;
      const droopVar = wh.droop * (0.8 + rng() * 0.45);

      // Subtle per-petal hue/warmth variation (keeps field organic, never plastic uniform yellow)
      const warm = wh.warmShift + (rng() - 0.5) * 0.07;
      tint.setRGB(
        Math.min(1.06, 1.0 + warm * 0.5),
        Math.min(1.04, 0.98 + warm * 0.8),
        Math.max(0.84, 0.94 + warm * 0.3)
      );

      addCurvedPetal(
        petalsBuf,
        shiftedHead,
        angle,
        wh.rIn,
        lenVar,
        wVar,
        pitchVar,
        twistVar,
        droopVar,
        wh.cup,
        wh.segsL,
        wh.segsW,
        tint
      );
    }
  }

  // 3. Stem + Calyx cup + Bracts
  addOrganicStem(
    stemBuf,
    stemHeight,
    lod === "hero" ? 0.036 : 0.034,
    lod === "hero" ? 0.022 : 0.02,
    curveX,
    curveZ,
    lod === "hero" ? 14 : lod === "mid" ? 8 : 4,
    lod === "hero" ? 10 : lod === "mid" ? 6 : 5
  );
  addCalyxAndBracts(stemBuf, headMatrix, diskRadius, lod, rng);

  // 4. Spiral phyllotaxis cordate leaves along the stem
  const leafCount = lod === "hero" ? 6 : lod === "mid" ? 4 : 2;
  const goldenStep = 2.39996; // ~137.5 deg
  const attachPos = new THREE.Vector3();
  const baseLeafAz = rng() * Math.PI * 2;

  for (let l = 0; l < leafCount; l++) {
    const frac = 0.2 + (l / Math.max(1, leafCount - 1)) * 0.58;
    sampleStemPoint(frac, stemHeight, curveX, curveZ, attachPos);
    const sizeScale = 1.18 - frac * 0.42; // Lush larger lower leaves, gracefully smaller upper leaves
    const len = (lod === "hero" ? 0.52 : 0.48) * sizeScale * (0.92 + rng() * 0.16);
    const width = len * 0.82;
    const az = baseLeafAz + l * goldenStep + (rng() - 0.5) * 0.22;
    addCordateLeaf(
      leafBuf,
      attachPos,
      frac,
      az,
      len,
      width,
      0.32 + rng() * 0.16,
      lod === "hero" ? 5 : lod === "mid" ? 3 : 2,
      lod === "hero" ? 4 : 2
    );
  }

  const petals = finalizeGeometry(petalsBuf, true);
  const seedDisk = finalizeGeometry(seedBuf, true);
  const stemAndCalyx = finalizeGeometry(stemBuf, true);
  const leaves = finalizeGeometry(leafBuf, true);
  const memoryDisk = includeMemoryDisk
    ? buildMemoryDiskGeometry(headMatrix, diskRadius)
    : undefined;

  return {
    petals,
    seedDisk,
    stemAndCalyx,
    leaves,
    memoryDisk,
    headCenter,
    stemHeight,
    diskRadius,
    dispose: () => {
      petals.dispose();
      seedDisk.dispose();
      stemAndCalyx.dispose();
      leaves.dispose();
      memoryDisk?.dispose();
    },
  };
}
