"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { JOURNEY_CONFIG } from "@/journey/journeyConfig";

export interface GalaxyAnimState {
  visible: boolean;
  /** 0 = deep midnight indigo/purple space, 1 = radiant warm amber/sunflower-gold */
  warmth: number;
  /** 0..1 intensity & expansion scale of the radiant sun-like golden core ahead */
  coreBloom: number;
  /** 0..1 overall opacity of the galaxy universe (dissolves cleanly behind camera as sunflowers appear) */
  opacity: number;
  /** 0..1 gentle forward flight parallax speed hint */
  travelSpeed: number;
}

interface GalaxyUniverseProps {
  stateRef: React.MutableRefObject<GalaxyAnimState>;
  quality: "high" | "balanced";
  reducedMotion: boolean;
}

const COSMIC_SKY_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Vast deep midnight-navy & indigo cosmic background sphere with layered procedural
 * purple-blue & warm-amber distant nebula clouds. Smoothly warms as uWarmth rises.
 */
const COSMIC_SKY_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec3 vDir;

  uniform float uTime;
  uniform float uWarmth;
  uniform float uOpacity;

  float hash31(vec3 p) {
    p = fract(p * vec3(443.897, 441.423, 437.195));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
        mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x),
        f.y
      ),
      mix(
        mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
        mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p = p * 2.04 + vec3(1.7, -1.3, 0.9);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 d = normalize(vDir);
    // Gentle slow cosmic drift
    vec3 q = d * 2.4 + vec3(uTime * 0.012, -uTime * 0.008, uTime * 0.01);
    float n1 = fbm3(q);
    float n2 = fbm3(q * 1.85 + vec3(n1 * 1.15, -n1 * 0.8, 0.6));

    // Deep high-contrast midnight navy & indigo space (lets stars & spiral galaxy pop dramatically!)
    vec3 deepSpace = vec3(0.006, 0.014, 0.045);
    vec3 midnightIndigo = vec3(0.022, 0.042, 0.125);
    vec3 nebulaPurple = vec3(0.24, 0.11, 0.48);
    vec3 nebulaCobalt = vec3(0.06, 0.20, 0.56);
    vec3 warmAmber = vec3(0.78, 0.44, 0.16);
    vec3 warmGold = vec3(0.98, 0.74, 0.32);

    // Subtle galactic plane band angled romantically across space
    float band = exp(-abs(d.y * 0.82 - d.x * 0.45) * 3.4);
    float cloudA = smoothstep(0.44, 0.82, n1) * (0.32 + 0.68 * band);
    float cloudB = smoothstep(0.50, 0.85, n2) * (0.28 + 0.72 * band);

    vec3 col = mix(deepSpace, midnightIndigo, smoothstep(-0.3, 0.7, d.y + 0.15));
    col += nebulaCobalt * cloudA * 0.58 * (1.0 - uWarmth * 0.55);
    col += nebulaPurple * cloudB * 0.55 * (1.0 - uWarmth * 0.65);

    // Warm golden cosmic glow radiating along the forward (-Z) galactic core axis
    float forwardDot = max(0.0, dot(d, vec3(0.0, 0.0, -1.0)));
    float warmCore = pow(forwardDot, 3.2) * (0.14 + uWarmth * 0.68);
    col += mix(warmAmber, warmGold, uWarmth) * (warmCore + cloudB * uWarmth * 0.45);

    gl_FragColor = vec4(col, uOpacity);
  }
`;

const SPIRAL_STAR_VERTEX = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;
  attribute float aCoreFactor;

  uniform float uTime;
  uniform float uWarmth;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float dist = max(0.6, -mvPos.z);
    float nearFade = smoothstep(0.8, 4.5, dist);
    float twinkle = 0.72 + 0.28 * sin(uTime * 1.9 + aPhase);

    // Warm the cooler outer spiral arm stars gently into golden-champagne as camera nears the core
    vec3 goldenTint = vec3(1.0, 0.84, 0.42);
    vColor = mix(aColor, mix(aColor, goldenTint, 0.75), uWarmth * (1.0 - aCoreFactor * 0.4));
    vAlpha = nearFade * twinkle;

    gl_PointSize = clamp((aSize * uPixelRatio * 96.0) / dist, 1.8, 34.0);
  }
`;

