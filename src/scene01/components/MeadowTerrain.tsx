"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useGLTF, useTexture } from "@react-three/drei";
import { getTerrainHeight, createSeededRandom } from "@/scene01/terrainMath";
import type { SharedWindAndLightUniforms } from "@/scene01/sunflowerMaterials";

interface MeadowTerrainProps {
  grassCount: number;
  receiveShadow: boolean;
  sharedUniforms: SharedWindAndLightUniforms;
}

/**
 * Undulating sunlit meadow terrain using local verified CC0 Poly Haven PBR textures
 * (`leafy_grass`) + distant rolling hill horizon silhouette + GPU-instanced CC0
 * Poly Haven `grass_medium_01` meadow undergrowth.
 */
export function MeadowTerrain({
  grassCount,
  receiveShadow,
  sharedUniforms,
}: MeadowTerrainProps) {
  const [diffMap, normalMap, armMap] = useTexture([
    "/assets/textures/ground/leafy_grass_diff_1k.jpg",
    "/assets/textures/ground/leafy_grass_nor_gl_1k.jpg",
    "/assets/textures/ground/leafy_grass_arm_1k.jpg",
  ]);

  useEffect(() => {
    diffMap.colorSpace = THREE.SRGBColorSpace;
    for (const tex of [diffMap, normalMap, armMap]) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(22, 22);
      tex.anisotropy = 4;
      tex.needsUpdate = true;
    }
  }, [diffMap, normalMap, armMap]);

  // Rolling meadow terrain mesh (never a flat plane)
  const terrainGeometry = useMemo(() => {
    const geom = new THREE.PlaneGeometry(115, 96, 84, 72);
    geom.rotateX(-Math.PI / 2);
    const pos = geom.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const color = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i) - 28; // extends from z = +20 to z = -76
      pos.setZ(i, z);
      const y = getTerrainHeight(x, z);
      pos.setY(i, y);

      // Deep matte sunlit meadow-green tint so ground blends naturally at both noon and moonlit night
      const crest = Math.max(0, Math.min(1, (y + 0.4) / 2.4));
      color.setRGB(
        0.26 + crest * 0.1,
        0.38 + crest * 0.12,
        0.16 + crest * 0.05
      );
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    geom.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geom.computeVertexNormals();
    return geom;
  }, []);

  // Soft distant tree-line / rolling hill ridge silhouette framing the horizon
  const horizonRidgeGeometry = useMemo(() => {
    const segs = 96;
    const width = 150;
    const geom = new THREE.PlaneGeometry(width, 6.2, segs, 4);
    const pos = geom.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const yOrig = pos.getY(i); // -3.1 .. +3.1
      const topFactor = Math.max(0, (yOrig + 3.1) / 6.2);
      const hillProfile =
        Math.sin(x * 0.065 + 0.7) * 1.15 +
        Math.sin(x * 0.15 - 0.9) * 0.55 +
        Math.cos(x * 0.34 + 1.8) * 0.25 +
        Math.sin(x * 0.85) * 0.14; // organic tree-line undulation
      const y = -0.8 + topFactor * (3.15 + hillProfile);
      // Curve gently around the far horizon arc
      const arcZ = -62 - (x * x) * 0.0028;
      pos.setXYZ(i, x, y, arcZ);
    }
    geom.computeVertexNormals();
    return geom;
  }, []);

  useEffect(() => {
    return () => {
      terrainGeometry.dispose();
      horizonRidgeGeometry.dispose();
    };
  }, [terrainGeometry, horizonRidgeGeometry]);

  return (
    <group name="MeadowTerrainGroup">
      <mesh
        name="MeadowTerrain"
        geometry={terrainGeometry}
        receiveShadow={receiveShadow}
      >
        <meshStandardMaterial
          map={diffMap}
          normalMap={normalMap}
          normalScale={new THREE.Vector2(0.55, 0.55)}
          aoMap={armMap}
          aoMapIntensity={0.75}
          roughness={1.0}
          metalness={0.0}
          vertexColors
        />
      </mesh>

      {/* Soft distant rolling ridge silhouette dissolving naturally into atmospheric fog */}
      <mesh name="DistantHorizonRidge" geometry={horizonRidgeGeometry}>
        <meshStandardMaterial
          color="#46583a"
          roughness={1.0}
          metalness={0.0}
        />
      </mesh>

      {grassCount > 0 && (
        <InstancedMeadowGrass
          count={grassCount}
          sharedUniforms={sharedUniforms}
        />
      )}
    </group>
  );
}

