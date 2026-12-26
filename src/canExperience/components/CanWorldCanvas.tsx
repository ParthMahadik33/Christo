"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Lightformer,
  PerformanceMonitor,
} from "@react-three/drei";
import gsap from "gsap";
import { CAN_SCENE_CONFIG } from "@/config/canSceneConfig";
import type { CanExperiencePhase } from "@/canExperience/canStateStore";
import { canAudio } from "@/canExperience/canAudio";
import {
  RedBullCan,
  type RedBullCanRefs,
} from "@/canExperience/components/RedBullCan";

export interface CanWorldCanvasProps {
  phase: CanExperiencePhase;
  reducedMotion: boolean;
  apertureVeilRef: React.RefObject<HTMLDivElement | null>;
  experienceRootRef: React.RefObject<HTMLDivElement | null>;
  onPullTabInteract: () => void;
  onTabHoverChange?: (hovered: boolean) => void;
  onSceneReady: () => void;
  onOpeningComplete: () => void;
  onWebGLFailure: () => void;
}

interface StudioSceneInnerProps {
  phase: CanExperiencePhase;
  reducedMotion: boolean;
  condensationCount: number;
  apertureVeilRef: React.RefObject<HTMLDivElement | null>;
  experienceRootRef: React.RefObject<HTMLDivElement | null>;
  onPullTabInteract: () => void;
  onTabHoverChange?: (hovered: boolean) => void;
  onSceneReady: () => void;
  onOpeningComplete: () => void;
}

/**
 * Ambient subtle midnight-silver floating motes in the background studio air
 * (restrained, luxury atmosphere — zero bright sparkles or nature imagery).
 */
function StudioAirMotes({ reducedMotion }: { reducedMotion: boolean }) {
  const ptsRef = useRef<THREE.Points>(null);
  const count = 42;

  const { geom, mat } = useRef(() => {
    let s = 1207;
    const rng = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rng() - 0.5) * 6.5;
      pos[i * 3 + 1] = (rng() - 0.5) * 5.2;
      pos[i * 3 + 2] = -2.2 - rng() * 3.5;
      phase[i] = rng() * Math.PI * 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: 1.5 },
      },
      vertexShader: /* glsl */ `
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vGlow;
        void main() {
          vec3 p = position;
          p.y += sin(uTime * 0.35 + aPhase) * 0.14;
          p.x += cos(uTime * 0.28 + aPhase * 1.3) * 0.1;
          vGlow = 0.45 + 0.55 * sin(uTime * 0.7 + aPhase * 2.1);
          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = clamp((10.0 * uPixelRatio) / max(1.0, -mvPos.z), 1.5, 6.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision mediump float;
        varying float vGlow;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float a = pow(1.0 - d * 2.0, 2.2) * vGlow * 0.28;
          gl_FragColor = vec4(0.76, 0.85, 0.99, a);
        }
      `,
    });
    return { geom: g, mat: m };
  }).current();

  useEffect(() => {
    return () => {
      geom.dispose();
      mat.dispose();
    };
  }, [geom, mat]);

  useFrame(({ clock, gl }) => {
    if (!ptsRef.current) return;
    mat.uniforms.uTime.value = reducedMotion ? 0 : clock.getElapsedTime();
    mat.uniforms.uPixelRatio.value = gl.getPixelRatio();
  });

  return <points ref={ptsRef} geometry={geom} material={mat} frustumCulled={false} />;
}

