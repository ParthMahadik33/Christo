"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { InterpolatedEnvironment } from "@/scene01/EnvironmentCycle";
import { createSeededRandom, getTerrainHeight } from "@/scene01/terrainMath";

interface AtmosphereProps {
  envRef: React.MutableRefObject<InterpolatedEnvironment>;
  pollenCount: number;
  fireflyCount: number;
  reducedMotion: boolean;
}

const PARTICLE_VERTEX = /* glsl */ `
  attribute vec3 aOrbitFreq;
  attribute vec3 aOrbitAmp;
  attribute float aPhase;
  attribute float aSize;

  uniform float uCycleProgress;
  uniform float uMotionScale;
  uniform float uPixelRatio;

  varying float vPulse;

  void main() {
    float angle = uCycleProgress * 6.2831853;
    vec3 offset = vec3(
      sin(angle * aOrbitFreq.x + aPhase) * aOrbitAmp.x,
      sin(angle * aOrbitFreq.y + aPhase * 1.37) * aOrbitAmp.y,
      cos(angle * aOrbitFreq.z + aPhase * 0.83) * aOrbitAmp.z
    ) * uMotionScale;

    vec3 p = position + offset;
    vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPos;

    // Gentle periodic glow pulse (integer multiple of 2*PI over the 120s cycle -> zero jump at reset)
    float pulseFreq = max(4.0, floor(aOrbitFreq.x * 2.5));
    vPulse = 0.55 + 0.45 * sin(angle * pulseFreq + aPhase * 2.1);

    gl_PointSize = clamp((aSize * uPixelRatio * 18.0) / max(1.0, -mvPos.z), 1.5, 22.0);
  }
`;

const PARTICLE_FRAGMENT = /* glsl */ `
  precision mediump float;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vPulse;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float glow = pow(1.0 - d * 2.0, 2.2);
    gl_FragColor = vec4(uColor, glow * uOpacity * vPulse);
  }
`;

function buildParticleGeometry(
  count: number,
  seed: number,
  opts: {
    zMin: number;
    zMax: number;
    xSpan: number;
    yAboveGroundMin: number;
    yAboveGroundMax: number;
    sizeRange: [number, number];
    ampRange: [number, number];
  }
): THREE.BufferGeometry {
  const rng = createSeededRandom(seed);
  const positions = new Float32Array(count * 3);
  const orbitFreq = new Float32Array(count * 3);
  const orbitAmp = new Float32Array(count * 3);
  const phase = new Float32Array(count);
  const size = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const z = opts.zMin + rng() * (opts.zMax - opts.zMin);
    const x = (rng() - 0.5) * 2 * opts.xSpan;
    const gY = getTerrainHeight(x, z);
    const y = gY + opts.yAboveGroundMin + rng() * (opts.yAboveGroundMax - opts.yAboveGroundMin);

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    // Integer orbit frequencies per 120s loop so particles return seamlessly to exact start coordinates
    orbitFreq[i * 3] = Math.floor(2 + rng() * 4);
    orbitFreq[i * 3 + 1] = Math.floor(3 + rng() * 5);
    orbitFreq[i * 3 + 2] = Math.floor(2 + rng() * 4);

    const amp = opts.ampRange[0] + rng() * (opts.ampRange[1] - opts.ampRange[0]);
    orbitAmp[i * 3] = amp;
    orbitAmp[i * 3 + 1] = amp * 0.55;
    orbitAmp[i * 3 + 2] = amp * 0.8;

    phase[i] = rng() * Math.PI * 2;
    size[i] = opts.sizeRange[0] + rng() * (opts.sizeRange[1] - opts.sizeRange[0]);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geom.setAttribute("aOrbitFreq", new THREE.BufferAttribute(orbitFreq, 3));
  geom.setAttribute("aOrbitAmp", new THREE.BufferAttribute(orbitAmp, 3));
  geom.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
  geom.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
  return geom;
}

