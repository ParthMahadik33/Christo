"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { buildSunflowerGeometry } from "@/scene01/sunflowerGeometry";
import { getTerrainHeight } from "@/scene01/terrainMath";

export interface SharedSunflowerMaterials {
  petal: THREE.MeshStandardMaterial;
  seedDisk: THREE.MeshStandardMaterial;
  stem: THREE.MeshStandardMaterial;
  leaf: THREE.MeshStandardMaterial;
}

interface SunflowerHeroProps {
  materials: SharedSunflowerMaterials;
  castShadow: boolean;
}

interface HeroPlacement {
  x: number;
  z: number;
  scale: number;
  rotY: number;
  tiltX: number;
  tiltZ: number;
  seed: number;
}

/**
 * Carefully art-directed foreground hero sunflowers framing the lower corners and side edges
 * of the 9:16 portrait composition while opening a cinematic view down into the sunlit meadow valley.
 */
const HERO_PLACEMENTS: HeroPlacement[] = [
  // Lower-left close foreground hero framing the left corner
  { x: -1.28, z: 3.45, scale: 1.04, rotY: 0.36, tiltX: 0.04, tiltZ: -0.07, seed: 201 },
  // Lower-left mid-corner companion
  { x: -0.66, z: 2.55, scale: 0.86, rotY: 0.2, tiltX: 0.02, tiltZ: 0.04, seed: 202 },
  // Lower-right close foreground hero framing the right corner
  { x: 1.24, z: 3.55, scale: 1.0, rotY: -0.4, tiltX: 0.05, tiltZ: 0.06, seed: 203 },
  // Lower-right inner companion slightly lower
  { x: 0.62, z: 2.75, scale: 0.82, rotY: -0.22, tiltX: 0.02, tiltZ: -0.04, seed: 204 },
  // Low center-bottom anchor flower (keeps middle valley vista sweeping toward horizon)
  { x: -0.06, z: 3.05, scale: 0.68, rotY: 0.08, tiltX: 0.04, tiltZ: 0.02, seed: 205 },
  // Outer left & right wider-viewport framing heroes (shine on 430px & desktop landscape)
  { x: -2.42, z: 2.95, scale: 1.14, rotY: 0.52, tiltX: 0.03, tiltZ: -0.06, seed: 206 },
  { x: 2.36, z: 3.05, scale: 1.12, rotY: -0.5, tiltX: 0.04, tiltZ: 0.06, seed: 207 },
];

export function SunflowerHero({ materials, castShadow }: SunflowerHeroProps) {
  // Build 3 distinct high-detail botanical hero variants (unique petal angles/curves/leaf spirals)
  const variants = useMemo(() => {
    return [
      buildSunflowerGeometry("hero", 301),
      buildSunflowerGeometry("hero", 407),
      buildSunflowerGeometry("hero", 521),
    ];
  }, []);

  useEffect(() => {
    return () => {
      variants.forEach((v) => v.dispose());
    };
  }, [variants]);

  return (
    <group name="SunflowerHeroGroup">
      {HERO_PLACEMENTS.map((p, idx) => {
        const geom = variants[idx % variants.length];
        const groundY = getTerrainHeight(p.x, p.z) - 0.04;
        return (
          <group
            key={p.seed}
            name={`HeroSunflower_${idx + 1}`}
            position={[p.x, groundY, p.z]}
            rotation={[p.tiltX, p.rotY, p.tiltZ]}
            scale={[p.scale, p.scale, p.scale]}
          >
            <mesh
              geometry={geom.petals}
              material={materials.petal}
              castShadow={castShadow}
              receiveShadow
            />
            <mesh
              geometry={geom.seedDisk}
              material={materials.seedDisk}
              castShadow={castShadow}
              receiveShadow
            />
            <mesh
              geometry={geom.stemAndCalyx}
              material={materials.stem}
              castShadow={castShadow}
              receiveShadow
            />
            <mesh
              geometry={geom.leaves}
              material={materials.leaf}
              castShadow={castShadow}
              receiveShadow
            />
          </group>
        );
      })}
    </group>
  );
}