const SPIRAL_STAR_FRAGMENT = /* glsl */ `
  precision mediump float;
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float core = exp(-d * 7.5);
    float halo = pow(1.0 - d * 2.0, 2.2) * 0.55;
    gl_FragColor = vec4(vColor, (core + halo) * vAlpha * uOpacity);
  }
`;

const COSMIC_DUST_VERTEX = /* glsl */ `
  attribute float aPhase;
  attribute float aSize;
  attribute float aSeed;

  uniform float uTime;
  uniform float uWarmth;
  uniform float uPixelRatio;

  varying float vWarm;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    float drift = uTime * (0.35 + aSeed * 0.3) + aPhase;
    p.x += sin(drift) * 0.35;
    p.y += cos(drift * 0.82 + aPhase) * 0.30;

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float dist = max(0.5, -mvPos.z);
    float nearFade = smoothstep(0.7, 3.2, dist);
    float farFade = 1.0 - smoothstep(42.0, 75.0, dist);
    float pulse = 0.65 + 0.35 * sin(uTime * 2.1 + aPhase * 2.0);

    // Closer to the golden core = transforms earlier from blue cosmic dust to glowing sunflower gold
    float spatialWarm = smoothstep(55.0, 16.0, p.z);
    vWarm = clamp(uWarmth * 0.85 + spatialWarm * 0.4, 0.0, 1.0);
    vAlpha = nearFade * farFade * pulse;

    gl_PointSize = clamp((aSize * uPixelRatio * 68.0) / dist, 2.2, 34.0);
  }
`;

const COSMIC_DUST_FRAGMENT = /* glsl */ `
  precision mediump float;
  uniform float uOpacity;
  varying float vWarm;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    float glow = pow(1.0 - d * 2.0, 1.9);
    // Blue cosmic dust -> warm champagne -> luminous golden sunflower-light particles
    vec3 blueDust = vec3(0.56, 0.78, 1.0);
    vec3 lavenderDust = vec3(0.84, 0.72, 0.98);
    vec3 sunflowerGold = vec3(1.0, 0.82, 0.28);

    vec3 col = mix(blueDust, lavenderDust, smoothstep(0.0, 0.38, vWarm));
    col = mix(col, sunflowerGold, smoothstep(0.32, 0.95, vWarm));

    gl_FragColor = vec4(col, glow * vAlpha * uOpacity * 0.92);
  }
`;

