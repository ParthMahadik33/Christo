"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor, useTexture } from "@react-three/drei";
import { SCENE_01_CONFIG, type QualityTier } from "@/config/scene01Config";
import {
  colorToRgb,
  colorToRgba,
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

export interface SunflowerWorldCanvasProps {
  reducedMotion: boolean;
  transitionBoostRef: React.MutableRefObject<number>;
  overlayContainerRef: React.RefObject<HTMLDivElement | null>;
  onReady: () => void;
  onWebGLFailure: () => void;
  onTierChange?: (tier: QualityTier) => void;
}

interface WorldInnerProps {
  tier: QualityTier;
  reducedMotion: boolean;
  transitionBoostRef: React.MutableRefObject<number>;
  overlayContainerRef: React.RefObject<HTMLDivElement | null>;
  onReady: () => void;
}

function WorldInner({
  tier,
  reducedMotion,
  transitionBoostRef,
  overlayContainerRef,
  onReady,
}: WorldInnerProps) {
  const { camera, gl, scene, size } = useThree();
  const tierConfig = SCENE_01_CONFIG.tiers[tier];

  const envRef = useRef<InterpolatedEnvironment>(sharedSceneClock.state);
  const sunLightRef = useRef<THREE.DirectionalLight>(null);
  const moonLightRef = useRef<THREE.DirectionalLight>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);
  const fillLightRef = useRef<THREE.DirectionalLight>(null);
  const fogRef = useRef<THREE.Fog>(null);
  const readyFiredRef = useRef(false);
  const lastDomSyncRef = useRef(0);

  // Shared GPU wind & translucency uniforms (single clock source)
  const sharedUniforms = useMemo<SharedWindAndLightUniforms>(
    () => createSharedBotanicalUniforms(),
    []
  );

  // Load local custom botanical PBR texture maps once and share across Hero, Midground & Far layers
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
  }, [petalAlbedo, diskAlbedo, leafAlbedo, stemAlbedo, stemNormal]);

  // Construct shared PBR materials with hierarchical wind & warm backlit translucency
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

  // Responsive portrait vs landscape camera setup on viewport / orientation changes
  const isPortrait = size.height >= size.width;
  const camSpec = isPortrait
    ? SCENE_01_CONFIG.camera.portrait
    : SCENE_01_CONFIG.camera.landscape;

  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera;
    if (persp.isPerspectiveCamera) {
      persp.fov = camSpec.fov;
      persp.updateProjectionMatrix();
    }
  }, [camera, camSpec.fov]);

  // Pause shared clock cleanly when page visibility is hidden; resume without time jump
  useEffect(() => {
    const onVisChange = () => {
      sharedSceneClock.setPaused(document.hidden);
    };
    document.addEventListener("visibilitychange", onVisChange);
    return () => document.removeEventListener("visibilitychange", onVisChange);
  }, []);

  const lookTargetRef = useRef(new THREE.Vector3());

  useFrame(() => {
    const now = performance.now();
    const env = sharedSceneClock.tick(now, reducedMotion);
    envRef.current = env;

    const boost = transitionBoostRef.current;

    // 1. Update shared botanical wind & light uniforms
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
    sharedUniforms.uTranslucency.value = env.translucencyStrength + boost * 0.45;
    sharedUniforms.uBurstBoost.value = boost;

    // 2. Update coherent scene lights
    if (sunLightRef.current) {
      sunLightRef.current.position.copy(env.sunDirection).multiplyScalar(28);
      sunLightRef.current.color.copy(env.sunColor);
      sunLightRef.current.intensity = env.sunIntensity + boost * 0.9;
    }

    if (moonLightRef.current) {
      // Elevate moonlight slightly so it softly illuminates petals & leaves without grazing-angle floor glare
      moonLightRef.current.position.set(
        env.moonDirection.x * 26,
        Math.max(14, env.moonDirection.y * 32),
        env.moonDirection.z * 22
      );
      moonLightRef.current.color.copy(env.moonColor);
      moonLightRef.current.intensity = env.moonIntensity;
    }

    if (hemiLightRef.current) {
      hemiLightRef.current.color.copy(env.hemiSkyColor);
      hemiLightRef.current.groundColor.copy(env.hemiGroundColor);
      hemiLightRef.current.intensity = env.hemiIntensity + boost * 0.25;
    }

    if (fillLightRef.current) {
      fillLightRef.current.color.copy(env.fillColor);
      fillLightRef.current.intensity = env.fillIntensity + boost * 0.25;
    }

    // 3. Update aerial perspective fog & exposure
    if (fogRef.current) {
      fogRef.current.color.copy(env.fogColor);
      fogRef.current.near = env.fogNear;
      fogRef.current.far = env.fogFar;
    }
    gl.toneMappingExposure = env.exposure + boost * 0.16;
    scene.background = env.fogColor;

    // 4. Subtle, calm human-scale camera breathing drift (plus gentle forward glide on NEXT transition)
    const driftScale = reducedMotion ? 0.1 : 1.0;
    const tDrift = env.elapsedSeconds * SCENE_01_CONFIG.camera.driftSpeed;
    const dx = Math.sin(tDrift) * SCENE_01_CONFIG.camera.driftX * driftScale;
    const dy = Math.cos(tDrift * 0.73) * SCENE_01_CONFIG.camera.driftY * driftScale;
    const forwardPush = boost * 1.15;

    camera.position.set(
      camSpec.position[0] + dx,
      camSpec.position[1] + dy + boost * 0.08,
      camSpec.position[2] - forwardPush
    );
    lookTargetRef.current.set(
      camSpec.lookAt[0] + dx * 0.2,
      camSpec.lookAt[1] - boost * 0.15,
      camSpec.lookAt[2]
    );
    camera.lookAt(lookTargetRef.current);

    // 5. Sync HTML overlay color tokens directly via CSS variables (zero React setState per frame!)
    if (overlayContainerRef.current && now - lastDomSyncRef.current > 45) {
      lastDomSyncRef.current = now;
      const el = overlayContainerRef.current;
      el.style.setProperty("--title-color", colorToRgb(env.titleColor));
      el.style.setProperty(
        "--title-glow",
        colorToRgba(env.titleGlowColor, env.titleGlowAlpha)
      );
      el.style.setProperty(
        "--btn-bg",
        colorToRgba(env.buttonBg, env.buttonBgAlpha)
      );
      el.style.setProperty("--btn-text", colorToRgb(env.buttonText));
      el.style.setProperty(
        "--btn-border",
        colorToRgba(env.buttonBorder, env.buttonBorderAlpha)
      );
      el.dataset.phase = env.phaseLabel;
    }

    if (!readyFiredRef.current) {
      readyFiredRef.current = true;
      onReady();
    }
  });

  return (
    <>
      <fog ref={fogRef} attach="fog" args={["#f3cdb8", 12, 62]} />

      {/* Sky dome with sun, moon, sparse stars, and seamlessly looping clouds */}
      <SkyDome envRef={envRef} />

      {/* Primary sun directional light (sole shadow caster for mobile efficiency) */}
      <directionalLight
        ref={sunLightRef}
        position={[-12, 6, -24]}
        intensity={2.05}
        color="#ffd19e"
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

      {/* Restrained moonlight directional light at night (no shadow map cost) */}
      <directionalLight
        ref={moonLightRef}
        position={[10, 14, -22]}
        intensity={0}
        color="#d5e4ff"
      />

      {/* Soft front-sky fill bounce so facing flower petals and seed disks glow warmly */}
      <directionalLight
        ref={fillLightRef}
        position={[4, 7, 14]}
        intensity={0.65}
        color="#ffe3cc"
      />

      {/* Coherent hemisphere sky/meadow ambient illumination */}
      <hemisphereLight
        ref={hemiLightRef}
        args={["#f7d7cf", "#5c6137", 1.05]}
      />

      {/* Undulating meadow terrain + distant hills + CC0 instanced grass */}
      <MeadowTerrain
        grassCount={tierConfig.grassCount}
        receiveShadow={tierConfig.castShadows}
        sharedUniforms={sharedUniforms}
      />

      {/* Detailed foreground framing hero sunflowers */}
      <SunflowerHero
        materials={sunflowerMaterials}
        castShadow={tierConfig.castShadows}
      />

      {/* Tiered GPU-instanced midground and distant sunflower meadow */}
      <SunflowerField
        midgroundCount={tierConfig.midgroundCount}
        farFieldCount={tierConfig.farFieldCount}
        materials={sunflowerMaterials}
        castShadow={tierConfig.castShadows}
      />

      {/* Subtle sunlit pollen motes (day) & sparse low-field fireflies (night) */}
      <Atmosphere
        envRef={envRef}
        pollenCount={tierConfig.pollenCount}
        fireflyCount={tierConfig.fireflyCount}
        reducedMotion={reducedMotion}
      />
    </>
  );
}

