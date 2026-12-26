"use client";

import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { InterpolatedEnvironment } from "@/scene01/EnvironmentCycle";

interface SkyDomeProps {
  envRef: React.MutableRefObject<InterpolatedEnvironment>;
}

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  varying vec3 vWorldDir;

  uniform vec3 uSkyZenith;
  uniform vec3 uSkyMid;
  uniform vec3 uSkyHorizon;
  uniform vec3 uSkyGlow;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uSunDiscOpacity;
  uniform vec3 uMoonDir;
  uniform vec3 uMoonColor;
  uniform float uMoonVisibility;
  uniform vec3 uCloudColor;
  uniform vec3 uCloudShadowColor;
  uniform vec3 uCloudRimColor;
  uniform float uCloudOpacity;
  uniform float uStarVisibility;
  uniform float uCycleProgress; // [0, 1) exact periodic loop!

  // Hash on wrapped integer lattice for exact tileable periodicity
  float hash21Periodic(vec2 p, vec2 period) {
    vec2 wp = mod(p, period);
    wp = fract(wp * vec2(123.34, 456.21));
    wp += dot(wp, wp + 45.32);
    return fract(wp.x * wp.y);
  }

  float periodicValueNoise(vec2 uv, vec2 period) {
    vec2 i = floor(uv);
    vec2 f = fract(uv);
    vec2 u = f * f * (3.0 - 2.0 * f);

    float a = hash21Periodic(i, period);
    float b = hash21Periodic(i + vec2(1.0, 0.0), period);
    float c = hash21Periodic(i + vec2(0.0, 1.0), period);
    float d = hash21Periodic(i + vec2(1.0, 1.0), period);

    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // Exact integer-periodic FBM so cloud drift over uCycleProgress in [0, 1) loops pixel-identically
  float periodicCloudFbm(vec2 uv, vec2 basePeriod) {
    float v = 0.0;
    float amp = 0.52;
    vec2 freq = vec2(1.0);
    for (int i = 0; i < 4; i++) {
      v += amp * periodicValueNoise(uv * freq, basePeriod * freq);
      freq *= 2.0;
      amp *= 0.5;
    }
    return v;
  }

  // Sparse discrete starfield on spherical grid (crisp, restrained, ~25-40 visible in portrait sky)
  float starField(vec3 dir, float progress) {
    if (dir.y < 0.05) return 0.0;
    float az = atan(dir.x, -dir.z);
    float el = asin(clamp(dir.y, -1.0, 1.0));
    vec2 grid = vec2(az * 24.0, el * 28.0);
    vec2 cell = floor(grid);
    vec2 f = fract(grid) - 0.5;

    float h1 = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
    float h2 = fract(sin(dot(cell, vec2(269.5, 183.3))) * 43758.5453);
    float h3 = fract(sin(dot(cell, vec2(419.2, 371.9))) * 43758.5453);

    // Sparse delicate stars (~16% of cells)
    if (h1 < 0.84) return 0.0;

    vec2 starOff = (vec2(h2, h3) - 0.5) * 0.6;
    float d = length(f - starOff);
    float size = mix(0.055, 0.125, fract(h1 * 19.3));
    float core = smoothstep(size, 0.0, d);
    float halo = exp(-d * 14.0) * 0.35;
    // Gentle periodic twinkle (integer cycles per 120s loop so zero jump at t=0/1)
    float twinkleFreq = floor(5.0 + h2 * 9.0);
    float twinkle = 0.7 + 0.3 * sin(progress * 6.2831853 * twinkleFreq + h3 * 6.2831853);
    float horizonFade = smoothstep(0.06, 0.24, dir.y);
    return (core * core * 1.45 + halo) * twinkle * horizonFade * (0.65 + 0.35 * h3);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float elev = clamp(dir.y, -0.2, 1.0);
    float hFactor = max(0.0, elev);

    // 1. Smooth 3-band atmospheric sky gradient
    vec3 skyCol = mix(uSkyHorizon, uSkyMid, smoothstep(0.0, 0.34, hFactor));
    skyCol = mix(skyCol, uSkyZenith, smoothstep(0.24, 0.82, hFactor));

    // Soft haze continuation slightly below horizon so terrain edge blends seamlessly
    if (elev < 0.0) {
      skyCol = mix(uSkyHorizon, uSkyHorizon * 0.85, clamp(-elev * 4.0, 0.0, 1.0));
    }

    // 2. Solar atmospheric scattering & soft painterly horizon Mie glow (never washes out pastel peach sky)
    vec3 sunDir = normalize(uSunDir);
    float sunDot = max(dot(dir, sunDir), 0.0);
    float sunAbove = smoothstep(-0.14, 0.12, sunDir.y);

    float wideGlow = pow(sunDot, 3.6) * 0.22 * sunAbove;
    float tightGlow = pow(sunDot, 24.0) * 0.30 * sunAbove;
    float horizonBelt = exp(-abs(elev - 0.03) * 9.0) * (0.22 + 0.55 * pow(sunDot, 2.0)) * sunAbove;

    skyCol += uSkyGlow * (wideGlow + horizonBelt * 0.22);
    skyCol += uSunColor * tightGlow * 0.48;

    // Physical soft sun disc (clipped cleanly at horizon line)
    if (uSunDiscOpacity > 0.001) {
      float sunAngle = acos(clamp(dot(dir, sunDir), -1.0, 1.0));
      float disc = smoothstep(0.029, 0.018, sunAngle);
      float corona = exp(-sunAngle * 18.0) * 0.38;
      float aboveHorizonMask = smoothstep(-0.008, 0.018, dir.y);
      skyCol += mix(uSunColor, vec3(1.0, 0.97, 0.90), 0.55) * (disc * 1.15 + corona) * uSunDiscOpacity * aboveHorizonMask;
    }

    // 3. Restrained poetic crescent moon & soft moonlight halo at night
    if (uMoonVisibility > 0.001) {
      vec3 moonDir = normalize(uMoonDir);
      float moonAngle = acos(clamp(dot(dir, moonDir), -1.0, 1.0));
      float moonAbove = smoothstep(0.0, 0.06, dir.y);
      float moonDisc = smoothstep(0.022, 0.0175, moonAngle);
      float moonHalo = exp(-moonAngle * 11.5) * 0.28 + exp(-moonAngle * 3.4) * 0.09;

      // Delicate luminous crescent shading across moon disc
      vec3 moonUp = vec3(0.0, 1.0, 0.0);
      vec3 moonRight = normalize(cross(moonUp, moonDir));
      vec3 moonOrthoUp = cross(moonDir, moonRight);
      vec2 mUv = vec2(dot(dir - moonDir, moonRight), dot(dir - moonDir, moonOrthoUp)) / 0.020;
      float maria = 0.9 + 0.1 * sin(mUv.x * 4.0 + 0.7) * cos(mUv.y * 3.2 - 0.4);
      float crescent = smoothstep(-0.62, 0.28, mUv.x + 0.2);
      vec3 moonSurf = uMoonColor * maria * (0.24 + 0.76 * crescent);

      skyCol += uMoonColor * moonHalo * uMoonVisibility * moonAbove;
      skyCol = mix(skyCol, moonSurf * 1.25, moonDisc * uMoonVisibility * moonAbove);
    }

    // 4. Sparse twinkling stars (only visible in blue hour / night, never behind clouds)
    float stars = 0.0;
    if (uStarVisibility > 0.001) {
      stars = starField(dir, uCycleProgress) * uStarVisibility;
    }

    // 5. Soft, painterly drifting clouds with EXACT 120s periodic wrap (zero loop jump!)
    float cloudAlpha = 0.0;
    if (dir.y > 0.015 && uCloudOpacity > 0.001) {
      vec2 proj = dir.xz / (dir.y + 0.26);
      // Period of 6.0 units; scrolling by exactly 6.0 * uCycleProgress guarantees t=0 === t=1
      vec2 period = vec2(6.0, 6.0);
      vec2 drift1 = vec2(uCycleProgress * 6.0, 0.0);
      vec2 drift2 = vec2(uCycleProgress * 12.0, 0.0);

      vec2 uv1 = proj * 0.68 + drift1 + vec2(0.8, 1.4);
      float baseShape = periodicCloudFbm(uv1, period);
      float detail = periodicCloudFbm(proj * 1.35 + drift2 + vec2(2.3, 1.7), period * 2.0);
      float density = baseShape * 0.68 + detail * 0.32;

      // Soft airy painterly clouds with clear open breathing space around the title
      float cloudMask = smoothstep(0.45, 0.74, density);
      float elevFade = smoothstep(0.02, 0.16, dir.y) * smoothstep(0.92, 0.32, dir.y);
      cloudAlpha = cloudMask * elevFade * uCloudOpacity;

      // Directional sunlight shading & warm rim highlight across clouds
      float cloudLight = smoothstep(0.38, 0.78, baseShape + sunDot * 0.22);
      vec3 cCol = mix(uCloudShadowColor, uCloudColor, cloudLight);
      float rim = pow(sunDot, 3.5) * smoothstep(0.38, 0.68, density) * (1.0 - cloudMask * 0.45) * sunAbove;
      cCol += uCloudRimColor * rim * 0.72;

      skyCol = mix(skyCol, cCol, cloudAlpha * 0.88);
    }

    // Add sparse stars attenuated gently by cloud thickness
    skyCol += vec3(0.96, 0.97, 1.0) * stars * (1.0 - cloudAlpha * 0.75);

    gl_FragColor = vec4(skyCol, 1.0);
  }
`;

export function SkyDome({ envRef }: SkyDomeProps) {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uSkyZenith: { value: new THREE.Color("#8ba7c9") },
      uSkyMid: { value: new THREE.Color("#e3b8bc") },
      uSkyHorizon: { value: new THREE.Color("#fbd6bd") },
      uSkyGlow: { value: new THREE.Color("#ffe2bc") },
      uSunDir: { value: new THREE.Vector3(-0.4, 0.2, -0.9) },
      uSunColor: { value: new THREE.Color("#ffd19e") },
      uSunDiscOpacity: { value: 0.9 },
      uMoonDir: { value: new THREE.Vector3(0.3, 0.4, -0.8) },
      uMoonColor: { value: new THREE.Color("#d5e4ff") },
      uMoonVisibility: { value: 0 },
      uCloudColor: { value: new THREE.Color("#fff1e4") },
      uCloudShadowColor: { value: new THREE.Color("#cfa3ae") },
      uCloudRimColor: { value: new THREE.Color("#ffd6a8") },
      uCloudOpacity: { value: 0.72 },
      uStarVisibility: { value: 0 },
      uCycleProgress: { value: 0 },
    }),
    []
  );

  useFrame(() => {
    const mat = matRef.current;
    if (!mat) return;
    const env = envRef.current;
    mat.uniforms.uSkyZenith.value.copy(env.skyZenith);
    mat.uniforms.uSkyMid.value.copy(env.skyMid);
    mat.uniforms.uSkyHorizon.value.copy(env.skyHorizon);
    mat.uniforms.uSkyGlow.value.copy(env.skyGlow);
    mat.uniforms.uSunDir.value.copy(env.sunDirection);
    mat.uniforms.uSunColor.value.copy(env.sunColor);
    mat.uniforms.uSunDiscOpacity.value = env.sunDiscOpacity;
    mat.uniforms.uMoonDir.value.copy(env.moonDirection);
    mat.uniforms.uMoonColor.value.copy(env.moonColor);
    mat.uniforms.uMoonVisibility.value = env.moonVisibility;
    mat.uniforms.uCloudColor.value.copy(env.cloudColor);
    mat.uniforms.uCloudShadowColor.value.copy(env.cloudShadowColor);
    mat.uniforms.uCloudRimColor.value.copy(env.cloudRimColor);
    mat.uniforms.uCloudOpacity.value = env.cloudOpacity;
    mat.uniforms.uStarVisibility.value = env.starVisibility;
    mat.uniforms.uCycleProgress.value = env.progress;
  });

  return (
    <mesh name="SkyDome" scale={[140, 140, 140]} frustumCulled={false} renderOrder={-10}>
      <sphereGeometry args={[1, 48, 32]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={SKY_VERTEX_SHADER}
        fragmentShader={SKY_FRAGMENT_SHADER}
        uniforms={uniforms}
        side={THREE.BackSide}
        depthWrite={false}
        fog={false}
      />
    </mesh>
  );
}