const NEBULA_CLOUD_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const NEBULA_CLOUD_FRAGMENT = /* glsl */ `
  precision mediump float;
  varying vec2 vUv;

  uniform float uTime;
  uniform float uWarmth;
  uniform float uOpacity;
  uniform vec3 uCoolColor;
  uniform vec3 uWarmColor;
  uniform float uSeed;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm2(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.05 + vec2(3.1, 1.9);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float wisp = fbm2(vUv * 3.1 + vec2(uSeed * 7.3 + uTime * 0.03, uSeed * 4.1 - uTime * 0.02));
    float radial = pow(1.0 - r, 2.2);
    float alpha = smoothstep(0.28, 0.78, wisp) * radial * uOpacity;
    if (alpha < 0.003) discard;

    vec3 col = mix(uCoolColor, uWarmColor, uWarmth);
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Volumetric 4-arm logarithmic spiral galaxy nebula disk shader — paints glowing purple-blue,
 * rose-lavender, and golden-core galactic arms so the spiral structure is unmistakable from afar
 * and breathtaking up close!
 */
const SPIRAL_DISK_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform float uWarmth;
  uniform float uOpacity;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm2(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.05 + vec2(2.7, -1.9);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float ang = atan(p.y, p.x);
    // 4 sweeping logarithmic spiral arms matching our 3D spiral star distribution!
    float spiralPhase = ang * 2.0 - log(max(0.035, r)) * 4.4;
    float primaryArms = pow(0.5 + 0.5 * cos(spiralPhase), 2.4);
    float secondaryArms = pow(0.5 + 0.5 * cos(spiralPhase * 2.0 + 1.1), 2.8) * 0.55;
    float armPattern = clamp(primaryArms + secondaryArms, 0.0, 1.0);

    // Organic cosmic dust filaments breaking up the spiral arms naturally
    float dust = fbm2(vec2(p.x * 3.8 + cos(spiralPhase) * 0.4, p.y * 3.8 + sin(spiralPhase) * 0.4) + uTime * 0.015);
    float filament = smoothstep(0.24, 0.78, dust);

    // Radial falloff: luminous warm galactic bulge core -> sweeping arms -> soft feathered edge
    float coreGlow = exp(-r * r * 14.0);
    float diskEnv = smoothstep(1.0, 0.14, r) * (0.28 + 0.72 * armPattern) * (0.55 + 0.45 * filament);

    vec3 coreIvory = vec3(1.0, 0.94, 0.78);
    vec3 warmGold = vec3(1.0, 0.76, 0.34);
    vec3 armLavender = vec3(0.58, 0.36, 0.92);
    vec3 armCobalt = vec3(0.24, 0.52, 0.98);
    vec3 armAmber = vec3(0.96, 0.68, 0.30);

    vec3 outerArmCol = mix(armCobalt, armLavender, smoothstep(0.18, 0.78, r));
    outerArmCol = mix(outerArmCol, armAmber, uWarmth * 0.82);

    vec3 col = outerArmCol * diskEnv * 0.95;
    col += mix(warmGold, coreIvory, exp(-r * 6.0)) * (coreGlow * 1.15 + diskEnv * exp(-r * 2.6) * 0.65);

    float alpha = clamp(coreGlow * 0.95 + diskEnv * 0.68, 0.0, 1.0) * smoothstep(1.0, 0.82, r) * uOpacity;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const GOLDEN_SUN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Radiant sun-like golden galactic heart ahead of the camera:
 * Restrained golden core during spiral flight; swells into warm honey-amber sunlight during Stage 3-4.
 */
const GOLDEN_SUN_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform float uBloom;
  uniform float uOpacity;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float pulse = 0.96 + 0.04 * sin(uTime * 1.4);
    float innerCore = exp(-r * r * (22.0 - uBloom * 12.0));
    float midCorona = exp(-r * (4.8 - uBloom * 2.0)) * 0.72;
    float outerHalo = pow(1.0 - r, 2.8) * (0.28 + uBloom * 0.52);

    vec3 ivory = vec3(1.0, 0.95, 0.82);
    vec3 sunGold = vec3(1.0, 0.76, 0.28);
    vec3 warmAmber = vec3(0.92, 0.52, 0.18);

    vec3 col = warmAmber * outerHalo + sunGold * midCorona + ivory * innerCore * 1.05;
    float alpha = clamp((innerCore + midCorona + outerHalo) * pulse, 0.0, 0.95) * uOpacity;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

interface NebulaSpec {
  pos: [number, number, number];
  scale: number;
  rotZ: number;
  coolColor: string;
  warmColor: string;
  baseOpacity: number;
  seed: number;
}

/**
 * Immersive real-time 3D Spiral Galaxy & Cosmic Nebula universe connecting
 * the opened Red Bull can smoothly into the existing Sunflower Universe.
 */
export function GalaxyUniverse({
  stateRef,
  quality,
  reducedMotion,
}: GalaxyUniverseProps) {
  const groupRef = useRef<THREE.Group>(null);
  const spiralGroupRef = useRef<THREE.Group>(null);
  const sunCoreRef = useRef<THREE.Mesh>(null);
  const nebulaMatsRef = useRef<THREE.ShaderMaterial[]>([]);

  const { centerY, entryZ, galaxyCenterZ, sunCoreZ } = JOURNEY_CONFIG.galaxy;
  const spiralCount =
    quality === "high"
      ? JOURNEY_CONFIG.galaxy.spiralStarCountHigh
      : JOURNEY_CONFIG.galaxy.spiralStarCountBalanced;
  const fieldCount =
    quality === "high"
      ? JOURNEY_CONFIG.galaxy.fieldStarCountHigh
      : JOURNEY_CONFIG.galaxy.fieldStarCountBalanced;
  const dustCount =
    quality === "high"
      ? JOURNEY_CONFIG.galaxy.dustCountHigh
      : JOURNEY_CONFIG.galaxy.dustCountBalanced;
  const nebulaCount =
    quality === "high"
      ? JOURNEY_CONFIG.galaxy.nebulaCloudCountHigh
      : JOURNEY_CONFIG.galaxy.nebulaCloudCountBalanced;

  // 1. Deep Cosmic Sky Sphere
  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: COSMIC_SKY_VERTEX,
        fragmentShader: COSMIC_SKY_FRAGMENT,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uWarmth: { value: 0 },
          uOpacity: { value: 1 },
        },
      }),
    []
  );

  // 2. Massive 4-Arm Logarithmic Spiral Galaxy Geometry (thousands of varied stars)
  const spiralGeom = useMemo(() => {
    let s = 13579;
    const rng = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    const pos = new Float32Array(spiralCount * 3);
    const col = new Float32Array(spiralCount * 3);
    const size = new Float32Array(spiralCount);
    const phase = new Float32Array(spiralCount);
    const coreFactor = new Float32Array(spiralCount);

    const arms = 4;
    const galaxyRadius = 36.0;
    const cCore = new THREE.Color("#fff3cf");
    const cGold = new THREE.Color("#ffc95c");
    const cRose = new THREE.Color("#d8a4f2");
    const cBlue = new THREE.Color("#8ab8ff");
    const cWhite = new THREE.Color("#eef5ff");
    const tmp = new THREE.Color();

    for (let i = 0; i < spiralCount; i++) {
      // 22% dense radiant galactic bulge core, 78% sweeping logarithmic spiral arms
      const isBulge = i < spiralCount * 0.22;
      let x = 0;
      let y = 0;
      let z = 0;
      let cf = 0;

      if (isBulge) {
        const r = Math.pow(rng(), 2.2) * 8.5;
        const theta = rng() * Math.PI * 2;
        const phi = Math.acos(2 * rng() - 1);
        x = r * Math.sin(phi) * Math.cos(theta);
        y = r * Math.cos(phi) * 0.42; // softly oblate luminous galactic bulge
        z = r * Math.sin(phi) * Math.sin(theta);
        cf = Math.max(0, 1 - r / 8.5);
        tmp.copy(cCore).lerp(cGold, 1 - cf * 0.75);
      } else {
        const arm = i % arms;
        const frac = Math.pow(rng(), 0.78); // 0..1 radial
        const r = 2.4 + frac * galaxyRadius;
        const spiralAngle = (arm / arms) * Math.PI * 2 + r * 0.24;
        // Organic dispersion widens gently toward outer spiral arms
        const spread = (0.35 + frac * 1.45) * (rng() - 0.5 + (rng() - 0.5));
        const ang = spiralAngle + spread * 0.42;
        const thickness = (0.45 + (1 - frac) * 1.35) * (rng() - 0.5) * 2.0;

        x = Math.cos(ang) * r;
        y = thickness;
        z = Math.sin(ang) * r;
        cf = Math.max(0, 1 - frac * 1.35);

        const colorPick = rng();
        if (frac < 0.28) {
          tmp.copy(cGold).lerp(cCore, 1 - frac / 0.28);
        } else if (colorPick < 0.42) {
          tmp.copy(cBlue).lerp(cWhite, rng() * 0.45);
        } else if (colorPick < 0.74) {
          tmp.copy(cRose).lerp(cBlue, rng() * 0.45);
        } else {
          tmp.copy(cGold).lerp(cWhite, rng() * 0.5);
        }
      }

      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      col[i * 3] = tmp.r;
      col[i * 3 + 1] = tmp.g;
      col[i * 3 + 2] = tmp.b;
      size[i] = isBulge ? 0.55 + rng() * 1.25 : 0.38 + Math.pow(rng(), 2.2) * 1.65;
      phase[i] = rng() * Math.PI * 2;
      coreFactor[i] = cf;
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    g.setAttribute("aCoreFactor", new THREE.BufferAttribute(coreFactor, 1));
    return g;
  }, [spiralCount]);

  // 3. Surrounding Deep-Space Parallax Starfield along the entire flight path
  const fieldGeom = useMemo(() => {
    let s = 86420;
    const rng = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    const pos = new Float32Array(fieldCount * 3);
    const col = new Float32Array(fieldCount * 3);
    const size = new Float32Array(fieldCount);
    const phase = new Float32Array(fieldCount);
    const coreFactor = new Float32Array(fieldCount);

    const palette = [
      new THREE.Color("#edf4ff"),
      new THREE.Color("#a8c8ff"),
      new THREE.Color("#d5b4ff"),
      new THREE.Color("#ffe3ad"),
    ];

    for (let i = 0; i < fieldCount; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 2.4 + Math.pow(rng(), 0.65) * 58.0;
      pos[i * 3] = Math.cos(ang) * rad;
      pos[i * 3 + 1] = centerY + Math.sin(ang) * rad;
      pos[i * 3 + 2] = sunCoreZ - 12 + rng() * (entryZ - sunCoreZ + 32);

      const c = palette[Math.floor(rng() * palette.length)];
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
      size[i] = 0.28 + Math.pow(rng(), 2.4) * 1.35;
      phase[i] = rng() * Math.PI * 2;
      coreFactor[i] = 0;
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    g.setAttribute("aCoreFactor", new THREE.BufferAttribute(coreFactor, 1));
    return g;
  }, [fieldCount, centerY, entryZ, sunCoreZ]);

  const starMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SPIRAL_STAR_VERTEX,
        fragmentShader: SPIRAL_STAR_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uWarmth: { value: 0 },
          uPixelRatio: { value: 1.5 },
          uOpacity: { value: 1 },
        },
      }),
    []
  );

  // 4. Fine Cosmic Dust Particles (transforming blue/lavender dust -> glowing golden sunflower particles!)
  const dustGeom = useMemo(() => {
    let s = 44556;
    const rng = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const pos = new Float32Array(dustCount * 3);
    const phase = new Float32Array(dustCount);
    const size = new Float32Array(dustCount);
    const seed = new Float32Array(dustCount);

    for (let i = 0; i < dustCount; i++) {
      const ang = rng() * Math.PI * 2;
      const rad = 0.9 + Math.pow(rng(), 0.75) * 15.5;
      pos[i * 3] = Math.cos(ang) * rad;
      pos[i * 3 + 1] = centerY + Math.sin(ang) * rad;
      pos[i * 3 + 2] = sunCoreZ - 4 + rng() * (entryZ - sunCoreZ + 4);
      phase[i] = rng() * Math.PI * 2;
      size[i] = 0.35 + rng() * 0.95;
      seed[i] = rng();
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    return g;
  }, [dustCount, centerY, entryZ, sunCoreZ]);

  const dustMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: COSMIC_DUST_VERTEX,
        fragmentShader: COSMIC_DUST_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uWarmth: { value: 0 },
          uPixelRatio: { value: 1.5 },
          uOpacity: { value: 1 },
        },
      }),
    []
  );

  // 5. Layered 3D Volumetric Nebula Clouds drifting across the cosmic corridor for rich depth parallax
  const nebulaSpecs = useMemo<NebulaSpec[]>(() => {
    let s = 77331;
    const rng = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const coolPalette = ["#3d2a7d", "#204699", "#5c3b9e", "#2d52ad", "#6b3f8f"];
    const warmPalette = ["#d98d3c", "#f2b852", "#cf7b4e", "#e8a446"];

    return Array.from({ length: nebulaCount }, (_, i) => {
      const frac = i / Math.max(1, nebulaCount - 1);
      const z = entryZ - 8 - frac * (entryZ - sunCoreZ - 6);
      const ang = i * 2.39996 + rng() * 0.4; // golden angle spacing so clouds surround the journey naturally
      const rad = 7.5 + rng() * 14.0;
      return {
        pos: [Math.cos(ang) * rad, centerY + Math.sin(ang) * rad * 0.85, z],
        scale: 18 + rng() * 22,
        rotZ: rng() * Math.PI * 2,
        coolColor: coolPalette[i % coolPalette.length],
        warmColor: warmPalette[i % warmPalette.length],
        baseOpacity: 0.16 + rng() * 0.14,
        seed: rng() * 10,
      };
    });
  }, [nebulaCount, centerY, entryZ, sunCoreZ]);

  const nebulaPlaneGeom = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const nebulaMaterials = useMemo(() => {
    const mats = nebulaSpecs.map(
      (n) =>
        new THREE.ShaderMaterial({
          vertexShader: NEBULA_CLOUD_VERTEX,
          fragmentShader: NEBULA_CLOUD_FRAGMENT,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          uniforms: {
            uTime: { value: 0 },
            uWarmth: { value: 0 },
            uOpacity: { value: n.baseOpacity },
            uCoolColor: { value: new THREE.Color(n.coolColor) },
            uWarmColor: { value: new THREE.Color(n.warmColor) },
            uSeed: { value: n.seed },
          },
        })
    );
    nebulaMatsRef.current = mats;
    return mats;
  }, [nebulaSpecs]);

  // 6. Volumetric 4-Arm Spiral Galaxy Nebula Disk (tilted identically with the 3D spiral star disk!)
  const spiralDiskMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: GOLDEN_SUN_VERTEX,
        fragmentShader: SPIRAL_DISK_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uWarmth: { value: 0 },
          uOpacity: { value: 1 },
        },
      }),
    []
  );

  // 7. Radiant Sun-Like Golden Destination Core at the heart of the spiral galaxy
  const sunCoreMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: GOLDEN_SUN_VERTEX,
        fragmentShader: GOLDEN_SUN_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uBloom: { value: 0.15 },
          uOpacity: { value: 1 },
        },
      }),
    []
  );

  useEffect(() => {
    return () => {
      skyMat.dispose();
      spiralGeom.dispose();
      fieldGeom.dispose();
      starMat.dispose();
      dustGeom.dispose();
      dustMat.dispose();
      nebulaPlaneGeom.dispose();
      nebulaMaterials.forEach((m) => m.dispose());
      spiralDiskMat.dispose();
      sunCoreMat.dispose();
    };
  }, [
    skyMat,
    spiralGeom,
    fieldGeom,
    starMat,
    dustGeom,
    dustMat,
    nebulaPlaneGeom,
    nebulaMaterials,
    spiralDiskMat,
    sunCoreMat,
  ]);

  useFrame(({ clock, gl }) => {
    const st = stateRef.current;
    if (!groupRef.current) return;
    groupRef.current.visible = st.visible && st.opacity > 0.004;
    if (!groupRef.current.visible) return;

    const t = reducedMotion ? 0 : clock.getElapsedTime();
    const dpr = gl.getPixelRatio();

    skyMat.uniforms.uTime.value = t;
    skyMat.uniforms.uWarmth.value = st.warmth;
    skyMat.uniforms.uOpacity.value = st.opacity;

    starMat.uniforms.uTime.value = t;
    starMat.uniforms.uWarmth.value = st.warmth;
    starMat.uniforms.uPixelRatio.value = dpr;
    starMat.uniforms.uOpacity.value = st.opacity;

    dustMat.uniforms.uTime.value = t;
    dustMat.uniforms.uWarmth.value = st.warmth;
    dustMat.uniforms.uPixelRatio.value = dpr;
    dustMat.uniforms.uOpacity.value = st.opacity;

    for (let i = 0; i < nebulaMaterials.length; i++) {
      const m = nebulaMaterials[i];
      m.uniforms.uTime.value = t;
      m.uniforms.uWarmth.value = st.warmth;
      m.uniforms.uOpacity.value = nebulaSpecs[i].baseOpacity * st.opacity;
    }

    // Slow majestic rotation of the spiral galaxy disk
    if (spiralGroupRef.current && !reducedMotion) {
      spiralGroupRef.current.rotation.y = t * 0.05;
    }

    spiralDiskMat.uniforms.uTime.value = t;
    spiralDiskMat.uniforms.uWarmth.value = st.warmth;
    spiralDiskMat.uniforms.uOpacity.value = st.opacity;

    // Restrained golden galactic heart during entry & spiral flight; expands into radiant sun-like destination in Stage 3!
    if (sunCoreRef.current) {
      const coreScale = 8.5 + st.coreBloom * 17.5;
      sunCoreRef.current.scale.set(coreScale, coreScale, 1);
      sunCoreMat.uniforms.uTime.value = t;
      sunCoreMat.uniforms.uBloom.value = st.coreBloom;
      sunCoreMat.uniforms.uOpacity.value = st.opacity * (0.55 + st.coreBloom * 0.45);
    }
  });

  return (
    <group ref={groupRef} name="CosmicGalaxyUniverse" visible={false}>
      {/* Deep midnight-navy & indigo cosmic sky sphere with distant purple-blue nebulae */}
      <mesh
        position={[0, centerY, 55]}
        scale={[210, 210, 210]}
        material={skyMat}
        frustumCulled={false}
        renderOrder={-8}
      >
        <sphereGeometry args={[1, 40, 28]} />
      </mesh>

      {/* Deep-space parallax stars surrounding the entire cosmic corridor */}
      <points
        geometry={fieldGeom}
        material={starMat}
        frustumCulled={false}
      />

      {/* Massive 3D tilted 4-arm Spiral Galaxy ahead (luminous nebula arms + 5,200 3D stars!) */}
      <group
        position={[0, centerY, galaxyCenterZ]}
        rotation={[1.05, -0.15, 0.28]}
      >
        <group ref={spiralGroupRef}>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            scale={[74, 74, 1]}
            material={spiralDiskMat}
            frustumCulled={false}
          >
            <planeGeometry args={[1, 1]} />
          </mesh>
          <points
            geometry={spiralGeom}
            material={starMat}
            frustumCulled={false}
          />
        </group>
      </group>

      {/* Layered 3D volumetric purple-blue -> warm-amber nebula clouds */}
      {nebulaSpecs.map((n, idx) => (
        <mesh
          key={idx}
          geometry={nebulaPlaneGeom}
          material={nebulaMaterials[idx]}
          position={n.pos}
          rotation={[0, 0, n.rotZ]}
          scale={[n.scale, n.scale, 1]}
          frustumCulled={false}
        />
      ))}

      {/* Fine blue cosmic dust transforming smoothly into glowing sunflower-gold particles */}
      <points
        geometry={dustGeom}
        material={dustMat}
        frustumCulled={false}
      />

      {/* Radiant sun-like golden destination core at the heart of the galaxy */}
      <mesh
        ref={sunCoreRef}
        position={[0, centerY, sunCoreZ]}
        material={sunCoreMat}
        frustumCulled={false}
        renderOrder={4}
      >
        <planeGeometry args={[1, 1]} />
      </mesh>
    </group>
  );
}