interface InstancedMeadowGrassProps {
  count: number;
  sharedUniforms: SharedWindAndLightUniforms;
}

function InstancedMeadowGrass({ count, sharedUniforms }: InstancedMeadowGrassProps) {
  const gltf = useGLTF("/assets/models/grass_medium_01/grass_medium_01_1k.gltf");
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const { geometry, material } = useMemo(() => {
    let foundGeom: THREE.BufferGeometry | null = null;
    let foundMat: THREE.MeshStandardMaterial | null = null;

    gltf.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        const isPreferred =
          m.name.includes("tall_a") ||
          m.name.includes("large_a") ||
          m.name.includes("large_b");
        if (!foundGeom || isPreferred) {
          foundGeom = m.geometry.clone();
          const srcMat = Array.isArray(m.material) ? m.material[0] : m.material;
          if (srcMat && (srcMat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            foundMat = (srcMat as THREE.MeshStandardMaterial).clone();
          }
        }
      }
    });

    const geom = foundGeom ?? new THREE.ConeGeometry(0.08, 0.45, 5);
    const mat =
      foundMat ??
      new THREE.MeshStandardMaterial({
        color: "#4f6d31",
        roughness: 0.82,
      });

    mat.side = THREE.DoubleSide;
    mat.roughnessMap = null;
    mat.roughness = 0.98;
    mat.metalness = 0.0;
    mat.customProgramCacheKey = () => "meadow-grass-wind-v1";
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = sharedUniforms.uTime;
      shader.uniforms.uWindStrength = sharedUniforms.uWindStrength;
      shader.uniforms.uWindWaveFreq = sharedUniforms.uWindWaveFreq;
      shader.uniforms.uWindWaveSpeed = sharedUniforms.uWindWaveSpeed;

      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform float uTime;
          uniform float uWindStrength;
          uniform float uWindWaveFreq;
          uniform float uWindWaveSpeed;`
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          vec4 gAnchor = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          #ifdef USE_INSTANCING
            gAnchor = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          #endif
          float hWeight = clamp(position.y * 2.2, 0.0, 1.0);
          float gSeed = fract(sin(dot(gAnchor.xz, vec2(41.1, 289.7))) * 43758.5453);
          float wCoord = dot(gAnchor.xz, vec2(0.76, 0.65)) * uWindWaveFreq;
          float gPhase = uTime * (1.45 + gSeed * 0.45) + gSeed * 6.2831853 - wCoord * 0.7;
          transformed.x += sin(gPhase) * uWindStrength * 0.55 * hWeight * hWeight;
          transformed.z += cos(gPhase * 0.85) * uWindStrength * 0.35 * hWeight * hWeight;`
        );
    };
    mat.needsUpdate = true;

    return { geometry: geom, material: mat };
  }, [gltf, sharedUniforms]);

  useEffect(() => {
    const inst = meshRef.current;
    if (!inst) return;

    const rng = createSeededRandom(9001);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    for (let i = 0; i < count; i++) {
      // Concentrate rich lush grass tufts in foreground and midground so the meadow floor looks vibrant and dense
      const u = rng();
      const z = 5.6 - Math.pow(u, 1.55) * 24.0;
      const spreadX = 3.2 + Math.max(0, 5.6 - z) * 0.65;
      const x = (rng() - 0.5) * 2 * spreadX;
      const y = getTerrainHeight(x, z) - 0.04;

      const scaleBase = (1.65 + rng() * 1.55) * (z > 1 ? 1.15 : 1.3);
      dummy.position.set(x, y, z);
      dummy.rotation.set(
        (rng() - 0.5) * 0.14,
        rng() * Math.PI * 2,
        (rng() - 0.5) * 0.14
      );
      dummy.scale.set(
        scaleBase * (0.9 + rng() * 0.4),
        scaleBase * (0.95 + rng() * 0.45),
        scaleBase * (0.9 + rng() * 0.4)
      );
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      // Rich natural sunlit meadow grass green variation
      const warm = rng();
      tint.setRGB(
        0.72 + warm * 0.22,
        0.92 + warm * 0.16,
        0.54 + warm * 0.14
      );
      inst.setColorAt(i, tint);
    }

    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  }, [count]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  return (
    <instancedMesh
      ref={meshRef}
      name="MeadowGrassUndergrowth"
      args={[geometry, material, count]}
      frustumCulled={false}
    />
  );
}

useGLTF.preload("/assets/models/grass_medium_01/grass_medium_01_1k.gltf");