function StudioSceneInner({
  phase,
  reducedMotion,
  condensationCount,
  apertureVeilRef,
  experienceRootRef,
  onPullTabInteract,
  onTabHoverChange,
  onSceneReady,
  onOpeningComplete,
}: StudioSceneInnerProps) {
  const { camera, size } = useThree();
  const isPortrait = size.height >= size.width;
  const baseCam = isPortrait
    ? CAN_SCENE_CONFIG.camera.portrait
    : CAN_SCENE_CONFIG.camera.landscape;

  const rootGroup = useRef<THREE.Group>(null);
  const pullTabPivot = useRef<THREE.Group>(null);
  const scoredPanelPivot = useRef<THREE.Group>(null);
  const burstAgeRef = useRef<number>(-1);
  const texturesLoadedRef = useRef(false);
  const readySentRef = useRef(false);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);

  // Camera rig proxy animated cleanly by GSAP during the 5-step opening sequence
  const camStateRef = useRef({
    px: baseCam.position[0] as number,
    py: baseCam.position[1] as number,
    pz: baseCam.position[2] as number,
    lx: baseCam.lookAt[0] as number,
    ly: baseCam.lookAt[1] as number,
    lz: baseCam.lookAt[2] as number,
    fov: baseCam.fov as number,
    manualControl: false,
  });

  const canRefs: RedBullCanRefs = {
    rootGroup,
    pullTabPivot,
    scoredPanelPivot,
  };

  // Optional dev-only preview query param (?preview=opened_closeup) to inspect the opened tab & aperture directly
  const previewOpenedRef = useRef(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("preview") === "opened_closeup") {
      previewOpenedRef.current = true;
    }
  }, []);

  // Responsive framing when viewport orientation changes in idle/ready state
  useEffect(() => {
    const persp = camera as THREE.PerspectiveCamera;
    if (phase === "loading" || phase === "ready") {
      camStateRef.current.px = baseCam.position[0];
      camStateRef.current.py = baseCam.position[1];
      camStateRef.current.pz = baseCam.position[2];
      camStateRef.current.lx = baseCam.lookAt[0];
      camStateRef.current.ly = baseCam.lookAt[1];
      camStateRef.current.lz = baseCam.lookAt[2];
      camStateRef.current.fov = baseCam.fov;
      camStateRef.current.manualControl = false;

      if (previewOpenedRef.current) {
        // Inspection pose: macro close-up showing lifted pull-tab, hinged scored panel, dark aperture & fizz
        camStateRef.current.px = 0.14;
        camStateRef.current.py = 2.02;
        camStateRef.current.pz = 1.32;
        camStateRef.current.lx = 0;
        camStateRef.current.ly = 1.25;
        camStateRef.current.lz = 0.14;
        camStateRef.current.manualControl = true;
        if (pullTabPivot.current) pullTabPivot.current.rotation.x = 0.62;
        if (scoredPanelPivot.current) scoredPanelPivot.current.rotation.x = 1.32;
        burstAgeRef.current = 0.36;
      } else {
        if (pullTabPivot.current) pullTabPivot.current.rotation.x = 0;
        if (scoredPanelPivot.current) scoredPanelPivot.current.rotation.x = 0;
        burstAgeRef.current = -1;
        if (apertureVeilRef.current) {
          apertureVeilRef.current.style.opacity = "0";
        }
      }

      if (persp.isPerspectiveCamera) {
        persp.fov = camStateRef.current.fov;
        persp.updateProjectionMatrix();
      }
    }
  }, [camera, baseCam, phase, apertureVeilRef]);

  // Deterministic 5-Step GSAP Pull-Tab Opening Choreography
  useEffect(() => {
    if (phase !== "opening") return;

    const root = rootGroup.current;
    const tab = pullTabPivot.current;
    const panel = scoredPanelPivot.current;
    if (!root || !tab || !panel) return;

    timelineRef.current?.kill();
    const cs = camStateRef.current;
    cs.manualControl = true;

    const speed = reducedMotion ? 0.45 : 1.0;
    const soundPlayed = { done: false };
    const burstTriggered = { done: false };

    const tl = gsap.timeline({
      onComplete: () => {
        onOpeningComplete();
      },
    });
    timelineRef.current = tl;

    // Reset can subtly to crisp hero facing angle for mechanical clarity
    tl.to(
      root.rotation,
      {
        x: 0,
        y: -0.14,
        z: 0,
        duration: 0.9 * speed,
        ease: "power2.inOut",
      },
      0
    );
    tl.to(
      root.position,
      {
        x: 0,
        y: 0,
        z: 0,
        duration: 0.9 * speed,
        ease: "power2.inOut",
      },
      0
    );

    // STEP 1 (0.0s -> 1.05s): Smooth macro camera close-up focused on the aluminium pull-tab
    tl.to(
      cs,
      {
        px: CAN_SCENE_CONFIG.camera.closeup.position[0],
        py: CAN_SCENE_CONFIG.camera.closeup.position[1],
        pz: CAN_SCENE_CONFIG.camera.closeup.position[2],
        lx: CAN_SCENE_CONFIG.camera.closeup.lookAt[0],
        ly: CAN_SCENE_CONFIG.camera.closeup.lookAt[1],
        lz: CAN_SCENE_CONFIG.camera.closeup.lookAt[2],
        fov: 34,
        duration: 1.05 * speed,
        ease: "power3.inOut",
      },
      0
    );

    // STEP 2 (1.02s -> 1.85s): Mechanical pull-tab hinge rotation around rivet fulcrum
    // Stage 2a: Slight initial metallic tension engagement before the score cracks
    tl.to(
      tab.rotation,
      {
        x: 0.24,
        duration: 0.24 * speed,
        ease: "power2.out",
      },
      1.02 * speed
    );
    // Stage 2b: Crisp lever lift cracking the seal open (+58 deg)
    tl.to(
      tab.rotation,
      {
        x: 1.02,
        duration: 0.34 * speed,
        ease: "power3.inOut",
        onStart: () => {
          if (!soundPlayed.done) {
            soundPlayed.done = true;
            canAudio.playCanOpenSound();
          }
        },
      },
      1.26 * speed
    );
    // Stage 2c: Realistic slight spring-back resting lifted above the lid (never disappears!)
    tl.to(
      tab.rotation,
      {
        x: 0.34,
        duration: 0.42 * speed,
        ease: "power2.out",
      },
      1.66 * speed
    );

    // STEP 3 (1.32s -> 1.82s): Scored aluminium panel reacts to lever nose & hinges downward into dark aperture
    tl.to(
      panel.rotation,
      {
        x: 1.36, // +78 deg downward into dark interior chamber
        duration: 0.44 * speed,
        ease: "power3.out",
        onStart: () => {
          // STEP 4: Controlled carbonation fizz & delicate mist burst right as seal breaks
          if (!burstTriggered.done) {
            burstTriggered.done = true;
            burstAgeRef.current = 0;
          }
        },
      },
      1.32 * speed
    );

    // Slight reactive micro-recoil on the can body when the pressurized seal pops
    tl.to(
      root.position,
      {
        y: -0.022,
        duration: 0.1 * speed,
        ease: "power2.out",
      },
      1.34 * speed
    ).to(
      root.position,
      {
        y: 0,
        duration: 0.36 * speed,
        ease: "elastic.out(1, 0.55)",
      },
      1.44 * speed
    );

    // STEP 5 (2.30s -> 4.45s): Smooth camera glide over & down into the dark aperture until it fills the frame
    tl.to(
      cs,
      {
        px: CAN_SCENE_CONFIG.camera.apertureEntry.position[0],
        py: CAN_SCENE_CONFIG.camera.apertureEntry.position[1],
        pz: CAN_SCENE_CONFIG.camera.apertureEntry.position[2],
        lx: CAN_SCENE_CONFIG.camera.apertureEntry.lookAt[0],
        ly: CAN_SCENE_CONFIG.camera.apertureEntry.lookAt[1],
        lz: CAN_SCENE_CONFIG.camera.apertureEntry.lookAt[2],
        fov: 32,
        duration: 1.05 * speed,
        ease: "power2.inOut",
      },
      2.28 * speed
    ).to(
      cs,
      {
        px: CAN_SCENE_CONFIG.camera.apertureFill.position[0],
        py: CAN_SCENE_CONFIG.camera.apertureFill.position[1],
        pz: CAN_SCENE_CONFIG.camera.apertureFill.position[2],
        lx: CAN_SCENE_CONFIG.camera.apertureFill.lookAt[0],
        ly: CAN_SCENE_CONFIG.camera.apertureFill.lookAt[1],
        lz: CAN_SCENE_CONFIG.camera.apertureFill.lookAt[2],
        fov: 28,
        duration: 1.05 * speed,
        ease: "power3.in",
      },
      3.3 * speed
    );

    // Smooth dark aperture fill veil right as the opening envelops the viewport
    if (apertureVeilRef.current) {
      tl.to(
        apertureVeilRef.current,
        {
          opacity: 1,
          duration: 0.72 * speed,
          ease: "power2.inOut",
        },
        3.62 * speed
      );
    }

    return () => {
      tl.kill();
    };
  }, [phase, reducedMotion, apertureVeilRef, onOpeningComplete]);

  const handleTexturesReady = useCallback(() => {
    texturesLoadedRef.current = true;
  }, []);

  const lookVec = useRef(new THREE.Vector3());
  const tabProjVec = useRef(new THREE.Vector3());
  const lastTabProjSyncRef = useRef(0);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(0.05, delta);
    const t = clock.getElapsedTime();

    // Advance fizz age when active (keep frozen in dev preview pose)
    if (burstAgeRef.current >= 0 && !previewOpenedRef.current) {
      burstAgeRef.current += dt;
    }

    // Subtle luxury idle breathing & gentle yaw sway (never spins continuously)
    if (
      rootGroup.current &&
      (phase === "ready" || phase === "loading") &&
      !previewOpenedRef.current
    ) {
      const m = reducedMotion ? 0.15 : 1.0;
      rootGroup.current.rotation.y =
        Math.sin(t * CAN_SCENE_CONFIG.can.idleYawSpeed) *
          CAN_SCENE_CONFIG.can.idleYawAmplitude *
          m -
        0.08;
      rootGroup.current.rotation.z = Math.sin(t * 0.35 + 0.6) * 0.018 * m;
      rootGroup.current.position.y =
        Math.sin(t * CAN_SCENE_CONFIG.can.idleFloatSpeed) *
        CAN_SCENE_CONFIG.can.idleFloatAmplitude *
        m;
    }

    // Apply current camera coordinates & FOV
    const cs = camStateRef.current;
    const persp = camera as THREE.PerspectiveCamera;
    camera.position.set(cs.px, cs.py, cs.pz);
    lookVec.current.set(cs.lx, cs.ly, cs.lz);
    camera.lookAt(lookVec.current);
    if (persp.isPerspectiveCamera && Math.abs(persp.fov - cs.fov) > 0.05) {
      persp.fov = cs.fov;
      persp.updateProjectionMatrix();
    }

    // Project exact 3D pull-tab anchor into 2D viewport coordinates so the tap hint always points directly at the tab
    const nowMs = performance.now();
    if (
      experienceRootRef.current &&
      (phase === "ready" || phase === "loading") &&
      nowMs - lastTabProjSyncRef.current > 60
    ) {
      lastTabProjSyncRef.current = nowMs;
      const canY = rootGroup.current ? rootGroup.current.position.y : 0;
      tabProjVec.current.set(0, CAN_SCENE_CONFIG.can.lidY + 0.09 + canY, 0.02);
      tabProjVec.current.project(camera);
      const sx = ((tabProjVec.current.x + 1) * 0.5) * 100;
      const sy = ((1 - tabProjVec.current.y) * 0.5) * 100;
      experienceRootRef.current.style.setProperty("--tab-x", `${sx.toFixed(2)}%`);
      experienceRootRef.current.style.setProperty("--tab-y", `${sy.toFixed(2)}%`);
    }

    if (texturesLoadedRef.current && !readySentRef.current) {
      readySentRef.current = true;
      onSceneReady();
    }
  });

  return (
    <>
      {/* Studio PMREM environment map with vertical softbox reflection strips for photorealistic aluminium */}
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#040814"]} />
        {/* Tall vertical cool-silver key reflection strip on left flank */}
        <Lightformer
          form="rect"
          intensity={3.6}
          color="#dceaff"
          scale={[1.4, 7.5, 1]}
          position={[-4.2, 0.8, 2.8]}
          target={[0, 0, 0]}
        />
        {/* Tall vertical warm-champagne reflection strip on right flank */}
        <Lightformer
          form="rect"
          intensity={3.1}
          color="#ffe7cc"
          scale={[1.2, 7.2, 1]}
          position={[4.2, 0.6, 2.6]}
          target={[0, 0, 0]}
        />
        {/* Crisp thin silver highlight rim strip directly behind-left */}
        <Lightformer
          form="rect"
          intensity={4.2}
          color="#4d88ff"
          scale={[0.8, 6.5, 1]}
          position={[-2.6, 1.0, -3.8]}
          target={[0, 0, 0]}
        />
        {/* Overhead studio softbox illuminating the brushed lid, bevelled rim & pull-tab */}
        <Lightformer
          form="ring"
          intensity={2.8}
          color="#eef4ff"
          scale={3.6}
          position={[0.4, 5.2, 1.4]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        {/* Warm champagne rim kicker behind-right */}
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#f7cfa0"
          scale={[1.4, 5.5, 1]}
          position={[3.0, 1.4, -3.2]}
          target={[0, 0, 0]}
        />
      </Environment>

      {/* Controlled luxury studio lighting */}
      <ambientLight intensity={0.22} color="#8ba8d8" />

      {/* Warm champagne front-right key light */}
      <directionalLight
        position={[3.6, 4.4, 4.2]}
        intensity={1.75}
        color="#ffebd2"
        castShadow
        shadow-mapSize-width={512}
        shadow-mapSize-height={512}
        shadow-camera-near={1}
        shadow-camera-far={14}
        shadow-camera-left={-2}
        shadow-camera-right={2}
        shadow-camera-top={2.5}
        shadow-camera-bottom={-2.5}
        shadow-bias={-0.0004}
      />

      {/* Cool cobalt-blue rim light sculpting the left metallic edge */}
      <directionalLight
        position={[-4.2, 2.8, -2.6]}
        intensity={2.1}
        color="#5690ff"
      />

      {/* Crisp overhead accent light catching the bevelled aluminium pull-tab */}
      <pointLight
        position={[0.3, 3.2, 1.2]}
        intensity={4.2}
        distance={8}
        decay={2}
        color="#f0f5ff"
      />

      {/* Subtle studio air motes */}
      <StudioAirMotes reducedMotion={reducedMotion} />

      {/* Hero 3D Red Bull Can */}
      <RedBullCan
        refs={canRefs}
        burstAgeRef={burstAgeRef}
        condensationCount={condensationCount}
        interactive={phase === "ready"}
        reducedMotion={reducedMotion}
        onPullTabInteract={onPullTabInteract}
        onTabHoverChange={onTabHoverChange}
        onTexturesReady={handleTexturesReady}
      />

      {/* Grounded soft studio reflection shadow directly beneath the can */}
      <ContactShadows
        position={[0, -1.44, 0]}
        opacity={0.55}
        scale={4.2}
        blur={2.4}
        far={2.6}
        resolution={256}
        color="#02050f"
      />
    </>
  );
}

