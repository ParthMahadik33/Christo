import { getTerrainHeight } from "@/scene01/terrainMath";
import {
  PHOTO_MEMORIES,
  VIDEO_MEMORIES,
  type StationCameraPose,
} from "@/data/memories";
import {
  MEMORY_WALK_PATH,
  getEnabledMemoryFlowers,
  getMemoryWalkX,
} from "@/data/memoryFlowers";

/**
 * Shared deterministic path & open clearing layout for the Sunflower Field Entry Walk.
 * Used across MeadowTerrain, SunflowerHero, SunflowerField, and the FieldEntry camera controller
 * so the winding footway, flower borders, grass thinning, and camera trajectory stay 100% aligned
 * with zero flower-camera collisions and zero extra draw calls.
 */
export const FIELD_ENTRY_CONFIG = {
  /** World Z where the galaxy transition hands off to the field walk */
  startZPortrait: 6.45,
  startZLandscape: 6.15,

  /** World Z where the guided walk smoothly decelerates to rest at the clearing threshold */
  settleZ: -5.85,

  /** Open clearing center & organic radii (generous sunlit meadow clearing for future memory stations) */
  clearingCenterX: 0.0,
  clearingCenterZ: -9.5,
  clearingRadiusX: 3.9,
  clearingRadiusZ: 3.9,

  /** Natural human eye height above the path once settled (world scale: sunflowers ~1.4-1.8m) */
  eyeHeightPortrait: 1.58,
  eyeHeightLandscape: 1.54,

  /** Guided walk timing (seconds) */
  walkDurationSec: 8.2,
  reducedMotionDurationSec: 1.6,

  /** Optional one-finger horizontal look limits (radians) */
  maxLookYawRad: 0.42, // ~24 deg each side
  maxLookPitchRad: 0.09, // ~5 deg subtle vertical freedom
} as const;

/**
 * Evaluates the gentle organic S-curve X coordinate of the walking path for a given world Z.
 * Starts cleanly at x = 0 at z >= 6.15 (exact galaxy exit axis) and flows smoothly into the
 * sunlit clearing around z = -5.55 .. -7.9.
 */
export function getFieldPathX(z: number): number {
  const zStart = FIELD_ENTRY_CONFIG.startZPortrait;
  const zEnd = FIELD_ENTRY_CONFIG.settleZ;
  const t = Math.max(0, Math.min(1, (zStart - z) / (zStart - zEnd)));

  // Smooth C2 envelope that is 0 at t=0 and tapers gently into the clearing centerline at t=1
  const env = Math.sin(t * Math.PI);
  // Gentle single S-bend: drifts softly right (+0.48m) through the entrance, then left (-0.36m) before opening
  const sCurve = Math.sin(t * Math.PI * 1.85) * 0.48 * env;
  // Tiny secondary organic asymmetry so it never reads like a mathematical sine track
  const subtleDrift = Math.sin(t * Math.PI * 0.9) * 0.12 * env;
  return sCurve + subtleDrift;
}

/**
 * Organic radial noise in [-1, 1] used to feather the clearing rim and path edges naturally.
 */
function organicEdgeNoise(x: number, z: number): number {
  return (
    Math.sin(x * 0.85 + z * 0.62) * 0.5 +
    Math.cos(x * 1.45 - z * 1.15 + 0.9) * 0.35 +
    Math.sin(x * 2.3 + z * 1.9 - 0.5) * 0.15
  );
}

/**
 * Returns the distance (in world units) from point (x, z) to the nearest point on the
 * walking path segment z in [settleZ, startZPortrait].
 */
export function getDistanceToFieldPath(x: number, z: number): number {
  const zMin = FIELD_ENTRY_CONFIG.settleZ - 0.8;
  const zMax = FIELD_ENTRY_CONFIG.startZPortrait + 0.5;
  const zClamped = Math.max(zMin, Math.min(zMax, z));
  const pathX = getFieldPathX(zClamped);
  const dx = x - pathX;
  const dz = z - zClamped;
  return Math.sqrt(dx * dx + dz * dz);
}

