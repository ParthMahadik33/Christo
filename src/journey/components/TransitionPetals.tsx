"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { JOURNEY_CONFIG } from "@/journey/journeyConfig";

interface TransitionPetalsProps {
  /** Elapsed seconds since the golden reveal petal sweep started (-1 = inactive) */
  sweepAgeRef: React.MutableRefObject<number>;
  reducedMotion: boolean;
}

interface PetalFlight {
  x0: number;
  y0: number;
  z0: number;
  vx: number;
  vy: number;
  vz: number;
  rotSpeedX: number;
  rotSpeedY: number;
  rotSpeedZ: number;
  phase: number;
  scale: number;
  delay: number;
  life: number;
}

/**
 * Builds a single realistic curved, cupped, tapered 3D sunflower ray petal
 * matching the botanical proportions of the existing Sunflower Universe.
 */
function buildSingleCurvedPetalGeometry(): THREE.BufferGeometry {
  const segsL = 7;
  const segsW = 4;
  const length = 0.28;
  const maxWidth = 0.105;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segsL; i++) {
    const v = i / segsL;
    let halfW: number;
    if (v < 0.18) {
      halfW = (0.34 + 0.66 * Math.sin((v / 0.18) * (Math.PI * 0.5))) * 0.45 * maxWidth;
    } else {
      const tb = (v - 0.18) / 0.82;
      halfW = Math.pow(Math.sin((1 - tb * 0.96) * Math.PI * 0.5), 0.72) * 0.5 * maxWidth;
      halfW *= 0.85 + 0.25 * Math.sin(tb * Math.PI);
    }

    const y = (v - 0.5) * length;
    const zArch = Math.sin(v * Math.PI * 0.8) * 0.032 - Math.pow(v, 2.1) * 0.024;

    for (let j = 0; j <= segsW; j++) {
      const u = j / segsW;
      const us = (u - 0.5) * 2.0;
      const cupZ = (us * us - 0.4) * 0.015 * Math.sin(v * Math.PI);
      positions.push(us * halfW, y, zArch + cupZ);
      uvs.push(u, v);
    }
  }

  const stride = segsW + 1;
  for (let i = 0; i < segsL; i++) {
    for (let j = 0; j < segsW; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * A few realistic curved 3D sunflower petals (reusing our existing botanical petal PBR textures)
 * sweeping gracefully across the camera as the golden cosmic light dissolves into the Sunflower Universe.
 */
export function TransitionPetals({
  sweepAgeRef,
  reducedMotion,
}: TransitionPetalsProps) {
  const count = reducedMotion ? 6 : JOURNEY_CONFIG.galaxy.transitionPetalCount;
  const instRef = useRef<THREE.InstancedMesh>(null);

  const [petalAlbedo, petalNormal, petalRough] = useTexture([
    "/assets/textures/sunflower/petal_albedo.png",
    "/assets/textures/sunflower/petal_normal.png",
    "/assets/textures/sunflower/petal_roughness.png",
  ]);

  useEffect(() => {
    petalAlbedo.colorSpace = THREE.SRGBColorSpace;
    petalAlbedo.needsUpdate = true;
  }, [petalAlbedo]);

  const geometry = useMemo(() => buildSingleCurvedPetalGeometry(), []);
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: petalAlbedo,
        normalMap: petalNormal,
        normalScale: new THREE.Vector2(0.7, 0.7),
        roughnessMap: petalRough,
        roughness: 0.52,
        emissive: new THREE.Color("#ffb636"),
        emissiveIntensity: 0.32,
        side: THREE.DoubleSide,
      }),
    [petalAlbedo, petalNormal, petalRough]
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  const flights = useMemo<PetalFlight[]>(() => {
    let s = 30912;
    const rng = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const cy = JOURNEY_CONFIG.galaxy.centerY;
    return Array.from({ length: count }, (_, i) => {
      const fromLeft = i % 2 === 0;
      return {
        x0: (fromLeft ? -1 : 1) * (1.05 + rng() * 1.45),
        y0: cy + (rng() - 0.35) * 1.6,
        z0: 7.4 + (rng() - 0.5) * 3.8,
        vx: (fromLeft ? 1 : -1) * (0.95 + rng() * 0.9),
        vy: -0.25 + rng() * 0.55,
        vz: -0.85 - rng() * 0.95,
        rotSpeedX: (rng() - 0.5) * 2.6,
        rotSpeedY: (rng() - 0.5) * 3.0,
        rotSpeedZ: (rng() - 0.5) * 2.2,
        phase: rng() * Math.PI * 2,
        scale: 0.75 + rng() * 0.65,
        delay: rng() * 0.65,
        life: 1.85 + rng() * 0.85,
      };
    });
  }, [count]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(() => {
    const mesh = instRef.current;
    if (!mesh) return;
    const age = sweepAgeRef.current;
    if (age < 0 || age > 3.5) {
      mesh.visible = false;
      return;
    }

    mesh.visible = true;
    for (let i = 0; i < count; i++) {
      const f = flights[i];
      const t = age - f.delay;
      if (t <= 0 || t >= f.life) {
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0.0001);
      } else {
        const frac = t / f.life;
        const flutter = Math.sin(t * 3.4 + f.phase) * 0.16;
        dummy.position.set(
          f.x0 + f.vx * t + flutter * 0.4,
          f.y0 + f.vy * t + Math.sin(t * 2.2 + f.phase) * 0.18,
          f.z0 + f.vz * t
        );
        dummy.rotation.set(
          f.phase + f.rotSpeedX * t,
          f.phase * 1.3 + f.rotSpeedY * t,
          f.phase * 0.7 + f.rotSpeedZ * t
        );
        const envelope = Math.min(1, frac / 0.18) * Math.min(1, (1 - frac) / 0.28);
        dummy.scale.setScalar(Math.max(0.0001, f.scale * envelope));
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={instRef}
      name="TransitionSunflowerPetals"
      args={[geometry, material, count]}
      visible={false}
      frustumCulled={false}
    />
  );
}