export default function SunflowerWorldCanvas({
  reducedMotion,
  transitionBoostRef,
  overlayContainerRef,
  onReady,
  onWebGLFailure,
  onTierChange,
}: SunflowerWorldCanvasProps) {
  const [tier, setTier] = useState<QualityTier>("high");
  const [dpr, setDpr] = useState<number>(1.35);

  useEffect(() => {
    const isSmallMobile =
      typeof window !== "undefined" && window.innerWidth <= 440;
    const cap = isSmallMobile
      ? SCENE_01_CONFIG.tiers.high.maxDpr
      : Math.min(1.75, window.devicePixelRatio || 1.5);
    setDpr(Math.min(window.devicePixelRatio || 1, cap));
  }, []);

  const handleDecline = () => {
    setTier((prev) => {
      if (prev === "high") {
        onTierChange?.("balanced");
        setDpr(SCENE_01_CONFIG.tiers.balanced.maxDpr);
        return "balanced";
      }
      return prev;
    });
  };

  const handleIncline = () => {
    setDpr((prev) => Math.min(SCENE_01_CONFIG.tiers.high.maxDpr, prev + 0.1));
  };

  return (
    <div
      className="fixed inset-0 h-full w-full overflow-hidden"
      aria-hidden="true"
    >
      <Canvas
        shadows={tier === "high" ? "percentage" : false}
        dpr={dpr}
        camera={{
          position: [...SCENE_01_CONFIG.camera.portrait.position],
          fov: SCENE_01_CONFIG.camera.portrait.fov,
          near: 0.15,
          far: 220,
        }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.04,
          alpha: false,
        }}
        onCreated={({ gl }) => {
          const dom = gl.domElement;
          const handleContextLost = (e: Event) => {
            e.preventDefault();
            onWebGLFailure();
          };
          dom.addEventListener("webglcontextlost", handleContextLost, false);
        }}
      >
        <PerformanceMonitor
          onDecline={handleDecline}
          onIncline={handleIncline}
          flipflops={2}
          onFallback={handleDecline}
        />
        <Suspense fallback={null}>
          <WorldInner
            tier={tier}
            reducedMotion={reducedMotion}
            transitionBoostRef={transitionBoostRef}
            overlayContainerRef={overlayContainerRef}
            onReady={onReady}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}
