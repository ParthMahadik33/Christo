"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { buildSunflowerGeometry } from "@/scene01/sunflowerGeometry";
import { getWalkTerrainHeight } from "@/scene01/fieldPathMath";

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
 * Carefully art-directed foreground hero sunflowers framing the entrance edges and
 * grazing gracefully along both sides of the winding entry path (never blocking the camera)
 * while opening a cinematic view into the sunlit meadow clearing.
 */
const HERO_PLACEMENTS: HeroPlacement[] = [
  // Lower-left close foreground hero framing the left corner at galaxy exit
  { x: -1.32, z: 3.45, scale: 1.04, rotY: 0.36, tiltX: 0.04, tiltZ: -0.07, seed: 201 },
  // Left entry-path border flower passing close on the left as the walk begins
  { x: -1.04, z: 2.35, scale: 0.88, rotY: 0.34, tiltX: 0.02, tiltZ: -0.04, seed: 202 },
  // Lower-right close foreground hero framing the right corner at galaxy exit
  { x: 1.3, z: 3.55, scale: 1.0, rotY: -0.4, tiltX: 0.05, tiltZ: 0.06, seed: 203 },
  // Right entry-path border flower gliding smoothly past on the right
  { x: 1.24, z: 2.45, scale: 0.86, rotY: -0.32, tiltX: 0.02, tiltZ: 0.04, seed: 204 },
  // Mid-path right-flank hero (glides past on the right as the path curves softly right then left)
  { x: 1.56, z: 0.45, scale: 0.96, rotY: -0.42, tiltX: 0.03, tiltZ: 0.05, seed: 205 },
  // Mid-path left-flank hero (glides past on the left just before entering the clearing)
  { x: -1.42, z: -1.85, scale: 0.98, rotY: 0.46, tiltX: 0.03, tiltZ: -0.05, seed: 208 },
  // Clearing threshold framing hero on the right
  { x: 1.48, z: -3.55, scale: 0.92, rotY: -0.38, tiltX: 0.02, tiltZ: 0.04, seed: 209 },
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
        const groundY = getWalkTerrainHeight(p.x, p.z) - 0.04;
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
