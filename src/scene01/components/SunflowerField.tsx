"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { buildSunflowerGeometry } from "@/scene01/sunflowerGeometry";
import { createSeededRandom } from "@/scene01/terrainMath";
import { VIDEO_MEMORIES } from "@/data/memories";
import {
  FIELD_ENTRY_CONFIG,
  getFieldPathX,
  getWalkTerrainHeight,
  isInsideWalkClearance,
} from "@/scene01/fieldPathMath";
import type { SharedSunflowerMaterials } from "@/scene01/components/SunflowerHero";

interface SunflowerFieldProps {
  midgroundCount: number;
  farFieldCount: number;
  materials: SharedSunflowerMaterials;
  castShadow: boolean;
}

interface InstanceTransform {
  x: number;
  y: number;
  z: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  petalTint: THREE.Color;
  foliageTint: THREE.Color;
}

/**
 * Generates organic, non-grid meadow placements using distance-aware Poisson rejection
 * and natural micro-clumping so the field feels authentically wild and expansive.
 */
function generateFieldInstances(
  count: number,
  zNear: number,
  zFar: number,
  minSpacing: number,
  seed: number,
  scaleRange: [number, number],
  addPathBorders = false
): InstanceTransform[] {
  const rng = createSeededRandom(seed);
  const items: InstanceTransform[] = [];
  const minDistSq = minSpacing * minSpacing;
  const maxAttempts = count * 16;

  const pushFlower = (
    x: number,
    z: number,
    facingBias = 0,
    customMinDistSq = minDistSq
  ): boolean => {
    // Organic spacing check against recent neighbors (prevents petal-through-disk overlap)
    const checkStart = Math.max(0, items.length - 80);
    for (let j = checkStart; j < items.length; j++) {
      const dx = items[j].x - x;
      const dz = items[j].z - z;
      if (dx * dx + dz * dz < customMinDistSq) {
        return false;
      }
    }

    const y = getWalkTerrainHeight(x, z) - 0.04;
    const baseScale = scaleRange[0] + rng() * (scaleRange[1] - scaleRange[0]);
    // Slight natural height variation (tall mature blooms + shorter younger ones)
    const heightScale = baseScale * (0.84 + rng() * 0.36);
    const widthScale = baseScale * (0.88 + rng() * 0.24);

    // Heliotropic tendency: most sunflowers face broadly toward dawn sun / visitor with organic variation
    const rotY = (rng() - 0.5) * 1.25 + Math.sin(x * 0.2 + z * 0.15) * 0.28 + facingBias;
    const rotX = (rng() - 0.5) * 0.16;
    const rotZ = (rng() - 0.5) * 0.18;

    const warmth = rng();
    const petalTint = new THREE.Color().setRGB(
      0.94 + warmth * 0.12,
      0.88 + (1 - warmth * 0.45) * 0.14,
      0.78 + rng() * 0.22
    );

    const lush = rng();
    const foliageTint = new THREE.Color().setRGB(
      0.8 + lush * 0.22,
      0.85 + lush * 0.18,
      0.74 + lush * 0.2
    );

    items.push({
      x,
      y,
      z,
      scaleX: widthScale,
      scaleY: heightScale,
      scaleZ: widthScale,
      rotX,
      rotY,
      rotZ,
      petalTint,
      foliageTint,
    });
    return true;
  };

  // Optional organic lush borders lining the entry path, clearing rim, and each video-memory pocket
  if (addPathBorders) {
    const borderMinDistSq = 0.86 * 0.86; // Prevents petal-through-disk overlap on close border blooms

    // First: gently frame each floating memory station with 4 real wind-swaying sunflowers nestled
    // just behind and alongside the frame (preserving natural height & orientation variation)
    for (let s = 0; s < VIDEO_MEMORIES.length; s++) {
      const m = VIDEO_MEMORIES[s];
      const sx = m.position[0];
      const sz = m.position[2];
      const yaw = m.rotation[1];
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      // Local offsets (left flank, right flank, soft back-left, soft back-right)
      const localFramers: readonly [number, number][] = [
        [-1.32, -0.25],
        [1.34, -0.18],
        [-0.95, -1.35],
        [1.02, -1.28],
      ];
      for (const [lx, lz] of localFramers) {
        const wx = sx + lx * cosY + lz * sinY + (rng() - 0.5) * 0.16;
        const wz = sz - lx * sinY + lz * cosY + (rng() - 0.5) * 0.16;
        pushFlower(wx, wz, yaw * 0.55, 0.72 * 0.72);
      }
    }

    const borderQuota = Math.min(60, Math.floor(count * 0.25));
    for (let b = 0; b < borderQuota * 8 && items.length < borderQuota; b++) {
      if (b % 3 === 0) {
        // Clearing rim organic clusters (forming natural inviting alcoves for future memory stations)
        const angle = rng() * Math.PI * 2;
        const ringPad = 0.28 + rng() * 1.45;
        const x =
          FIELD_ENTRY_CONFIG.clearingCenterX +
          Math.cos(angle) * (FIELD_ENTRY_CONFIG.clearingRadiusX + ringPad);
        const z =
          FIELD_ENTRY_CONFIG.clearingCenterZ +
          Math.sin(angle) * (FIELD_ENTRY_CONFIG.clearingRadiusZ + ringPad);
        if (z > zNear || z < zFar || isInsideWalkClearance(x, z)) continue;
        // Gently bias rim flowers slightly inward toward the clearing
        const inwardYaw = Math.atan2(-x, -z - 4) * 0.2;
        pushFlower(x, z, inwardYaw, borderMinDistSq);
      } else {
        // Dense organic path-side sunflowers passing close on left & right of the walk
        const side = b % 2 === 0 ? 1 : -1;
        const z = 1.9 - rng() * 7.6; // z in [-5.7, +1.9]
        const lateralOffset = 1.16 + rng() * 1.35;
        const x = getFieldPathX(z) + side * lateralOffset;
        if (isInsideWalkClearance(x, z)) continue;
        pushFlower(x, z, -side * 0.28, borderMinDistSq);
      }
    }
  }

  for (let attempt = 0; attempt < maxAttempts && items.length < count; attempt++) {
    // Bias density smoothly along perspective depth so the meadow reads continuously full
    const depthBias = Math.pow(rng(), 0.88);
    const z = zNear - depthBias * (zNear - zFar);

    // Perspective-aware horizontal span widening naturally toward the horizon
    const distFromCam = Math.max(2, 6.4 - z);
    const halfSpanX = Math.min(46, 2.2 + distFromCam * 0.78);
    const x = (rng() - 0.5) * 2 * halfSpanX;

    // Keep immediate hero pocket, curved walking corridor, and open clearing collision-free
    if (z > 2.1 && Math.abs(x) < 1.8) continue;
    if (isInsideWalkClearance(x, z)) continue;

    // Near the clearing, path corridor, and memory stations, use wider organic spacing so close blooms never clip
    const nearClearingOrPath = z > -27.5 && Math.abs(x) < 6.8;
    pushFlower(x, z, 0, nearClearingOrPath ? 0.82 * 0.82 : minDistSq);
  }

  return items;
}