/**
 * Normalized proximity in [0, 1] for how strongly (x, z) lies inside the open clearing.
 * 1 = deep inside the clearing floor; 0 = outside in the dense sunflower meadow.
 */
export function getClearingFactor(x: number, z: number, margin = 0): number {
  const rx = FIELD_ENTRY_CONFIG.clearingRadiusX + margin;
  const rz = FIELD_ENTRY_CONFIG.clearingRadiusZ + margin;
  const dx = (x - FIELD_ENTRY_CONFIG.clearingCenterX) / rx;
  const dz = (z - FIELD_ENTRY_CONFIG.clearingCenterZ) / rz;
  const radial = Math.sqrt(dx * dx + dz * dz);
  const organicRim = 1.0 + organicEdgeNoise(x, z) * 0.14;
  const norm = radial / organicRim;
  if (norm >= 1.12) return 0;
  if (norm <= 0.72) return 1;
  const t = (1.12 - norm) / (1.12 - 0.72);
  return t * t * (3 - 2 * t);
}

/**
 * Normalized subtle foot-path wear factor in [0, 1] used to softly warm meadow terrain
 * coloration and gently thin tall grass tufts along the walk & clearing floor.
 */
export function getPathWearFactor(x: number, z: number): number {
  let pathFactor = 0;
  if (z <= FIELD_ENTRY_CONFIG.startZPortrait + 0.4 && z >= FIELD_ENTRY_CONFIG.clearingCenterZ) {
    const pathX = getFieldPathX(z);
    // Slightly narrower cozy footway (~0.62m half-width) widening softly as it meets the clearing
    const progressToClearing = Math.max(
      0,
      Math.min(1, (FIELD_ENTRY_CONFIG.startZPortrait - z) / 12.0)
    );
    const halfWidth = 0.58 + progressToClearing * 0.24 + organicEdgeNoise(x * 1.4, z * 1.4) * 0.12;
    const dist = Math.abs(x - pathX);
    if (dist < halfWidth * 1.45) {
      const u = Math.max(0, Math.min(1, 1 - dist / (halfWidth * 1.45)));
      pathFactor = u * u * (3 - 2 * u);
    }
  }

  const clearingFactor = getClearingFactor(x, z, -0.25) * 0.78;

  // Soft understated meandering footway along the guided memory-sunflower walk
  let memoryWalkWear = 0;
  if (z <= MEMORY_WALK_PATH.startZ + 0.5 && z >= MEMORY_WALK_PATH.endZ - 0.8) {
    const walkX = getMemoryWalkX(z);
    const halfW = 0.64 + organicEdgeNoise(x * 1.3, z * 1.3) * 0.14;
    const dist = Math.abs(x - walkX);
    if (dist < halfW * 1.45) {
      const u = Math.max(0, Math.min(1, 1 - dist / (halfW * 1.45)));
      memoryWalkWear = u * u * (3 - 2 * u) * 0.72;
    }
  }

  return Math.max(pathFactor, clearingFactor, memoryWalkWear);
}

/** Shortest squared distance from 2D point (px, pz) to line segment (ax, az)-(bx, bz) */
function distSqToSegment2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 0.0001) {
    const dx = px - ax;
    const dz = pz - az;
    return dx * dx + dz * dz;
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  const cx = ax + vx * t;
  const cz = az + vz * t;
  const dx = px - cx;
  const dz = pz - cz;
  return dx * dx + dz * dz;
}

/**
 * Returns true if a sunflower stem at (x, z) should be excluded to guarantee a clear,
 * collision-free walking corridor, open entry clearing, and intimate memory station clearings.
 */
