"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { CAN_SCENE_CONFIG } from "@/config/canSceneConfig";

interface FizzEffectsProps {
  /** Ref storing elapsed seconds since the seal cracked (-1 = inactive) */
  burstAgeRef: React.MutableRefObject<number>;
  reducedMotion: boolean;
}

interface DropletParticle {
  vx: number;
  vy: number;
  vz: number;
  delay: number;
  life: number;
  scale: number;
  x0: number;
  z0: number;
}

interface MistPuff {
  vx: number;
  vy: number;
  vz: number;
  delay: number;
  life: number;
  baseScale: number;
  x0: number;
  z0: number;
}

/**
 * Controlled, physically believable carbonation burst & delicate cool CO2 mist
 * emerging from the dark can aperture right as the aluminium seal cracks.
 * Avoids cartoon explosions or thick opaque smoke.
 */
export function FizzEffects({ burstAgeRef, reducedMotion }: FizzEffectsProps) {
  const dropletCount = reducedMotion
    ? 28
    : CAN_SCENE_CONFIG.performance.fizzDropletCount;
  const mistCount = reducedMotion
    ? 10
    : CAN_SCENE_CONFIG.performance.mistPuffCount;

  const dropletsRef = useRef<THREE.InstancedMesh>(null);
  const mistRef = useRef<THREE.Points>(null);

  const originY = CAN_SCENE_CONFIG.can.lidY + 0.015;
  const originZ = 0.21;

  const dropletData = useMemo<DropletParticle[]>(() => {
    let s = 4123;
    const rng = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const arr: DropletParticle[] = [];
    for (let i = 0; i < dropletCount; i++) {
      const ang = rng() * Math.PI * 2;
      const spread = 0.08 + rng() * 0.28;
      arr.push({
        x0: (rng() - 0.5) * 0.11,
        z0: originZ + (rng() - 0.5) * 0.09,
        vx: Math.cos(ang) * spread,
        vy: 0.65 + rng() * 1.05,
        vz: Math.sin(ang) * spread * 0.85,
        delay: rng() * 0.45,
        life: 0.58 + rng() * 0.78,
        // Fine glistening carbonation micro-spray droplets (never big opaque spheres)
        scale: 0.0014 + rng() * 0.0034,
      });
    }
    return arr;
  }, [dropletCount]);

  const mistData = useMemo<MistPuff[]>(() => {
    let s = 9817;
    const rng = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const arr: MistPuff[] = [];
    for (let i = 0; i < mistCount; i++) {
      const ang = rng() * Math.PI * 2;
      const spread = 0.05 + rng() * 0.18;
      arr.push({
        x0: (rng() - 0.5) * 0.12,
        z0: originZ + (rng() - 0.5) * 0.1,
        vx: Math.cos(ang) * spread,
        vy: 0.28 + rng() * 0.45,
        vz: Math.sin(ang) * spread,
        delay: rng() * 0.28,
        life: 0.95 + rng() * 0.9,
        baseScale: 16 + rng() * 24,
      });
    }
    return arr;
  }, [mistCount]);

  const dropletGeom = useMemo(() => new THREE.SphereGeometry(1, 8, 8), []);
  const dropletMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#f4f8ff",
        emissive: "#a6cbff",
        emissiveIntensity: 0.35,
        roughness: 0.04,
        metalness: 0.22,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.58,
      }),
    []
  );

  const { mistGeom, mistMat } = useMemo(() => {
    const pos = new Float32Array(mistCount * 3);
    const alpha = new Float32Array(mistCount);
    const sizes = new Float32Array(mistCount);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geom.setAttribute("aAlpha", new THREE.BufferAttribute(alpha, 1));
    geom.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uPixelRatio: { value: 1.5 },
      },
      vertexShader: /* glsl */ `
        attribute float aAlpha;
        attribute float aSize;
        uniform float uPixelRatio;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = clamp((aSize * uPixelRatio * 2.2) / max(0.35, -mvPos.z), 0.0, 96.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision mediump float;
        varying float vAlpha;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5 || vAlpha <= 0.002) discard;
          float soft = pow(1.0 - d * 2.0, 2.4);
          gl_FragColor = vec4(0.86, 0.92, 1.0, soft * vAlpha * 0.32);
        }
      `,
    });
    return { mistGeom: geom, mistMat: mat };
  }, [mistCount]);

  useEffect(() => {
    return () => {
      dropletGeom.dispose();
      dropletMat.dispose();
      mistGeom.dispose();
      mistMat.dispose();
    };
  }, [dropletGeom, dropletMat, mistGeom, mistMat]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ gl }) => {
    const age = burstAgeRef.current;
    const dropMesh = dropletsRef.current;
    const mistPts = mistRef.current;

    // Hide cleanly when inactive or fully dissipated
    if (age < 0 || age > 2.6) {
      if (dropMesh && dropMesh.visible) dropMesh.visible = false;
      if (mistPts && mistPts.visible) mistPts.visible = false;
      return;
    }

    if (dropMesh) {
      dropMesh.visible = true;
      const gravity = 2.6;
      for (let i = 0; i < dropletCount; i++) {
        const p = dropletData[i];
        const t = age - p.delay;
        if (t <= 0 || t >= p.life) {
          dummy.position.set(0, -100, 0);
          dummy.scale.setScalar(0.0001);
        } else {
          const frac = t / p.life;
          // Slight aerodynamic drag on horizontal & upward velocity
          const drag = 1 - Math.exp(-t * 2.6);
          const x = p.x0 + p.vx * drag * 0.52;
          const z = p.z0 + p.vz * drag * 0.52;
          const y = originY + p.vy * t - 0.5 * gravity * t * t;
          const s = p.scale * Math.sin(frac * Math.PI);
          dummy.position.set(x, Math.max(originY - 0.02, y), z);
          dummy.scale.setScalar(Math.max(0.0001, s));
        }
        dummy.updateMatrix();
        dropMesh.setMatrixAt(i, dummy.matrix);
      }
      dropMesh.instanceMatrix.needsUpdate = true;
    }

    if (mistPts) {
      mistPts.visible = true;
      mistMat.uniforms.uPixelRatio.value = gl.getPixelRatio();
      const posAttr = mistGeom.attributes.position as THREE.BufferAttribute;
      const alphaAttr = mistGeom.attributes.aAlpha as THREE.BufferAttribute;
      const sizeAttr = mistGeom.attributes.aSize as THREE.BufferAttribute;

      for (let i = 0; i < mistCount; i++) {
        const m = mistData[i];
        const t = age - m.delay;
        if (t <= 0 || t >= m.life) {
          alphaAttr.setX(i, 0);
          sizeAttr.setX(i, 0);
        } else {
          const frac = t / m.life;
          const easeOut = 1 - Math.pow(1 - frac, 2.1);
          const x = m.x0 + m.vx * easeOut * 0.85;
          const y = originY + 0.02 + m.vy * easeOut * 0.92;
          const z = m.z0 + m.vz * easeOut * 0.85;
          posAttr.setXYZ(i, x, y, z);
          // Delicate quick rise and soft airy fade-out
          const fadeIn = Math.min(1, frac / 0.18);
          const fadeOut = Math.pow(1 - frac, 1.5);
          alphaAttr.setX(i, fadeIn * fadeOut);
          sizeAttr.setX(i, m.baseScale * (0.65 + easeOut * 1.45));
        }
      }
      posAttr.needsUpdate = true;
      alphaAttr.needsUpdate = true;
      sizeAttr.needsUpdate = true;
    }
  });

  return (
    <group name="CanFizzEffects">
      <instancedMesh
        ref={dropletsRef}
        args={[dropletGeom, dropletMat, dropletCount]}
        visible={false}
        frustumCulled={false}
      />
      <points
        ref={mistRef}
        geometry={mistGeom}
        material={mistMat}
        visible={false}
        frustumCulled={false}
      />
    </group>
  );
}
