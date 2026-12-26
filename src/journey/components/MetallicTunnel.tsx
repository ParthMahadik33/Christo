"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { JOURNEY_CONFIG } from "@/journey/journeyConfig";

export interface TunnelAnimState {
  visible: boolean;
  /** 0 = cool cobalt & silver metallic, 1 = radiant warm champagne & sunflower gold */
  warmth: number;
  /** 0 = hidden/dim exit, 1 = luminous golden volumetric exit portal */
  portalGlow: number;
  /** 0 = opaque golden veil hiding sunflowers, 1 = crystal-clear open circular window into sunflower universe */
  portalReveal: number;
  /** 0..1 forward travel acceleration streak intensity */
  streakIntensity: number;
  /** 0..1 overall tunnel opacity (fades cleanly to 0 right as camera exits into meadow) */
  opacity: number;
  /** -1 = inactive, >=0 = elapsed seconds of the Shot 04 exit golden particle bloom */
  exitBurstAge: number;
}

interface MetallicTunnelProps {
  stateRef: React.MutableRefObject<TunnelAnimState>;
  particleCount: number;
  reducedMotion: boolean;
}

const TUNNEL_SHELL_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

/**
 * Sculptural fluted brushed-silver & deep cobalt-blue reflective metallic tunnel shader.
 * Smoothly transitions from cool cobalt-silver into warm champagne & dawn gold along both
 * time (uWarmth) and spatial vanishing-point depth toward the golden circular exit.
 */
const TUNNEL_SHELL_FRAGMENT = /* glsl */ `
  precision highp float;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  uniform float uTime;
  uniform float uWarmth;
  uniform float uPortalGlow;
  uniform float uOpacity;
  uniform float uZStart;
  uniform float uZExit;

  void main() {
    // Normalized depth along tunnel: 0 at entry (zStart), 1 at golden circular exit (zExit)
    float depth = clamp((uZStart - vWorldPos.z) / max(1.0, uZStart - uZExit), 0.0, 1.0);

    // Sculptural architectural fluting (18 smooth concave metallic channels) + subtle circular coffers
    float angle = vUv.x * 6.2831853;
    float flute = cos(angle * 18.0) * 0.5 + 0.5;
    float fineBrush = sin(vWorldPos.z * 28.0 + angle * 4.0) * 0.5 + 0.5;
    float coffer = smoothstep(0.06, 0.22, abs(fract(vWorldPos.z * 0.48) - 0.5));

    // View-dependent grazing metallic Fresnel sheen
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 norm = normalize(-vWorldNormal);
    float ndotv = clamp(abs(dot(norm, viewDir)), 0.0, 1.0);
    float fresnel = pow(1.0 - ndotv, 2.4);

    // Base palette: cool brushed silver & deep cobalt blue -> warm champagne & golden sunlight
    vec3 coolDark = vec3(0.03, 0.08, 0.22);
    vec3 coolCobalt = vec3(0.09, 0.22, 0.52);
    vec3 coolSilver = vec3(0.76, 0.84, 0.96);

    vec3 warmDark = vec3(0.18, 0.12, 0.08);
    vec3 warmAmber = vec3(0.68, 0.46, 0.22);
    vec3 warmGold = vec3(1.0, 0.87, 0.56);

    // Spatial + temporal warmth blend (exit always radiates warm golden glow in the distance!)
    float localWarmth = clamp(uWarmth * 0.82 + pow(depth, 2.1) * (0.45 + uPortalGlow * 0.55), 0.0, 1.0);

    vec3 baseShadow = mix(coolDark, warmDark, localWarmth);
    vec3 baseMid = mix(coolCobalt, warmAmber, localWarmth);
    vec3 baseSpec = mix(coolSilver, warmGold, localWarmth);

    // Alternating brushed silver and cobalt-blue architectural panels echoing the Red Bull metallic language
    float panelBand = smoothstep(0.35, 0.65, sin(angle * 4.0 + depth * 1.2) * 0.5 + 0.5);
    vec3 metalAlbedo = mix(baseMid, baseSpec * 0.72, panelBand * 0.62);
    metalAlbedo *= (0.72 + 0.28 * flute) * (0.82 + 0.18 * coffer) * (0.94 + 0.06 * fineBrush);

    // Anisotropic grazing reflection strips running toward the vanishing point
    float rimHighlight = pow(flute, 3.0) * (0.28 + 0.72 * fresnel);
    vec3 col = mix(baseShadow, metalAlbedo, 0.55 + 0.45 * coffer);
    col += baseSpec * rimHighlight * (0.55 + 0.35 * sin(vWorldPos.z * 0.35 - uTime * 1.4));

    // Distant golden sunrise bounce reflecting off the curved metallic floor & ceiling near the exit
    float exitBounce = pow(depth, 2.6) * (0.42 + uPortalGlow * 0.95);
    col += vec3(1.0, 0.82, 0.46) * exitBounce * (0.45 + 0.55 * fresnel);

    // Smooth atmospheric depth fade right at the exit rim so it melds into daylight seamlessly
    float exitRimFade = 1.0 - smoothstep(0.95, 1.0, depth) * 0.35;
    gl_FragColor = vec4(col, uOpacity * exitRimFade);
  }
`;