/**
 * Restrained atmospheric accents:
 * - Warm sunlit pollen motes drifting softly during dawn/day/golden hour.
 * - Sparse warm fireflies glowing subtly low in the sunflower field at night (never behind the title).
 */
export function Atmosphere({
  envRef,
  pollenCount,
  fireflyCount,
  reducedMotion,
}: AtmosphereProps) {
  const pollenMatRef = useRef<THREE.ShaderMaterial>(null);
  const fireflyMatRef = useRef<THREE.ShaderMaterial>(null);

  const pollenGeom = useMemo(
    () =>
      buildParticleGeometry(Math.max(1, pollenCount), 5150, {
        zMin: -14,
        zMax: 4.5,
        xSpan: 6.5,
        yAboveGroundMin: 0.55,
        yAboveGroundMax: 2.3,
        sizeRange: [0.45, 0.95],
        ampRange: [0.22, 0.52],
      }),
    [pollenCount]
  );

  // Fireflies strictly low within the sunflower field canopy (0.65..1.75m above ground)
  const fireflyGeom = useMemo(
    () =>
      buildParticleGeometry(Math.max(1, fireflyCount), 8080, {
        zMin: -14,
        zMax: 4.2,
        xSpan: 5.5,
        yAboveGroundMin: 0.65,
        yAboveGroundMax: 1.75,
        sizeRange: [1.3, 2.35],
        ampRange: [0.22, 0.58],
      }),
    [fireflyCount]
  );

  const pollenUniforms = useMemo(
    () => ({
      uCycleProgress: { value: 0 },
      uMotionScale: { value: 1 },
      uPixelRatio: { value: 1.25 },
      uColor: { value: new THREE.Color("#fff1c4") },
      uOpacity: { value: 0.32 },
    }),
    []
  );

  const fireflyUniforms = useMemo(
    () => ({
      uCycleProgress: { value: 0 },
      uMotionScale: { value: 1 },
      uPixelRatio: { value: 1.25 },
      uColor: { value: new THREE.Color("#f7e07c") },
      uOpacity: { value: 0 },
    }),
    []
  );

  useEffect(() => {
    return () => {
      pollenGeom.dispose();
      fireflyGeom.dispose();
    };
  }, [pollenGeom, fireflyGeom]);

  useFrame(({ gl }) => {
    const env = envRef.current;
    const dpr = gl.getPixelRatio();
    const mScale = reducedMotion ? 0.2 : 1.0;

    if (pollenMatRef.current) {
      pollenMatRef.current.uniforms.uCycleProgress.value = env.progress;
      pollenMatRef.current.uniforms.uMotionScale.value = mScale;
      pollenMatRef.current.uniforms.uPixelRatio.value = dpr;
      pollenMatRef.current.uniforms.uOpacity.value = env.pollenVisibility * 0.38;
    }
    if (fireflyMatRef.current) {
      fireflyMatRef.current.uniforms.uCycleProgress.value = env.progress;
      fireflyMatRef.current.uniforms.uMotionScale.value = mScale;
      fireflyMatRef.current.uniforms.uPixelRatio.value = dpr;
      fireflyMatRef.current.uniforms.uOpacity.value = env.fireflyVisibility * 0.92;
    }
  });

  return (
    <group name="AtmosphereGroup">
      {pollenCount > 0 && (
        <points geometry={pollenGeom} frustumCulled={false}>
          <shaderMaterial
            ref={pollenMatRef}
            vertexShader={PARTICLE_VERTEX}
            fragmentShader={PARTICLE_FRAGMENT}
            uniforms={pollenUniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </points>
      )}

      {fireflyCount > 0 && (
        <points geometry={fireflyGeom} frustumCulled={false}>
          <shaderMaterial
            ref={fireflyMatRef}
            vertexShader={PARTICLE_VERTEX}
            fragmentShader={PARTICLE_FRAGMENT}
            uniforms={fireflyUniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </points>
      )}
    </group>
  );
}