export function isInsideWalkClearance(x: number, z: number): boolean {
  // 1. Open entry clearing around (0, -9.5)
  if (getClearingFactor(x, z, 0.05) > 0.35) {
    return true;
  }

  // Subtle opening vista notch at the far center rim of the entry clearing
  const farRimNotch =
    z < FIELD_ENTRY_CONFIG.clearingCenterZ - 2.6 &&
    z > FIELD_ENTRY_CONFIG.clearingCenterZ - 5.2 &&
    Math.abs(x) < 1.45;
  if (farRimNotch) {
    return true;
  }

  // 2. Winding entry path corridor from camera arrival into the entry clearing
  if (z >= FIELD_ENTRY_CONFIG.clearingCenterZ && z <= FIELD_ENTRY_CONFIG.startZPortrait + 1.2) {
    const pathX = getFieldPathX(z);
    const entranceWiden = z > 1.8 ? 0.16 * Math.min(1, (z - 1.8) / 3.0) : 0;
    const corridorHalfWidth = 1.02 + entranceWiden + organicEdgeNoise(x, z) * 0.08;
    if (Math.abs(x - pathX) < corridorHalfWidth) {
      return true;
    }
  }

  // 3. Clear meandering walking corridor through the Memory Sunflowers (z: -5.85 -> -27.2)
  if (z <= MEMORY_WALK_PATH.startZ + 0.8 && z >= MEMORY_WALK_PATH.endZ - 1.2) {
    const walkX = getMemoryWalkX(z);
    const walkHalfWidth = 0.96 + organicEdgeNoise(x, z) * 0.08;
    if (Math.abs(x - walkX) < walkHalfWidth) {
      return true;
    }
  }

  // 4. Natural breathing pocket around each Memory Sunflower AND its front viewing lens
  //    so normal flowers surround it organically without clipping its disk or blocking focus close-ups
  const enabledFlowers = getEnabledMemoryFlowers();
  for (let i = 0; i < enabledFlowers.length; i++) {
    const mf = enabledFlowers[i];
    const s = mf.scale ?? 1.25;
    const dx = x - mf.position[0];
    const dz = z - mf.position[2];
    const r = 0.96 * s;
    if (dx * dx + dz * dz < r * r) {
      return true;
    }
    // Keep front viewing corridor between flower face and focus camera free of stray petals
    const rotY = mf.rotation?.[1] ?? 0;
    const camX = mf.position[0] + Math.sin(rotY) * (1.85 * s);
    const camZ = mf.position[2] + Math.cos(rotY) * (1.85 * s);
    const cdx = x - camX;
    const cdz = z - camZ;
    if (cdx * cdx + cdz * cdz < 0.92 * 0.92) {
      return true;
    }
  }

  // 5. Quiet sunlit writing-table clearing beyond the memory walk (x = 0, z = -30.5)
  //    Keeps table & immediate foreground clear while lush sunflowers surround & frame the horizon
  const ldx = x - LETTER_CLEARING_CONFIG.tableX;
  const ldz = z - LETTER_CLEARING_CONFIG.tableZ;
  if (ldx * ldx + ldz * ldz < LETTER_CLEARING_CONFIG.clearingRadius * LETTER_CLEARING_CONFIG.clearingRadius) {
    return true;
  }

  // Keep references to legacy manifest arrays tree-shake-safe if unused
  void PHOTO_MEMORIES;
  void VIDEO_MEMORIES;
  void distSqToSegment2D;

  return false;
}

/**
 * Quiet sunlit clearing inside the existing sunflower field hosting the rustic wooden
 * writing table, wax-sealed envelope, fountain pen, and unfolding handwritten letter.
 */
export const LETTER_CLEARING_CONFIG = {
  tableX: 0.0,
  tableZ: -30.5,
  tableHeight: 0.78,
  clearingRadius: 2.35,
} as const;

/**
 * Computes the editorial 3D camera pose for the Physical Envelope & Handwritten Letter scene:
 * - `"sealed"`: intimate ~38-deg editorial close-up showing the rustic wooden table, wax-sealed
 *   cream envelope, fountain pen, loose sunflower petals, and sunlit sunflowers swaying behind.
 * - `"reading"`: calm, comfortable reading composition slightly closer over the unfolded paper
 *   with warm wood & sunflower meadow framing the periphery.
 */