interface InstancedLayerProps {
  name: string;
  instances: InstanceTransform[];
  geometrySet: ReturnType<typeof buildSunflowerGeometry>;
  materials: SharedSunflowerMaterials;
  castShadow: boolean;
}

function InstancedSunflowerLayer({
  name,
  instances,
  geometrySet,
  materials,
  castShadow,
}: InstancedLayerProps) {
  const petalsRef = useRef<THREE.InstancedMesh>(null);
  const diskRef = useRef<THREE.InstancedMesh>(null);
  const stemRef = useRef<THREE.InstancedMesh>(null);
  const leafRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const meshes = [
      { ref: petalsRef.current, kind: "petal" as const },
      { ref: diskRef.current, kind: "disk" as const },
      { ref: stemRef.current, kind: "foliage" as const },
      { ref: leafRef.current, kind: "foliage" as const },
    ];

    const neutral = new THREE.Color(1, 1, 1);

    for (let i = 0; i < instances.length; i++) {
      const it = instances[i];
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(it.rotX, it.rotY, it.rotZ);
      dummy.scale.set(it.scaleX, it.scaleY, it.scaleZ);
      dummy.updateMatrix();

      for (const m of meshes) {
        if (!m.ref) continue;
        m.ref.setMatrixAt(i, dummy.matrix);
        if (m.kind === "petal") {
          m.ref.setColorAt(i, it.petalTint);
        } else if (m.kind === "foliage") {
          m.ref.setColorAt(i, it.foliageTint);
        } else {
          m.ref.setColorAt(i, neutral);
        }
      }
    }

    for (const m of meshes) {
      if (!m.ref) continue;
      m.ref.instanceMatrix.needsUpdate = true;
      if (m.ref.instanceColor) m.ref.instanceColor.needsUpdate = true;
    }
  }, [instances]);

  const count = instances.length;
  if (count === 0) return null;

  return (
    <group name={name}>
      <instancedMesh
        ref={petalsRef}
        args={[geometrySet.petals, materials.petal, count]}
        castShadow={castShadow}
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={diskRef}
        args={[geometrySet.seedDisk, materials.seedDisk, count]}
        castShadow={castShadow}
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={stemRef}
        args={[geometrySet.stemAndCalyx, materials.stem, count]}
        receiveShadow
        frustumCulled={false}
      />
      <instancedMesh
        ref={leafRef}
        args={[geometrySet.leaves, materials.leaf, count]}
        receiveShadow
        frustumCulled={false}
      />
    </group>
  );
}

export function SunflowerField({
  midgroundCount,
  farFieldCount,
  materials,
  castShadow,
}: SunflowerFieldProps) {
  const midGeom = useMemo(() => buildSunflowerGeometry("mid", 613), []);
  const farGeom = useMemo(() => buildSunflowerGeometry("far", 719), []);

  useEffect(() => {
    return () => {
      midGeom.dispose();
      farGeom.dispose();
    };
  }, [midGeom, farGeom]);

  const midInstances = useMemo(
    () =>
      generateFieldInstances(midgroundCount, 2.2, -28.5, 0.58, 1337, [0.76, 1.12], true),
    [midgroundCount]
  );

  const farInstances = useMemo(
    () => generateFieldInstances(farFieldCount, -22.0, -54.0, 0.68, 4242, [0.72, 1.18]),
    [farFieldCount]
  );

  return (
    <group name="SunflowerFieldGroup">
      <InstancedSunflowerLayer
        name="MidgroundSunflowers"
        instances={midInstances}
        geometrySet={midGeom}
        materials={materials}
        castShadow={castShadow}
      />
      <InstancedSunflowerLayer
        name="FarFieldSunflowers"
        instances={farInstances}
        geometrySet={farGeom}
        materials={materials}
        castShadow={false}
      />
    </group>
  );
}
