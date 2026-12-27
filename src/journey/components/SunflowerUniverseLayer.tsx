"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import { SCENE_01_CONFIG, type QualityTier } from "@/config/scene01Config";
import {
  sharedSceneClock,
  type InterpolatedEnvironment,
} from "@/scene01/EnvironmentCycle";
import {
  applyBotanicalShaderExtension,
  createSharedBotanicalUniforms,
  type SharedWindAndLightUniforms,
} from "@/scene01/sunflowerMaterials";
import { SkyDome } from "@/scene01/components/SkyDome";
import { MeadowTerrain } from "@/scene01/components/MeadowTerrain";
import {
  SunflowerHero,
  type SharedSunflowerMaterials,
} from "@/scene01/components/SunflowerHero";
import { SunflowerField } from "@/scene01/components/SunflowerField";
import { Atmosphere } from "@/scene01/components/Atmosphere";
import {
  MemorySunflowers3D,
  type FocusedFlowerPlaybackControl,
} from "@/journey/components/MemorySunflowers3D";
import {
  LetterStationery3D,
  type LetterStage,
} from "@/journey/components/LetterStationery3D";

export interface SunflowerCameraPose {
  px: number;
  py: number;
  pz: number;
  lx: number;
  ly: number;
  lz: number;
  fov: number;
}

export interface SunflowerLookOffset {
  yaw: number;
  pitch: number;
}

export interface SunflowerLayerControl {
  visible: boolean;
  /** 0 = dark/off during can & galaxy flight, 1 = full natural dawn/day/night sunflower lighting */
  lightBlend: number;
  /** True once the guided field walk settles and gentle living camera breathing takes over */
  ownsCamera: boolean;
}

interface SunflowerUniverseLayerProps {
  controlRef: React.MutableRefObject<SunflowerLayerControl>;
  /** Optional settled camera anchor pose (defaults to SCENE_01_CONFIG entry pose when omitted) */
  cameraBasePoseRef?: React.MutableRefObject<SunflowerCameraPose | null>;
  /** Optional damped horizontal/vertical look offset from gentle one-finger drag */
  lookOffsetRef?: React.MutableRefObject<SunflowerLookOffset>;
  /** Memory Sunflowers integration (same botanical species, materials & wind uniforms) */
  showMemoryFlowers?: boolean;
  memoryFlowersInteractive?: boolean;
  focusedMemoryFlowerId?: string | null;
  onSelectMemoryFlower?: (id: string) => void;
  onFocusedFlowerControlChange?: (ctrl: FocusedFlowerPlaybackControl | null) => void;
  /** Physical 3D Letter Stationery Table in quiet clearing (Prompt 2) */
  showLetterStationery?: boolean;
  letterStage?: LetterStage;
  onTriggerLetterOpen?: () => void;
  onLetterOpenComplete?: () => void;
  tier: QualityTier;
  reducedMotion: boolean;
  onPreloaded?: () => void;
}

/**
 * Mounts the EXISTING Sunflower Universe components intact (`SkyDome`, `MeadowTerrain`,
 * `SunflowerHero`, `SunflowerField`, `Atmosphere`, `sharedSceneClock`) inside the unified
 * single-canvas scene so textures, instanced meshes, and shaders are pre-warmed on the GPU
 * before the camera reaches the tunnel exit — eliminating black frames and pop-in.
 */