export function computeLetterTableCameraPose(
  stage: "sealed" | "opening" | "reading",
  isPortrait: boolean
): {
  px: number;
  py: number;
  pz: number;
  lx: number;
  ly: number;
  lz: number;
  fov: number;
} {
  const tx = LETTER_CLEARING_CONFIG.tableX;
  const tz = LETTER_CLEARING_CONFIG.tableZ;
  const groundY = getWalkTerrainHeight(tx, tz);
  const topY = groundY + LETTER_CLEARING_CONFIG.tableHeight;

  if (stage === "sealed") {
    return {
      px: tx + (isPortrait ? 0.02 : 0.04),
      py: topY + (isPortrait ? 0.36 : 0.3),
      pz: tz + (isPortrait ? 0.86 : 0.74),
      lx: tx,
      ly: topY + (isPortrait ? 0.12 : 0.09),
      lz: tz - (isPortrait ? 0.16 : 0.12),
      fov: isPortrait ? 42 : 36,
    };
  }

  if (stage === "opening") {
    return {
      px: tx + 0.01,
      py: topY + (isPortrait ? 0.62 : 0.54),
      pz: tz + (isPortrait ? 0.68 : 0.6),
      lx: tx,
      ly: topY + 0.05,
      lz: tz - 0.04,
      fov: isPortrait ? 40 : 35,
    };
  }

  // Comfortable reading framing over the unfolded ivory letter on the wooden tabletop
  return {
    px: tx,
    py: topY + (isPortrait ? 0.84 : 0.72),
    pz: tz + (isPortrait ? 0.48 : 0.44),
    lx: tx,
    ly: topY + 0.03,
    lz: tz - 0.04,
    fov: isPortrait ? 39 : 35,
  };
}

/**
 * Samples the guided human-eye-level camera pose along the continuous Memory Sunflower walk
 * (`u` in [0, 1], flowing seamlessly from the entry clearing at `z = -5.85` to `z = -27.2`).
 */
export function sampleMemoryWalkPose(
  u: number,
  isPortrait: boolean,
  reducedMotion: boolean
): {
  px: number;
  py: number;
  pz: number;
  lx: number;
  ly: number;
  lz: number;
  fov: number;
} {
  const c = Math.max(0, Math.min(1, u));
  const pz =
    MEMORY_WALK_PATH.startZ +
    (MEMORY_WALK_PATH.endZ - MEMORY_WALK_PATH.startZ) * c;
  const pxBase = getMemoryWalkX(pz);
  const groundY = getWalkTerrainHeight(pxBase, pz);
  const eyeHeight = isPortrait ? 1.56 : 1.52;

  // Ultra-subtle natural human walking drift (zero bobbing / nausea)
  const motionMask = reducedMotion ? 0 : Math.sin(c * Math.PI);
  const stepPhase = c * Math.PI * 10.0;
  const lateralDrift = Math.sin(stepPhase) * 0.022 * motionMask;
  const vertBreath = Math.sin(stepPhase * 2.0) * 0.008 * motionMask;

  const px = pxBase + lateralDrift;
  const py = groundY + eyeHeight + vertBreath;

  // Smoothly anticipate the gentle bend ahead so upcoming memory flowers enter naturally
  const lookAheadZ = Math.max(MEMORY_WALK_PATH.endZ - 5.0, pz - 5.2);
  const lx = getMemoryWalkX(Math.max(MEMORY_WALK_PATH.endZ, lookAheadZ)) * 0.85;
  const lookGroundY = getWalkTerrainHeight(lx, lookAheadZ);
  const ly = lookGroundY + (isPortrait ? 1.52 : 1.48);

  return {
    px,
    py,
    pz,
    lx,
    ly,
    lz: lookAheadZ,
    fov: isPortrait ? 47 : 41,
  };
}

/**
 * Computes a comfortable close-up camera pose looking directly into a tapped Memory Sunflower's
 * circular video center without leaving the field or cutting away.
 */