const PORTAL_IRIS_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Circular golden volumetric exit portal at z = zExit:
 * - uReveal = 0: Soft organic volumetric golden sunlight haze (zero pinwheel spokes) hiding destination prematurely.
 * - uReveal = 0..1: Smoothly clears from the center outward into a breathtaking circular window framing
 *   the real swaying 3D Sunflower Universe surrounded by a glowing warm golden halo rim!
 */
const PORTAL_IRIS_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform float uPortalGlow;
  uniform float uReveal;
  uniform float uOpacity;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float softNoise(vec2 uv) {
    vec2 i = floor(uv);
    vec2 f = fract(uv);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    // Soft organic atmospheric sunlight mist (NO geometric pinwheel spokes)
    float mist = softNoise(p * 2.6 + vec2(uTime * 0.14, -uTime * 0.1)) * 0.65
               + softNoise(p * 5.2 - vec2(uTime * 0.18, uTime * 0.12)) * 0.35;

    // Warm dawn-gold volumetric palette
    vec3 coreLight = vec3(1.0, 0.94, 0.78);
    vec3 midGold = vec3(0.99, 0.78, 0.42);
    vec3 outerHalo = vec3(0.92, 0.62, 0.36);

    vec3 col = mix(coreLight, midGold, smoothstep(0.0, 0.68, r));
    col = mix(col, outerHalo, smoothstep(0.58, 1.0, r));
    col *= (0.86 + 0.24 * mist) * (0.85 + 0.32 * uPortalGlow);

    // Smooth atmospheric iris opening from center outward during Shot 04 (100% opaque golden core at uReveal=0 -> crystal-clear circular window into Sunflower Universe!)
    float openRadius = mix(-0.26, 1.28, uReveal);
    float centerVeil = smoothstep(openRadius - 0.22, openRadius + 0.22, r);
    // Warm golden atmospheric rim halo lingering softly around the circular portal edge
    float rimHalo = exp(-pow((r - 0.90) / 0.13, 2.0)) * (1.0 - smoothstep(0.82, 1.0, uReveal)) * 0.78;
    float alpha = clamp(max(centerVeil, rimHalo), 0.0, 1.0) * uOpacity;

    // Soft feather right at the outer circular frame
    alpha *= smoothstep(1.0, 0.91, r);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const PARTICLE_VERTEX = /* glsl */ `
  attribute float aPhase;
  attribute float aSize;
  attribute float aSeed;

  uniform float uTime;
  uniform float uWarmth;
  uniform float uPixelRatio;

  varying float vWarmFactor;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    // Gentle organic floating & subtle helical drift along the tunnel corridor
    float swirl = uTime * (0.45 + aSeed * 0.35) + aPhase;
    p.x += sin(swirl) * (0.18 + uWarmth * 0.14);
    p.y += cos(swirl * 0.85 + aPhase) * (0.16 + uWarmth * 0.12);
    // Subtle forward stream drift in Z
    p.z += sin(uTime * 0.3 + aPhase) * 0.35;

    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float dist = -mvPos.z;
    // Fade smoothly near camera clipping plane & far distance
    float nearFade = smoothstep(0.6, 2.8, dist);
    float farFade = 1.0 - smoothstep(26.0, 44.0, dist);
    float twinkle = 0.65 + 0.35 * sin(uTime * (2.2 + aSeed * 2.0) + aPhase * 3.0);

    vAlpha = nearFade * farFade * twinkle;
    // Particles closer to exit warm slightly earlier for organic gradient transformation!
    float spatialWarm = smoothstep(38.0, 11.0, p.z);
    vWarmFactor = clamp(uWarmth * 0.85 + spatialWarm * 0.35, 0.0, 1.0);

    gl_PointSize = clamp((aSize * uPixelRatio * 42.0) / max(0.8, dist), 2.0, 32.0);
  }
`;

const PARTICLE_FRAGMENT = /* glsl */ `
  precision mediump float;
  uniform float uOpacity;
  varying float vWarmFactor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    float core = pow(1.0 - d * 2.0, 1.8);
    // Transform smoothly: silver-blue carbonation -> warm champagne -> luminous sunflower gold
    vec3 silverBlue = vec3(0.72, 0.87, 1.0);
    vec3 champagne = vec3(0.98, 0.89, 0.72);
    vec3 sunflowerGold = vec3(1.0, 0.82, 0.28);

    vec3 col = mix(silverBlue, champagne, smoothstep(0.0, 0.55, vWarmFactor));
    col = mix(col, sunflowerGold, smoothstep(0.45, 1.0, vWarmFactor));

    gl_FragColor = vec4(col, core * vAlpha * uOpacity);
  }
`;

/**
 * Procedural surreal metallic-to-golden architectural tunnel connecting the opened Red Bull can
 * directly into the existing Sunflower Universe at z = 8.35 -> 6.45.
 */
export function MetallicTunnel({
  stateRef,
  particleCount,
  reducedMotion,
}: MetallicTunnelProps) {
  const groupRef = useRef<THREE.Group>(null);
  const archesRef = useRef<THREE.InstancedMesh>(null);
  const streaksRef = useRef<THREE.InstancedMesh>(null);
  const burstRef = useRef<THREE.InstancedMesh>(null);
  const tunnelLightRef = useRef<THREE.PointLight>(null);
  const portalLightRef = useRef<THREE.PointLight>(null);

  const { centerY, radius, zStart, zExit, archCount, streakCount, exitBurstCount } =
    JOURNEY_CONFIG.tunnel;
  const length = zStart - zExit;
  const midZ = (zStart + zExit) * 0.5;

  // 1. Sculptural cylindrical tunnel shell aligned along Z
  const shellGeom = useMemo(() => {
    const geom = new THREE.CylinderGeometry(radius, radius, length, 64, 32, true);
    geom.rotateX(Math.PI / 2);
    return geom;
  }, [radius, length]);

  const shellMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: TUNNEL_SHELL_VERTEX,
        fragmentShader: TUNNEL_SHELL_FRAGMENT,
        side: THREE.BackSide,
        transparent: true,
        depthWrite: true,
        uniforms: {
          uTime: { value: 0 },
          uWarmth: { value: 0 },
          uPortalGlow: { value: 0.2 },
          uOpacity: { value: 1 },
          uZStart: { value: zStart },
          uZExit: { value: zExit },
        },
      }),
    [zStart, zExit]
  );

  // 2. Sculptural repeating architectural metallic circular ribs (InstancedMesh)
  const archGeom = useMemo(() => {
    const geom = new THREE.TorusGeometry(radius - 0.08, 0.14, 14, 64);
    // Elongate depth slightly for monumental brushed-metal arch thickness
    geom.scale(1, 1, 1.55);
    return geom;
  }, [radius]);

  const archMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#6b88bd",
        emissive: new THREE.Color("#162c63"),
        emissiveIntensity: 0.35,
        metalness: 0.92,
        roughness: 0.24,
        transparent: true,
        opacity: 1,
      }),
    []
  );

  // 3. Subtle longitudinal metallic/golden light streaks along the tunnel flutes
  const streakGeom = useMemo(() => new THREE.PlaneGeometry(0.055, 4.2), []);
  const streakMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#9ec2ff",
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    []
  );

  // 4. Circular Volumetric Golden Exit Portal Iris at z = zExit
  const irisGeom = useMemo(() => new THREE.CircleGeometry(radius * 1.02, 64), [radius]);
  const irisMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: PORTAL_IRIS_VERTEX,
        fragmentShader: PORTAL_IRIS_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uPortalGlow: { value: 0.25 },
          uReveal: { value: 0 },
          uOpacity: { value: 1 },
        },
      }),
    []
  );

  // Outer sculpted golden bevel frame right around the circular exit aperture
  const exitFrameGeom = useMemo(
    () => new THREE.TorusGeometry(radius - 0.04, 0.22, 18, 72),
    [radius]
  );
  const exitFrameMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#f2d29b",
        emissive: new THREE.Color("#ffbe55"),
        emissiveIntensity: 0.65,
        metalness: 0.88,
        roughness: 0.2,
        transparent: true,
        opacity: 1,
      }),
    []
  );

  // 5. Transforming Silver-Blue Carbonation -> Warm Champagne -> Sunflower-Gold Particles
  const particleGeom = useMemo(() => {
    let s = 24681;
    const rng = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const pos = new Float32Array(particleCount * 3);
    const phase = new Float32Array(particleCount);
    const size = new Float32Array(particleCount);
    const seed = new Float32Array(particleCount);

    for (let i = 0; i < particleCount; i++) {
      const ang = rng() * Math.PI * 2;
      // Leave a subtle clear central sightline while filling mid & outer volume richly
      const rad = 0.55 + Math.pow(rng(), 0.72) * (radius - 0.85);
      pos[i * 3] = Math.cos(ang) * rad;
      pos[i * 3 + 1] = centerY + Math.sin(ang) * rad;
      pos[i * 3 + 2] = zExit - 1.5 + rng() * (zStart - zExit + 1.0);
      phase[i] = rng() * Math.PI * 2;
      size[i] = 0.45 + rng() * 1.15;
      seed[i] = rng();
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    return g;
  }, [particleCount, radius, centerY, zStart, zExit]);

  const particleMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: PARTICLE_VERTEX,
        fragmentShader: PARTICLE_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uWarmth: { value: 0 },
          uPixelRatio: { value: 1.5 },
          uOpacity: { value: 0.9 },
        },
      }),
    []
  );

  // 6. Controlled 3D Sunflower-Gold Particle Burst blooming outward at the Portal Exit (Shot 04)
  const burstGeom = useMemo(() => new THREE.OctahedronGeometry(1, 1), []);
  const burstMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#ffd354",
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  const burstParticles = useMemo(() => {
    let s = 55123;
    const rng = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    return Array.from({ length: exitBurstCount }, () => {
      const ang = rng() * Math.PI * 2;
      const r0 = 0.35 + rng() * 2.2;
      return {
        x0: Math.cos(ang) * r0,
        y0: centerY + Math.sin(ang) * r0,
        z0: zExit + (rng() - 0.5) * 2.0,
        vx: Math.cos(ang) * (0.65 + rng() * 1.45),
        vy: Math.sin(ang) * (0.55 + rng() * 1.3) + 0.2,
        vz: -(1.4 + rng() * 2.6), // glides forward into the meadow ahead of camera
        scale: 0.018 + rng() * 0.036,
        delay: rng() * 0.45,
        life: 1.35 + rng() * 1.15,
      };
    });
  }, [exitBurstCount, centerY, zExit]);

  // Populate static architectural rib arches & light streak transforms once
  useEffect(() => {
    const dummy = new THREE.Object3D();

    if (archesRef.current) {
      for (let i = 0; i < archCount; i++) {
        const frac = i / Math.max(1, archCount - 1);
        const z = zStart - 1.4 - frac * (length - 2.6);
        // Subtle rhythmic architectural cadence (alternating major & minor structural ribs)
        const isMajor = i % 3 === 0;
        dummy.position.set(0, centerY, z);
        dummy.rotation.set(0, 0, i * 0.14);
        dummy.scale.set(
          isMajor ? 0.975 : 1.0,
          isMajor ? 0.975 : 1.0,
          isMajor ? 1.35 : 0.85
        );
        dummy.updateMatrix();
        archesRef.current.setMatrixAt(i, dummy.matrix);
      }
      archesRef.current.instanceMatrix.needsUpdate = true;
    }

    if (streaksRef.current) {
      let s = 9182;
      const rng = () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
      };
      for (let i = 0; i < streakCount; i++) {
        const ang = (i / streakCount) * Math.PI * 2 + (rng() - 0.5) * 0.12;
        const r = radius - 0.34 - rng() * 0.25;
        const z = zExit + 2.5 + rng() * (length - 5.0);
        dummy.position.set(Math.cos(ang) * r, centerY + Math.sin(ang) * r, z);
        // Align ribbon plane along tunnel Z axis facing inward
        dummy.rotation.set(Math.PI / 2, 0, ang + Math.PI / 2);
        dummy.scale.set(0.8 + rng() * 0.9, 0.75 + rng() * 1.45, 1);
        dummy.updateMatrix();
        streaksRef.current.setMatrixAt(i, dummy.matrix);
      }
      streaksRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [archCount, streakCount, radius, centerY, zStart, zExit, length]);

  useEffect(() => {
    return () => {
      shellGeom.dispose();
      shellMat.dispose();
      archGeom.dispose();
      archMat.dispose();
      streakGeom.dispose();
      streakMat.dispose();
      irisGeom.dispose();
      irisMat.dispose();
      exitFrameGeom.dispose();
      exitFrameMat.dispose();
      particleGeom.dispose();
      particleMat.dispose();
      burstGeom.dispose();
      burstMat.dispose();
    };
  }, [
    shellGeom,
    shellMat,
    archGeom,
    archMat,
    streakGeom,
    streakMat,
    irisGeom,
    irisMat,
    exitFrameGeom,
    exitFrameMat,
    particleGeom,
    particleMat,
    burstGeom,
    burstMat,
  ]);

  const coolArchCol = useMemo(() => new THREE.Color("#7392c9"), []);
  const warmArchCol = useMemo(() => new THREE.Color("#e8c07a"), []);
  const coolArchEmissive = useMemo(() => new THREE.Color("#162c63"), []);
  const warmArchEmissive = useMemo(() => new THREE.Color("#7c4e18"), []);
  const coolStreakCol = useMemo(() => new THREE.Color("#9ec4ff"), []);
  const warmStreakCol = useMemo(() => new THREE.Color("#ffdd8a"), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ clock, gl, camera }) => {
    const st = stateRef.current;
    if (!groupRef.current) return;
    groupRef.current.visible = st.visible && st.opacity > 0.005;
    if (!groupRef.current.visible) return;

    const t = reducedMotion ? 0 : clock.getElapsedTime();

    // Update tunnel shell shader
    shellMat.uniforms.uTime.value = t;
    shellMat.uniforms.uWarmth.value = st.warmth;
    shellMat.uniforms.uPortalGlow.value = st.portalGlow;
    shellMat.uniforms.uOpacity.value = st.opacity;

    // Smoothly warm architectural metallic ribs from cobalt-silver to champagne-gold
    archMat.color.copy(coolArchCol).lerp(warmArchCol, st.warmth);
    archMat.emissive.copy(coolArchEmissive).lerp(warmArchEmissive, st.warmth);
    archMat.emissiveIntensity = 0.32 + st.warmth * 0.45;
    archMat.opacity = st.opacity;

    // Subtle light streaks brighten slightly during Shot 03 acceleration
    streakMat.color.copy(coolStreakCol).lerp(warmStreakCol, st.warmth);
    streakMat.opacity = st.streakIntensity * 0.28 * st.opacity;

    // Golden portal exit iris & circular frame
    irisMat.uniforms.uTime.value = t;
    irisMat.uniforms.uPortalGlow.value = st.portalGlow;
    irisMat.uniforms.uReveal.value = st.portalReveal;
    irisMat.uniforms.uOpacity.value = st.opacity;
    exitFrameMat.emissiveIntensity = 0.4 + st.portalGlow * 1.1;
    exitFrameMat.opacity = st.opacity;

    // Traveling light following camera smoothly through the tunnel; attenuates as portal opens so sunflowers stay true dawn-lit!
    const tunnelLightMask = st.opacity * (1.0 - st.portalReveal * 0.88);
    if (tunnelLightRef.current) {
      tunnelLightRef.current.position.set(0, centerY + 0.4, camera.position.z - 4.5);
      tunnelLightRef.current.color.copy(coolStreakCol).lerp(warmStreakCol, st.warmth);
      tunnelLightRef.current.intensity = (14 + st.warmth * 10) * tunnelLightMask;
    }
    if (portalLightRef.current) {
      portalLightRef.current.intensity = (14 + st.portalGlow * 24) * tunnelLightMask;
    }

    // Transforming carbonation -> golden particles
    particleMat.uniforms.uTime.value = t;
    particleMat.uniforms.uWarmth.value = st.warmth;
    particleMat.uniforms.uPixelRatio.value = gl.getPixelRatio();
    particleMat.uniforms.uOpacity.value = 0.88 * st.opacity;

    // Controlled Shot 04 exit golden particle burst
    if (burstRef.current) {
      const age = st.exitBurstAge;
      if (age < 0 || age > 3.2) {
        burstRef.current.visible = false;
      } else {
        burstRef.current.visible = true;
        for (let i = 0; i < exitBurstCount; i++) {
          const p = burstParticles[i];
          const dt = age - p.delay;
          if (dt <= 0 || dt >= p.life) {
            dummy.position.set(0, -100, 0);
            dummy.scale.setScalar(0.0001);
          } else {
            const frac = dt / p.life;
            const ease = 1 - Math.pow(1 - frac, 2.2);
            dummy.position.set(
              p.x0 + p.vx * ease * 1.4,
              p.y0 + p.vy * ease * 1.2,
              p.z0 + p.vz * ease * 1.8
            );
            dummy.rotation.set(dt * 1.2, dt * 1.6, 0);
            const s = p.scale * Math.sin(frac * Math.PI);
            dummy.scale.setScalar(Math.max(0.0001, s));
          }
          dummy.updateMatrix();
          burstRef.current.setMatrixAt(i, dummy.matrix);
        }
        burstRef.current.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <group ref={groupRef} name="MetallicTunnelUniverse" visible={false}>
      {/* Fluted brushed silver & cobalt-blue reflective metallic shell */}
      <mesh
        geometry={shellGeom}
        material={shellMat}
        position={[0, centerY, midZ]}
        frustumCulled={false}
      />

      {/* 22 repeating bevelled architectural circular ribs */}
      <instancedMesh
        ref={archesRef}
        args={[archGeom, archMat, archCount]}
        frustumCulled={false}
      />

      {/* Restrained longitudinal light streaks */}
      <instancedMesh
        ref={streaksRef}
        args={[streakGeom, streakMat, streakCount]}
        frustumCulled={false}
      />

      {/* Sculpted circular golden exit rim & volumetric golden iris */}
      <mesh
        geometry={exitFrameGeom}
        material={exitFrameMat}
        position={[0, centerY, zExit + 0.05]}
      />
      <mesh
        geometry={irisGeom}
        material={irisMat}
        position={[0, centerY, zExit]}
        renderOrder={6}
      />

      {/* Transforming silver-blue carbonation -> warm champagne -> sunflower-gold particles */}
      <points
        geometry={particleGeom}
        material={particleMat}
        frustumCulled={false}
      />

      {/* Shot 04 controlled 3D sunflower-gold particle burst at portal exit */}
      <instancedMesh
        ref={burstRef}
        args={[burstGeom, burstMat, exitBurstCount]}
        visible={false}
        frustumCulled={false}
      />

      {/* Moving tunnel sculptural rim light + distant golden exit glow */}
      <pointLight
        ref={tunnelLightRef}
        position={[0, centerY, 36]}
        intensity={16}
        distance={26}
        decay={1.8}
        color="#9ec4ff"
      />
      <pointLight
        ref={portalLightRef}
        position={[0, centerY, zExit + 2.2]}
        intensity={18}
        distance={14}
        decay={2.0}
        color="#ffd478"
      />
    </group>
  );
}
