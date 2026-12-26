"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { buildSunflowerGeometry } from "@/scene01/sunflowerGeometry";
import { getTerrainHeight, createSeededRandom } from "@/scene01/terrainMath";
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
  scaleRange: [number, number]
): InstanceTransform[] {
  const rng = createSeededRandom(seed);
  const items: InstanceTransform[] = [];
  const minDistSq = minSpacing * minSpacing;
  const maxAttempts = count * 14;

  for (let attempt = 0; attempt < maxAttempts && items.length < count; attempt++) {
    // Bias density smoothly along perspective depth so the meadow reads continuously full
    const depthBias = Math.pow(rng(), 0.88);
    const z = zNear - depthBias * (zNear - zFar);

    // Perspective-aware horizontal span widening naturally toward the horizon
    const distFromCam = Math.max(2, 6.4 - z);
    const halfSpanX = Math.min(46, 2.2 + distFromCam * 0.78);
    const x = (rng() - 0.5) * 2 * halfSpanX;

    // Keep immediate hero pocket right in front of the camera clear
    if (z > 2.1 && Math.abs(x) < 1.8) continue;

    // Organic spacing check against recent neighbors (prevents overlap without grid artifacts)
    let tooClose = false;
    const checkStart = Math.max(0, items.length - 48);
    for (let j = checkStart; j < items.length; j++) {
      const dx = items[j].x - x;
      const dz = items[j].z - z;
      if (dx * dx + dz * dz < minDistSq) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    const y = getTerrainHeight(x, z) - 0.04;
    const baseScale = scaleRange[0] + rng() * (scaleRange[1] - scaleRange[0]);
    // Slight natural height variation (tall mature blooms + shorter younger ones)
    const heightScale = baseScale * (0.84 + rng() * 0.36);
    const widthScale = baseScale * (0.88 + rng() * 0.24);

    // Heliotropic tendency: most sunflowers face broadly toward the dawn sun / camera with natural variation
    const rotY = (rng() - 0.5) * 1.35 + Math.sin(x * 0.2 + z * 0.15) * 0.28;
    const rotX = (rng() - 0.5) * 0.16;
    const rotZ = (rng() - 0.5) * 0.18;

    // Subtle organic hue/warmth shift per flower (warm honey gold to bright sunlit yellow)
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
    () => generateFieldInstances(midgroundCount, 2.2, -16.5, 0.56, 1337, [0.76, 1.12]),
    [midgroundCount]
  );

  const farInstances = useMemo(
    () => generateFieldInstances(farFieldCount, -14.5, -52.0, 0.68, 4242, [0.72, 1.18]),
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