export function computeMemoryFlowerFocusPose(
  flower: {
    position: [number, number, number];
    rotation?: [number, number, number];
    scale?: number;
  },
  isPortrait: boolean
): {
  px: number;
  py: number;
  pz: number;
  lx: number;
  ly: number;
  lz: number;
  fov: number;
} {
  const scale = flower.scale ?? 1.28;
  const rotX = flower.rotation?.[0] ?? 0.02;
  const rotY = flower.rotation?.[1] ?? 0;
  const rotZ = flower.rotation?.[2] ?? 0;
  const groundY = getWalkTerrainHeight(flower.position[0], flower.position[2]) - 0.04;
  // Exact head center in flower local space (stem top at y=1.42, nodding neck z=+0.09)
  // Three.js default Euler("XYZ") matrix is Rx * Ry * Rz (apply Rz, then Ry, then Rx)
  const ly0 = 1.42 * scale;
  const lz0 = 0.09 * scale;
  // Rz
  const cz = Math.cos(rotZ), sz = Math.sin(rotZ);
  const x1 = -ly0 * sz;
  const y1 = ly0 * cz;
  const z1 = lz0;
  // Ry
  const cy = Math.cos(rotY), sy = Math.sin(rotY);
  const x2 = x1 * cy + z1 * sy;
  const y2 = y1;
  const z2 = -x1 * sy + z1 * cy;
  // Rx
  const cx = Math.cos(rotX), sx = Math.sin(rotX);
  const rx = x2;
  const ry = y2 * cx - z2 * sx;
  const rz = y2 * sx + z2 * cx;

  const headX = flower.position[0] + rx;
  const headY = groundY + flower.position[1] + ry;
  const headZ = flower.position[2] + rz;

  // Place camera directly along the flower's front normal at a comfortable viewing distance
  // Portrait phones frame the full circular video + golden petals + surrounding field context even at peak sway
  const dist = isPortrait ? 2.02 * scale : 1.62 * scale;
  const px = headX + Math.sin(rotY) * dist;
  const pz = headZ + Math.cos(rotY) * dist;
  // Gently match the flower's subtle upward tilt (~12 deg)
  const py = headY + 0.16 * scale;

  return {
    px,
    py,
    pz,
    lx: headX,
    ly: headY - (isPortrait ? 0.025 : 0.01),
    lz: headZ,
    fov: isPortrait ? 44 : 38,
  };
}

/**
 * Resolves a terrain-relative StationCameraPose into absolute world-space coordinates
 * grounded cleanly on the meadow elevation.
 */
export function resolveStationCameraPose(pose: StationCameraPose): {
  px: number;
  py: number;
  pz: number;
  lx: number;
  ly: number;
  lz: number;
  fov: number;
} {
  const px = pose.position[0];
  const pz = pose.position[2];
  const py = getWalkTerrainHeight(px, pz) + pose.position[1];

  const lx = pose.lookAt[0];
  const lz = pose.lookAt[2];
  const ly = getWalkTerrainHeight(lx, lz) + pose.lookAt[1];

  return { px, py, pz, lx, ly, lz, fov: pose.fov };
}

/**
 * Evaluates terrain elevation adjusted by the whisper-subtle natural footway depression
 * so camera eye height, grass, and ground vertices remain seamlessly grounded.
 */
export function getWalkTerrainHeight(x: number, z: number): number {
  const base = getTerrainHeight(x, z);
  const wear = getPathWearFactor(x, z);
  return base - wear * 0.035;
}

/**
 * Velocity-matched easing for Galaxy Stage 4 (10.4 -> 6.45 over 1.48s).
 * Ends with normalized slope v1 = 0.62 (~1.65 m/s) instead of stopping abruptly,
 * allowing C1 velocity-continuous handoff into the field entry walk.
 */
export function easeGalaxyExitToWalk(u: number): number {
  const c = Math.max(0, Math.min(1, u));
  const v1 = 0.62;
  return (2 - v1) * c - (1 - v1) * c * c;
}