export default function CanWorldCanvas({
  phase,
  reducedMotion,
  apertureVeilRef,
  experienceRootRef,
  onPullTabInteract,
  onTabHoverChange,
  onSceneReady,
  onOpeningComplete,
  onWebGLFailure,
}: CanWorldCanvasProps) {
  const [condensationCount, setCondensationCount] = useState<number>(
    CAN_SCENE_CONFIG.performance.condensationCountHigh
  );
  const [dpr, setDpr] = useState<number>(1.35);

  useEffect(() => {
    const isMobile = typeof window !== "undefined" && window.innerWidth <= 500;
    const cap = isMobile
      ? CAN_SCENE_CONFIG.performance.mobileMaxDpr
      : CAN_SCENE_CONFIG.performance.desktopMaxDpr;
    setDpr(Math.min(window.devicePixelRatio || 1, cap));
  }, []);

  const handleDecline = () => {
    setCondensationCount(CAN_SCENE_CONFIG.performance.condensationCountBalanced);
    setDpr(1.15);
  };

  return (
    <div className="fixed inset-0 z-10 h-full w-full overflow-hidden">
      <Canvas
        shadows="percentage"
        dpr={dpr}
        camera={{
          position: [...CAN_SCENE_CONFIG.camera.portrait.position],
          fov: CAN_SCENE_CONFIG.camera.portrait.fov,
          near: 0.08,
          far: 40,
        }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
        onCreated={({ gl }) => {
          const dom = gl.domElement;
          dom.addEventListener(
            "webglcontextlost",
            (e) => {
              e.preventDefault();
              onWebGLFailure();
            },
            false
          );
        }}
      >
        <PerformanceMonitor
          onDecline={handleDecline}
          onFallback={handleDecline}
          flipflops={2}
        />
        <Suspense fallback={null}>
          <StudioSceneInner
            phase={phase}
            reducedMotion={reducedMotion}
            condensationCount={condensationCount}
            apertureVeilRef={apertureVeilRef}
            experienceRootRef={experienceRootRef}
            onPullTabInteract={onPullTabInteract}
            onTabHoverChange={onTabHoverChange}
            onSceneReady={onSceneReady}
            onOpeningComplete={onOpeningComplete}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}