export function SunflowerUniverseLayer({
  controlRef,
  cameraBasePoseRef,
  lookOffsetRef,
  showMemoryFlowers = false,
  memoryFlowersInteractive = false,
  focusedMemoryFlowerId = null,
  onSelectMemoryFlower,
  onFocusedFlowerControlChange,
  showLetterStationery = false,
  letterStage = "sealed",
  onTriggerLetterOpen,
  onLetterOpenComplete,
  tier,
  reducedMotion,
  onPreloaded,
}: SunflowerUniverseLayerProps) {
  const { camera, gl, scene, size } = useThree();
  const tierConfig = SCENE_01_CONFIG.tiers[tier];

  const groupRef = useRef<THREE.Group>(null);
  const envRef = useRef<InterpolatedEnvironment>(sharedSceneClock.state);
  const sunLightRef = useRef<THREE.DirectionalLight>(null);
  const moonLightRef = useRef<THREE.DirectionalLight>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);
  const fillLightRef = useRef<THREE.DirectionalLight>(null);
  const fogInstanceRef = useRef<THREE.Fog>(new THREE.Fog("#f0c9b2", 15, 68));
  const lookTargetRef = useRef(new THREE.Vector3());
  const lookDirRef = useRef(new THREE.Vector3());
  const upAxisRef = useRef(new THREE.Vector3(0, 1, 0));
  const rightAxisRef = useRef(new THREE.Vector3());
  const preloadedFiredRef = useRef(false);
  const arrivedStartRef = useRef<number | null>(null);

  const sharedUniforms = useMemo<SharedWindAndLightUniforms>(
    () => createSharedBotanicalUniforms(),
    []
  );

  // Preload & share the exact existing botanical sunflower PBR maps
  const [
    petalAlbedo,
    petalNormal,
    petalRough,
    diskAlbedo,
    diskNormal,
    diskRough,
    leafAlbedo,
    leafNormal,
    leafRough,
    stemAlbedo,
    stemNormal,
  ] = useTexture([
    "/assets/textures/sunflower/petal_albedo.png",
    "/assets/textures/sunflower/petal_normal.png",
    "/assets/textures/sunflower/petal_roughness.png",
    "/assets/textures/sunflower/seed_disk_albedo.png",
    "/assets/textures/sunflower/seed_disk_normal.png",
    "/assets/textures/sunflower/seed_disk_roughness.png",
    "/assets/textures/sunflower/leaf_albedo.png",
    "/assets/textures/sunflower/leaf_normal.png",
    "/assets/textures/sunflower/leaf_roughness.png",
    "/assets/textures/sunflower/stem_albedo.png",
    "/assets/textures/sunflower/stem_normal.png",
  ]);

  useEffect(() => {
    for (const tex of [petalAlbedo, diskAlbedo, leafAlbedo, stemAlbedo]) {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
    }
    for (const tex of [stemAlbedo, stemNormal]) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.needsUpdate = true;
    }
    if (!preloadedFiredRef.current) {
      preloadedFiredRef.current = true;
      // Silently pre-compile sunflower, meadow, grass & sky shaders while hidden so Shot 04 has zero hitch!
      if (groupRef.current && !controlRef.current.visible) {
        groupRef.current.visible = true;
        gl.compile(scene, camera);
        groupRef.current.visible = false;
      }
      onPreloaded?.();
    }
  }, [petalAlbedo, diskAlbedo, leafAlbedo, stemAlbedo, stemNormal, gl, scene, camera, controlRef, onPreloaded]);

  const sunflowerMaterials = useMemo<SharedSunflowerMaterials>(() => {
    const petal = applyBotanicalShaderExtension(
      new THREE.MeshStandardMaterial({
        map: petalAlbedo,
        normalMap: petalNormal,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap: petalRough,
        roughness: 0.62,
        metalness: 0.0,
        side: THREE.DoubleSide,
        vertexColors: true,
      }),
      sharedUniforms,
      {
        cacheKey: "sf-petal-pbr-v1",
        translucencyColor: new THREE.Color("#ffb624"),
        translucencyFactor: 0.52,
      }
    );

    const seedDisk = applyBotanicalShaderExtension(
      new THREE.MeshStandardMaterial({
        map: diskAlbedo,
        normalMap: diskNormal,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap: diskRough,
        roughness: 0.85,
        metalness: 0.02,
      }),
      sharedUniforms,
      {
        cacheKey: "sf-disk-pbr-v1",
        translucencyColor: new THREE.Color("#a86214"),
        translucencyFactor: 0.08,
      }
    );

    const stem = applyBotanicalShaderExtension(
      new THREE.MeshStandardMaterial({
        map: stemAlbedo,
        normalMap: stemNormal,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughness: 0.78,
        metalness: 0.0,
        side: THREE.DoubleSide,
        vertexColors: true,
      }),
      sharedUniforms,
      {
        cacheKey: "sf-stem-pbr-v1",
        translucencyColor: new THREE.Color("#739c2e"),
        translucencyFactor: 0.15,
      }
    );

    const leaf = applyBotanicalShaderExtension(
      new THREE.MeshStandardMaterial({
        map: leafAlbedo,
        normalMap: leafNormal,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughness: 0.95,
        metalness: 0.0,
        alphaTest: 0.45,
        side: THREE.DoubleSide,
        vertexColors: true,
      }),
      sharedUniforms,
      {
        cacheKey: "sf-leaf-pbr-v1",
        translucencyColor: new THREE.Color("#88b032"),
        translucencyFactor: 0.34,
      }
    );

    return { petal, seedDisk, stem, leaf };
  }, [
    petalAlbedo,
    petalNormal,
    petalRough,
    diskAlbedo,
    diskNormal,
    diskRough,
    leafAlbedo,
    leafNormal,
    leafRough,
    stemAlbedo,
    stemNormal,
    sharedUniforms,
  ]);

  useEffect(() => {
    return () => {
      sunflowerMaterials.petal.dispose();
      sunflowerMaterials.seedDisk.dispose();
      sunflowerMaterials.stem.dispose();
      sunflowerMaterials.leaf.dispose();
    };
  }, [sunflowerMaterials]);

  useEffect(() => {
    const onVisChange = () => {
      sharedSceneClock.setPaused(document.hidden);
    };
    document.addEventListener("visibilitychange", onVisChange);
    return () => document.removeEventListener("visibilitychange", onVisChange);
  }, []);

  const isPortrait = size.height >= size.width;
  const camSpec = isPortrait
    ? SCENE_01_CONFIG.camera.portrait
    : SCENE_01_CONFIG.camera.landscape;

  useFrame(() => {
    const ctrl = controlRef.current;
    if (!groupRef.current) return;

    groupRef.current.visible = ctrl.visible;
    const blend = ctrl.visible ? ctrl.lightBlend : 0;

    // Keep lights at zero whenever hidden so the Red Bull studio & dark metallic tunnel stay pristine
    if (!ctrl.visible) {
      if (sunLightRef.current) sunLightRef.current.intensity = 0;
      if (moonLightRef.current) moonLightRef.current.intensity = 0;
      if (hemiLightRef.current) hemiLightRef.current.intensity = 0;
      if (fillLightRef.current) fillLightRef.current.intensity = 0;
      if (scene.fog === fogInstanceRef.current) {
        scene.fog = null;
      }
      arrivedStartRef.current = null;
      return;
    }

    const now = performance.now();
    const env = sharedSceneClock.tick(now, reducedMotion);
    envRef.current = env;

    // 1. Live wind sway & sunlight translucency uniforms (flowers already gently swaying as portal opens!)
    const windScale = reducedMotion
      ? SCENE_01_CONFIG.wind.reducedMotionScale
      : 1.0;
    sharedUniforms.uTime.value = env.elapsedSeconds;
    sharedUniforms.uWindStrength.value =
      SCENE_01_CONFIG.wind.baseStrength * windScale;
    sharedUniforms.uWindWaveFreq.value = SCENE_01_CONFIG.wind.waveFrequency;
    sharedUniforms.uWindWaveSpeed.value = SCENE_01_CONFIG.wind.waveSpeed;
    sharedUniforms.uHeadLag.value = SCENE_01_CONFIG.wind.headLagRad;
    sharedUniforms.uSunDir.value.copy(env.sunDirection);
    sharedUniforms.uSunColor.value.copy(env.sunColor);
    sharedUniforms.uTranslucency.value = env.translucencyStrength * blend;
    sharedUniforms.uBurstBoost.value = 0;

    // 2. Smoothly blended natural dawn/day/night sunflower illumination
    if (sunLightRef.current) {
      sunLightRef.current.position.copy(env.sunDirection).multiplyScalar(28);
      sunLightRef.current.color.copy(env.sunColor);
      sunLightRef.current.intensity = env.sunIntensity * blend;
    }
    if (moonLightRef.current) {
      moonLightRef.current.position.set(
        env.moonDirection.x * 26,
        Math.max(14, env.moonDirection.y * 32),
        env.moonDirection.z * 22
      );
      moonLightRef.current.color.copy(env.moonColor);
      moonLightRef.current.intensity = env.moonIntensity * blend;
    }
    if (hemiLightRef.current) {
      hemiLightRef.current.color.copy(env.hemiSkyColor);
      hemiLightRef.current.groundColor.copy(env.hemiGroundColor);
      hemiLightRef.current.intensity = env.hemiIntensity * blend;
    }
    if (fillLightRef.current) {
      fillLightRef.current.color.copy(env.fillColor);
      fillLightRef.current.intensity = env.fillIntensity * blend;
    }

    // 3. Apply aerial perspective fog & exposure smoothly once inside the sunflower universe
    if (blend > 0.35) {
      fogInstanceRef.current.color.copy(env.fogColor);
      fogInstanceRef.current.near = env.fogNear;
      fogInstanceRef.current.far = env.fogFar;
      scene.fog = fogInstanceRef.current;
    }
    if (blend >= 0.95) {
      gl.toneMappingExposure = env.exposure;
      scene.background = env.fogColor;
    }
    if (ctrl.ownsCamera) {
      // 4. Seamless handoff from guided field walk deceleration into calm living breathing at the clearing
      if (arrivedStartRef.current === null) {
        arrivedStartRef.current = now;
      }
      const easeIn = Math.min(1, (now - arrivedStartRef.current) / 2400);
      const focusDamp = focusedMemoryFlowerId || showLetterStationery ? 0.08 : 1.0;
      const driftScale = (reducedMotion ? 0.08 : 1.0) * easeIn * focusDamp;
      const tDrift = ((now - arrivedStartRef.current) / 1000) * SCENE_01_CONFIG.camera.driftSpeed;
      const dx = Math.sin(tDrift) * (SCENE_01_CONFIG.camera.driftX * 0.45) * driftScale;
      const dy = (Math.cos(tDrift * 0.73) - 1) * (SCENE_01_CONFIG.camera.driftY * 0.5) * driftScale;

      const base = cameraBasePoseRef?.current;
      const bx = base ? base.px : camSpec.position[0];
      const by = base ? base.py : camSpec.position[1];
      const bz = base ? base.pz : camSpec.position[2];
      const blx = base ? base.lx : camSpec.lookAt[0];
      const bly = base ? base.ly : camSpec.lookAt[1];
      const blz = base ? base.lz : camSpec.lookAt[2];
      const bfov = base ? base.fov : camSpec.fov;

      camera.position.set(bx + dx, by + dy, bz);
      lookTargetRef.current.set(blx + dx * 0.2, bly, blz);

      // Apply optional gentle one-finger look offset cleanly around world-up & right axes
      const lo = lookOffsetRef?.current;
      if (lo && (Math.abs(lo.yaw) > 0.0002 || Math.abs(lo.pitch) > 0.0002)) {
        lookDirRef.current.subVectors(lookTargetRef.current, camera.position);
        const dist = lookDirRef.current.length();
        if (dist > 0.01) {
          lookDirRef.current.normalize();
          lookDirRef.current.applyAxisAngle(upAxisRef.current, lo.yaw);
          rightAxisRef.current.crossVectors(lookDirRef.current, upAxisRef.current).normalize();
          if (rightAxisRef.current.lengthSq() > 0.001) {
            lookDirRef.current.applyAxisAngle(rightAxisRef.current, lo.pitch);
          }
          lookTargetRef.current
            .copy(camera.position)
            .addScaledVector(lookDirRef.current, dist);
        }
      }

      camera.lookAt(lookTargetRef.current);

      const persp = camera as THREE.PerspectiveCamera;
      if (persp.isPerspectiveCamera && Math.abs(persp.fov - bfov) > 0.05) {
        persp.fov = bfov;
        persp.updateProjectionMatrix();
      }
    }
  });

  return (
    <group ref={groupRef} name="ExistingSunflowerUniverse" visible={false}>
      <SkyDome envRef={envRef} />

      <directionalLight
        ref={sunLightRef}
        position={[-12, 6, -24]}
        intensity={0}
        color="#ffd099"
        castShadow={tierConfig.castShadows}
        shadow-mapSize-width={tierConfig.shadowMapSize}
        shadow-mapSize-height={tierConfig.shadowMapSize}
        shadow-camera-near={4}
        shadow-camera-far={54}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={10}
        shadow-camera-bottom={-6}
        shadow-bias={-0.0006}
        shadow-normalBias={0.025}
      />

      <directionalLight
        ref={moonLightRef}
        position={[10, 14, -22]}
        intensity={0}
        color="#d5e4ff"
      />

      <directionalLight
        ref={fillLightRef}
        position={[4, 7, 14]}
        intensity={0}
        color="#ffe4cc"
      />

      <hemisphereLight
        ref={hemiLightRef}
        args={["#f7d7cf", "#4f5c2d", 0]}
      />

      <MeadowTerrain
        grassCount={tierConfig.grassCount}
        receiveShadow={tierConfig.castShadows}
        sharedUniforms={sharedUniforms}
      />

      <SunflowerHero
        materials={sunflowerMaterials}
        castShadow={tierConfig.castShadows}
      />

      <SunflowerField
        midgroundCount={tierConfig.midgroundCount}
        farFieldCount={tierConfig.farFieldCount}
        materials={sunflowerMaterials}
        castShadow={tierConfig.castShadows}
      />

      {showMemoryFlowers && onSelectMemoryFlower && (
        <MemorySunflowers3D
          visible={showMemoryFlowers}
          interactive={memoryFlowersInteractive}
          focusedMemoryId={focusedMemoryFlowerId}
          materials={sunflowerMaterials}
          sharedUniforms={sharedUniforms}
          castShadow={tierConfig.castShadows}
          tier={tier}
          onSelectFlower={onSelectMemoryFlower}
          onFocusedControlChange={onFocusedFlowerControlChange}
        />
      )}

      {showLetterStationery && onTriggerLetterOpen && onLetterOpenComplete && (
        <LetterStationery3D
          visible={showLetterStationery}
          stage={letterStage}
          reducedMotion={reducedMotion}
          petalMaterial={sunflowerMaterials.petal}
          onTriggerOpen={onTriggerLetterOpen}
          onOpenAnimationComplete={onLetterOpenComplete}
        />
      )}

      <Atmosphere
        envRef={envRef}
        pollenCount={tierConfig.pollenCount}
        fireflyCount={tierConfig.fireflyCount}
        reducedMotion={reducedMotion}
      />
    </group>
  );
}