/**
 * Velocity-matched easing for the Field Entry Walk (6.45 -> -5.55 over 8.2s).
 * Starts with normalized slope k = 1.12 (~1.65 m/s — exact match to galaxy exit!)
 * and decelerates smoothly to 0.0 m/s inside the sunlit open clearing.
 */
export function easeFieldWalkToSettle(u: number): number {
  const c = Math.max(0, Math.min(1, u));
  const a = 0.88; // q'(0) = 2 - a = 1.12, q'(1) = 0
  const r = 1 - c;
  return 1 - r * r * (1 + a * c);
}

/**
 * Samples the guided camera position & base lookAt target along the field entry walk
 * for normalized progress `u` in [0, 1].
 */
export function sampleFieldEntryPose(
  u: number,
  isPortrait: boolean,
  reducedMotion: boolean
): {
  px: number;
  py: number;
  pz: number;
  lx: number;
  ly: number;
  lz: number;
  fov: number;
} {
  const c = Math.max(0, Math.min(1, u));
  const startZ = isPortrait
    ? FIELD_ENTRY_CONFIG.startZPortrait
    : FIELD_ENTRY_CONFIG.startZLandscape;
  const startY = isPortrait ? 1.98 : 1.92;
  const startLookY = isPortrait ? 2.02 : 1.95;
  const startFov = isPortrait ? 46 : 40;
  const targetFov = isPortrait ? 47 : 41;

  // Under reduced motion: short, calm settle forward (~1.8m) without long traversal
  const endZ = reducedMotion ? startZ - 1.85 : FIELD_ENTRY_CONFIG.settleZ;
  const pz = startZ + (endZ - startZ) * c;
  const pxBase = reducedMotion ? 0 : getFieldPathX(pz);

  // Smoothly lower from elevated galaxy exit height (~2.0m) to natural human eye height (~1.58m)
  const heightSettleT = Math.min(1, c / 0.52);
  const heightSmooth = heightSettleT * heightSettleT * (3 - 2 * heightSettleT);
  const groundY = getWalkTerrainHeight(pxBase, pz);
  const targetEyeHeight = isPortrait
    ? FIELD_ENTRY_CONFIG.eyeHeightPortrait
    : FIELD_ENTRY_CONFIG.eyeHeightLandscape;
  const startEyeHeight = startY - getWalkTerrainHeight(0, startZ);
  const eyeHeight = startEyeHeight + (targetEyeHeight - startEyeHeight) * heightSmooth;

  // Subtle natural head-like walking sway (very low amplitude, zero nausea; fades out cleanly at start & stop)
  const motionMask = reducedMotion ? 0 : Math.sin(c * Math.PI);
  const swayEnvelope = motionMask * motionMask;
  const stepPhase = c * Math.PI * 5.5;
  const lateralHeadSway = Math.sin(stepPhase) * 0.026 * swayEnvelope;
  const verticalBreath = Math.sin(stepPhase * 2.0) * 0.011 * swayEnvelope;

  const px = pxBase + lateralHeadSway;
  const py = groundY + eyeHeight + verticalBreath;

  // Gaze smoothly anticipates the gentle curve ahead, then opens toward the clearing & golden horizon
  const lookAheadDist = 6.2 + c * 14.5;
  const lz = pz - lookAheadDist;
  const pathLookZ = Math.max(FIELD_ENTRY_CONFIG.settleZ, pz - 4.4);
  const curveAnticipationX = reducedMotion ? 0 : getFieldPathX(pathLookZ) * (1 - c * 0.72);
  const lx = curveAnticipationX;

  const clearingGroundY = getWalkTerrainHeight(0, FIELD_ENTRY_CONFIG.clearingCenterZ);
  const settledLookY = clearingGroundY + (isPortrait ? 1.56 : 1.52);
  const midDip = Math.sin(c * Math.PI) * 0.14; // slight gentle gaze down the path while walking
  const ly = startLookY + (settledLookY - startLookY) * heightSmooth - midDip * (reducedMotion ? 0 : 1);

  const fov = startFov + (targetFov - startFov) * heightSmooth;

  return { px, py, pz, lx, ly, lz, fov };
}
