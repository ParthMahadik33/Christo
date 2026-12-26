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
import { SCENE_01_CONFIG, type QualityTier } from "@/config/scene01Config";
import { JOURNEY_CONFIG } from "@/journey/journeyConfig";
import type { CanExperiencePhase } from "@/canExperience/canStateStore";
import { canAudio } from "@/canExperience/canAudio";
import {
  RedBullCan,
  type RedBullCanRefs,
} from "@/canExperience/components/RedBullCan";
import {
  MetallicTunnel,
  type TunnelAnimState,
} from "@/journey/components/MetallicTunnel";
import {
  SunflowerUniverseLayer,
  type SunflowerLayerControl,
} from "@/journey/components/SunflowerUniverseLayer";

export interface UnifiedJourneyCanvasProps {
  phase: CanExperiencePhase;
  reducedMotion: boolean;
  studioBgRef: React.RefObject<HTMLDivElement | null>;
  experienceRootRef: React.RefObject<HTMLDivElement | null>;
  onPullTabInteract: () => void;
  onTabHoverChange?: (hovered: boolean) => void;
  onCanSceneReady: () => void;
  onCanOpened: () => void;
  onJourneyComplete: () => void;
  onWebGLFailure: () => void;
}

interface UnifiedInnerProps {
  phase: CanExperiencePhase;
  reducedMotion: boolean;
  tier: QualityTier;
  condensationCount: number;
  studioBgRef: React.RefObject<HTMLDivElement | null>;
  experienceRootRef: React.RefObject<HTMLDivElement | null>;
  onPullTabInteract: () => void;
  onTabHoverChange?: (hovered: boolean) => void;
  onCanSceneReady: () => void;
  onCanOpened: () => void;
  onJourneyComplete: () => void;
}

function StudioAirMotes({
  visible,
  reducedMotion,
}: {
  visible: boolean;
  reducedMotion: boolean;
}) {
  const ptsRef = useRef<THREE.Points>(null);
  const count = 38;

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
    ptsRef.current.visible = visible;
    if (!visible) return;
    mat.uniforms.uTime.value = reducedMotion ? 0 : clock.getElapsedTime();
    mat.uniforms.uPixelRatio.value = gl.getPixelRatio();
  });

  return <points ref={ptsRef} geometry={geom} material={mat} frustumCulled={false} />;
}

function UnifiedInner({
  phase,
  reducedMotion,
  tier,
  condensationCount,
  studioBgRef,
  experienceRootRef,
  onPullTabInteract,
  onTabHoverChange,
  onCanSceneReady,
  onCanOpened,
  onJourneyComplete,
}: UnifiedInnerProps) {
  const { camera, scene, size } = useThree();
  const isPortrait = size.height >= size.width;
  const baseCanCam = isPortrait
    ? CAN_SCENE_CONFIG.camera.portrait
    : CAN_SCENE_CONFIG.camera.landscape;
  const targetSunflowerCam = isPortrait
    ? SCENE_01_CONFIG.camera.portrait
    : SCENE_01_CONFIG.camera.landscape;

  // Can stage refs
  const canStageRef = useRef<THREE.Group>(null);
  const rootGroup = useRef<THREE.Group>(null);
  const pullTabPivot = useRef<THREE.Group>(null);
  const scoredPanelPivot = useRef<THREE.Group>(null);
  const burstAgeRef = useRef<number>(-1);
  const studioAmbientRef = useRef<THREE.AmbientLight>(null);
  const studioKeyRef = useRef<THREE.DirectionalLight>(null);
  const studioRimRef = useRef<THREE.DirectionalLight>(null);
  const studioTopRef = useRef<THREE.PointLight>(null);

  // Tunnel & Sunflower universe shared animated control refs (zero per-frame React setState!)
  const tunnelStateRef = useRef<TunnelAnimState>({
    visible: false,
    warmth: 0,
    portalGlow: 0.2,
    portalReveal: 0,
    streakIntensity: 0,
    opacity: 0,
    exitBurstAge: -1,
  });

  const sunflowerControlRef = useRef<SunflowerLayerControl>({
    visible: false,
    lightBlend: 0,
    ownsCamera: false,
  });

  // Mount SunflowerUniverseLayer in background right after Scene 01 loads so textures/shaders pre-warm!
  const [mountSunflowerPreload, setMountSunflowerPreload] = useState(false);
  const texturesLoadedRef = useRef(false);
  const readySentRef = useRef(false);
  const openingTlRef = useRef<gsap.core.Timeline | null>(null);
  const journeyTlRef = useRef<gsap.core.Timeline | null>(null);
  const studioLightsGainRef = useRef(1);

  const camStateRef = useRef({
    px: baseCanCam.position[0] as number,
    py: baseCanCam.position[1] as number,
    pz: baseCanCam.position[2] as number,
    lx: baseCanCam.lookAt[0] as number,
    ly: baseCanCam.lookAt[1] as number,
    lz: baseCanCam.lookAt[2] as number,
    fov: baseCanCam.fov as number,
    roll: 0,
  });

  const canRefs: RedBullCanRefs = {
    rootGroup,
    pullTabPivot,
    scoredPanelPivot,
  };

  // Optional dev-only URL scrub (?journeyAt=<seconds>) for crisp shot inspection without altering default UX
  const devScrubSecRef = useRef<number | null>(null);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = new URLSearchParams(window.location.search).get("journeyAt");
    if (raw !== null) {
      const n = Number(raw);
      if (Number.isFinite(n) && n >= 0) {
        devScrubSecRef.current = n;
      }
    }
  }, []);

  // Begin background preloading of the existing Sunflower Universe as soon as Scene 01 is ready
  useEffect(() => {
    if (phase === "ready" || phase === "opening" || phase === "journey" || phase === "sunflower") {
      setMountSunflowerPreload(true);
    }
  }, [phase]);

  // Reset camera & stage cleanly in loading/ready states
  useEffect(() => {
    if (phase !== "loading" && phase !== "ready") return;
    openingTlRef.current?.kill();
    journeyTlRef.current?.kill();

    camStateRef.current.px = baseCanCam.position[0];
    camStateRef.current.py = baseCanCam.position[1];
    camStateRef.current.pz = baseCanCam.position[2];
    camStateRef.current.lx = baseCanCam.lookAt[0];
    camStateRef.current.ly = baseCanCam.lookAt[1];
    camStateRef.current.lz = baseCanCam.lookAt[2];
    camStateRef.current.fov = baseCanCam.fov;
    camStateRef.current.roll = 0;

    if (canStageRef.current) canStageRef.current.visible = true;
    if (rootGroup.current) {
      rootGroup.current.position.set(0, 0, 0);
      rootGroup.current.rotation.set(0, -0.08, 0);
    }
    if (pullTabPivot.current) pullTabPivot.current.rotation.x = 0;
    if (scoredPanelPivot.current) scoredPanelPivot.current.rotation.x = 0;
    burstAgeRef.current = -1;
    studioLightsGainRef.current = 1;
    scene.background = null;
    scene.fog = null;

    if (studioBgRef.current) {
      studioBgRef.current.style.opacity = "1";
    }

    tunnelStateRef.current = {
      visible: false,
      warmth: 0,
      portalGlow: 0.2,
      portalReveal: 0,
      streakIntensity: 0,
      opacity: 0,
      exitBurstAge: -1,
    };
    sunflowerControlRef.current = {
      visible: false,
      lightBlend: 0,
      ownsCamera: false,
    };
  }, [phase, baseCanCam, scene, studioBgRef]);

  // =========================================================================
  // PHASE A — MECHANICAL CAN OPENING ONLY (~2.1s)
  // Completes cleanly FIRST, then invokes onCanOpened() to start Scene 02!
  // =========================================================================
  useEffect(() => {
    if (phase !== "opening") return;

    const root = rootGroup.current;
    const tab = pullTabPivot.current;
    const panel = scoredPanelPivot.current;
    if (!root || !tab || !panel) return;

    openingTlRef.current?.kill();
    const cs = camStateRef.current;
    const speed = reducedMotion ? 0.55 : 1.0;
    const soundPlayed = { done: false };
    const burstTriggered = { done: false };

    const tl = gsap.timeline({
      onComplete: () => {
        onCanOpened();
      },
    });
    openingTlRef.current = tl;

    // Align can straight forward (rotation.y = 0) so the teardrop aperture is dead-center at (0, 1.268, 0.205)
    tl.to(
      root.rotation,
      { x: 0, y: 0, z: 0, duration: 0.9 * speed, ease: "power2.inOut" },
      0
    ).to(
      root.position,
      { x: 0, y: 0, z: 0, duration: 0.9 * speed, ease: "power2.inOut" },
      0
    );

    // Macro close-up onto the physical brushed aluminium pull-tab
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
        duration: 1.0 * speed,
        ease: "power3.inOut",
      },
      0
    );

    // Mechanical pull-tab hinge engagement -> crack lift -> realistic spring-back settle
    tl.to(tab.rotation, { x: 0.24, duration: 0.22 * speed, ease: "power2.out" }, 1.0 * speed)
      .to(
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
        1.22 * speed
      )
      .to(tab.rotation, { x: 0.36, duration: 0.42 * speed, ease: "power2.out" }, 1.62 * speed);

    // Scored aluminium panel hinges cleanly downward into the dark interior aperture
    tl.to(
      panel.rotation,
      {
        x: 1.36,
        duration: 0.44 * speed,
        ease: "power3.out",
        onStart: () => {
          if (!burstTriggered.done) {
            burstTriggered.done = true;
            burstAgeRef.current = 0;
          }
        },
      },
      1.28 * speed
    );

    // Subtle micro-recoil on can body when seal cracks
    tl.to(root.position, { y: -0.02, duration: 0.1 * speed, ease: "power2.out" }, 1.3 * speed)
      .to(root.position, { y: 0, duration: 0.34 * speed, ease: "elastic.out(1, 0.55)" }, 1.4 * speed);

    return () => {
      tl.kill();
    };
  }, [phase, reducedMotion, onCanOpened]);

  // =========================================================================
  // PHASE B — SCENE 02: CONTINUOUS 5-SHOT 8.0-SECOND CAMERA JOURNEY
  // Triggered strictly AFTER pull-tab mechanical opening completes!
  // =========================================================================
  useEffect(() => {
    if (phase !== "journey") return;

    journeyTlRef.current?.kill();
    const cs = camStateRef.current;
    const tState = tunnelStateRef.current;
    const sfCtrl = sunflowerControlRef.current;
    const d = JOURNEY_CONFIG.durations;
    const s = reducedMotion ? 0.65 : 1.0;

    // Trigger continuous atmospheric soundscape crossfade
    if (devScrubSecRef.current === null) {
      canAudio.startJourneyAudio(s);
    }

    const tunnelCenterY = JOURNEY_CONFIG.tunnel.centerY; // 1.98 (exact match to Sunflower Universe!)
    const lightProxy = { studioGain: 1, sfBlend: 0 };
    const bgProxy = { opacity: 1 };
    const darkCobaltBg = new THREE.Color("#030816");
    const warmDawnBg = new THREE.Color("#f0c9b2");

    // Ensure opened can pose is coherent if entered directly via dev scrub
    if (pullTabPivot.current) pullTabPivot.current.rotation.x = 0.36;
    if (scoredPanelPivot.current) scoredPanelPivot.current.rotation.x = 1.36;

    const tl = gsap.timeline({
      onComplete: () => {
        if (devScrubSecRef.current !== null) return;
        // Hand off camera smoothly to existing Sunflower Universe living breathing
        tState.visible = false;
        tState.opacity = 0;
        sfCtrl.visible = true;
        sfCtrl.lightBlend = 1;
        sfCtrl.ownsCamera = true;
        onJourneyComplete();
      },
    });
    journeyTlRef.current = tl;

    // -----------------------------------------------------------------------
    // SHOT 01 (0.0s -> 1.5s): ENTER THE CAN
    // Align directly over the opened teardrop aperture (0, 1.268, 0.205) and
    // descend straight into the aperture center without clipping the can wall.
    // -----------------------------------------------------------------------
    const tShot1End = d.shot01EnterCan * s; // 1.5s
    tl.to(
      cs,
      {
        px: 0,
        py: 1.68,
        pz: 0.44,
        lx: 0,
        ly: 1.15,
        lz: 0.205,
        fov: 38,
        duration: 0.68 * s,
        ease: "power2.inOut",
      },
      0
    )
      .to(
        cs,
        {
          px: 0,
          py: 1.27,
          pz: 0.205,
          lx: 0,
          ly: 0.25,
          lz: 0.205,
          fov: 50,
          duration: 0.82 * s,
          ease: "power2.in",
        },
        0.68 * s
      )
      .to(
        bgProxy,
        {
          opacity: 0,
          duration: 0.55 * s,
          ease: "power2.in",
          onUpdate: () => {
            if (studioBgRef.current) {
              studioBgRef.current.style.opacity = bgProxy.opacity.toFixed(3);
            }
          },
        },
        0.85 * s
      )
      .to(
        lightProxy,
        {
          studioGain: 0,
          duration: 0.45 * s,
          ease: "power2.in",
          onUpdate: () => {
            studioLightsGainRef.current = lightProxy.studioGain;
          },
        },
        1.05 * s
      );

    // -----------------------------------------------------------------------
    // SEAMLESS SPATIAL HANDOFF AT t = 1.5s (Aperture interior -> Metallic Tunnel)
    // Zero black cut: dark cobalt-metallic aperture transitions directly into
    // the shadowed cobalt-silver metallic tunnel aligned along -Z toward the sunflowers!
    // -----------------------------------------------------------------------
    tl.call(
      () => {
        if (canStageRef.current) canStageRef.current.visible = false;
        scene.background = darkCobaltBg;
        tState.visible = true;
        tState.opacity = 1;
        tState.warmth = 0;
        tState.portalGlow = 0.22;
        tState.portalReveal = 0;
        tState.streakIntensity = 0.25;
        tState.exitBurstAge = -1;
        sfCtrl.visible = false;
        sfCtrl.lightBlend = 0;
        sfCtrl.ownsCamera = false;
      },
      undefined,
      tShot1End
    );

    // Snap camera onto tunnel entry corridor right inside the dark metallic interior
    tl.set(
      cs,
      {
        px: 0,
        py: tunnelCenterY,
        pz: 52.4,
        lx: 0,
        ly: tunnelCenterY,
        lz: 0,
        fov: 46,
        roll: 0,
      },
      tShot1End
    );

    // -----------------------------------------------------------------------
    // SHOT 02 (1.5s -> 3.0s): THE METALLIC TUNNEL
    // Monumental silver & deep cobalt-blue reflective architectural passage,
    // floating silver-blue carbonation particles, controlled golden glow far ahead.
    // -----------------------------------------------------------------------
    const tShot2Start = tShot1End; // 1.5s
    const tShot2Dur = d.shot02MetallicTunnel * s; // 1.5s
    const tShot3Start = tShot2Start + tShot2Dur; // 3.0s

    tl.to(
      cs,
      {
        pz: 43.2,
        py: tunnelCenterY + 0.06,
        fov: 48,
        roll: 0.025,
        duration: tShot2Dur,
        ease: "power1.in",
      },
      tShot2Start
    ).to(
      tState,
      {
        warmth: 0.14,
        portalGlow: 0.36,
        streakIntensity: 0.52,
        duration: tShot2Dur,
        ease: "sine.inOut",
      },
      tShot2Start
    );

    // -----------------------------------------------------------------------
    // SHOT 03 (3.0s -> 5.0s): UNIVERSE TRAVEL
    // Smooth accelerated forward glide; silver-blue carbonation particles morph
    // into warm champagne & sunflower-gold; tunnel warms; destination stays hidden!
    // -----------------------------------------------------------------------
    const tShot3Dur = d.shot03UniverseTravel * s; // 2.0s
    const tShot4Start = tShot3Start + tShot3Dur; // 5.0s

    tl.to(
      cs,
      {
        pz: 16.8,
        py: tunnelCenterY - 0.04,
        fov: 54,
        roll: -0.022,
        duration: tShot3Dur,
        ease: "power2.inOut",
      },
      tShot3Start
    ).to(
      tState,
      {
        warmth: 0.84,
        portalGlow: 0.82,
        streakIntensity: 1.0,
        duration: tShot3Dur,
        ease: "power1.inOut",
      },
      tShot3Start
    );

    // -----------------------------------------------------------------------
    // SHOT 04 (5.0s -> 6.5s): THE PORTAL REVEAL
    // Circular golden volumetric exit fills ahead; existing Sunflower Universe
    // reveals gradually right through the circular exit + 3D sunflower-gold burst!
    // -----------------------------------------------------------------------
    const tShot4Dur = d.shot04PortalReveal * s; // 1.5s
    const tShot5Start = tShot4Start + tShot4Dur; // 6.5s

    // Reveal the pre-warmed existing Sunflower Universe right beyond the circular golden portal!
    tl.call(
      () => {
        sfCtrl.visible = true;
        tState.exitBurstAge = 0;
        if (devScrubSecRef.current === null) {
          canAudio.startDestinationMusic();
        }
      },
      undefined,
      tShot4Start
    );

    tl.to(
      cs,
      {
        pz: 10.6,
        py: targetSunflowerCam.position[1],
        lx: targetSunflowerCam.lookAt[0],
        ly: targetSunflowerCam.lookAt[1],
        lz: targetSunflowerCam.lookAt[2],
        fov: 49,
        roll: 0,
        duration: tShot4Dur,
        ease: "power2.out",
      },
      tShot4Start
    )
      .to(
        tState,
        {
          warmth: 1.0,
          portalGlow: 0.95,
          portalReveal: 0.92,
          streakIntensity: 0.25,
          duration: tShot4Dur * 0.85,
          ease: "power2.inOut",
        },
        tShot4Start
      )
      .to(
        lightProxy,
        {
          sfBlend: 0.95,
          duration: tShot4Dur * 0.8,
          ease: "power2.out",
          onUpdate: () => {
            sfCtrl.lightBlend = lightProxy.sfBlend;
            scene.background = darkCobaltBg.clone().lerp(warmDawnBg, lightProxy.sfBlend);
          },
        },
        tShot4Start
      );

    // -----------------------------------------------------------------------
    // SHOT 05 (6.5s -> 8.0s): ENTER THE EXISTING SUNFLOWER UNIVERSE
    // Camera physically exits the circular tunnel portal and decelerates smoothly
    // into the exact initial camera pose of the existing Sunflower Universe!
    // -----------------------------------------------------------------------
    const tShot5Dur = d.shot05EnterSunflowers * s; // 1.5s

    tl.to(
      cs,
      {
        px: targetSunflowerCam.position[0],
        py: targetSunflowerCam.position[1],
        pz: targetSunflowerCam.position[2],
        lx: targetSunflowerCam.lookAt[0],
        ly: targetSunflowerCam.lookAt[1],
        lz: targetSunflowerCam.lookAt[2],
        fov: targetSunflowerCam.fov,
        roll: 0,
        duration: tShot5Dur,
        ease: "power3.out",
      },
      tShot5Start
    )
      .to(
        tState,
        {
          portalReveal: 1.0,
          opacity: 0,
          streakIntensity: 0,
          duration: 0.55 * s,
          ease: "power2.inOut",
        },
        tShot5Start + 0.15 * s
      )
      .to(
        lightProxy,
        {
          sfBlend: 1.0,
          duration: 0.5 * s,
          ease: "power1.out",
          onUpdate: () => {
            sfCtrl.lightBlend = lightProxy.sfBlend;
            scene.background = warmDawnBg;
          },
        },
        tShot5Start
      );

    // Optional dev-only exact scrub (suppressEvents = false so stage handoff callbacks execute cleanly!)
    if (devScrubSecRef.current !== null) {
      const targetSec = devScrubSecRef.current;
      tl.seek(targetSec, false);
      tl.pause();
      if (targetSec >= tShot4Start) {
        tState.exitBurstAge = Math.max(0.18, targetSec - tShot4Start);
      }
    }

    return () => {
      tl.kill();
    };
  }, [
    phase,
    reducedMotion,
    targetSunflowerCam,
    scene,
    studioBgRef,
    onJourneyComplete,
  ]);

  const handleTexturesReady = useCallback(() => {
    texturesLoadedRef.current = true;
  }, []);

  const lookVec = useRef(new THREE.Vector3());
  const tabProjVec = useRef(new THREE.Vector3());
  const lastTabProjSyncRef = useRef(0);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(0.05, delta);
    const t = clock.getElapsedTime();

    if (burstAgeRef.current >= 0) {
      burstAgeRef.current += dt;
    }
    if (tunnelStateRef.current.exitBurstAge >= 0 && devScrubSecRef.current === null) {
      tunnelStateRef.current.exitBurstAge += dt;
    }

    // Scale studio lights smoothly to 0 as camera enters the dark metallic tunnel
    const sg = studioLightsGainRef.current;
    if (studioAmbientRef.current) studioAmbientRef.current.intensity = 0.22 * sg;
    if (studioKeyRef.current) studioKeyRef.current.intensity = 1.75 * sg;
    if (studioRimRef.current) studioRimRef.current.intensity = 2.1 * sg;
    if (studioTopRef.current) studioTopRef.current.intensity = 4.2 * sg;

    // Subtle luxury idle breathing on the Red Bull can during ready/loading
    if (rootGroup.current && (phase === "ready" || phase === "loading")) {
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

    // Apply unified camera rig while Can or Tunnel Journey owns the camera
    if (!sunflowerControlRef.current.ownsCamera) {
      const cs = camStateRef.current;
      const persp = camera as THREE.PerspectiveCamera;
      camera.position.set(cs.px, cs.py, cs.pz);
      lookVec.current.set(cs.lx, cs.ly, cs.lz);
      camera.lookAt(lookVec.current);
      if (Math.abs(cs.roll) > 0.0001) {
        camera.rotation.z += cs.roll;
      }
      if (persp.isPerspectiveCamera && Math.abs(persp.fov - cs.fov) > 0.05) {
        persp.fov = cs.fov;
        persp.updateProjectionMatrix();
      }
    }

    // Project exact 3D pull-tab anchor into 2D viewport CSS vars during ready/loading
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
      const sx = (tabProjVec.current.x + 1) * 0.5 * 100;
      const sy = (1 - tabProjVec.current.y) * 0.5 * 100;
      experienceRootRef.current.style.setProperty("--tab-x", `${sx.toFixed(2)}%`);
      experienceRootRef.current.style.setProperty("--tab-y", `${sy.toFixed(2)}%`);
    }

    if (texturesLoadedRef.current && !readySentRef.current) {
      readySentRef.current = true;
      onCanSceneReady();
    }
  });

  const tunnelParticleCount =
    tier === "high"
      ? JOURNEY_CONFIG.tunnel.particleCountHigh
      : JOURNEY_CONFIG.tunnel.particleCountBalanced;

  return (
    <>
      {/* Studio PMREM environment map illuminating both the Red Bull can & brushed metallic tunnel ribs */}
      <Environment resolution={256} frames={1}>
        <color attach="background" args={["#040814"]} />
        <Lightformer
          form="rect"
          intensity={3.6}
          color="#dceaff"
          scale={[1.4, 7.5, 1]}
          position={[-4.2, 0.8, 2.8]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={3.1}
          color="#ffe7cc"
          scale={[1.2, 7.2, 1]}
          position={[4.2, 0.6, 2.6]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={4.2}
          color="#4d88ff"
          scale={[0.8, 6.5, 1]}
          position={[-2.6, 1.0, -3.8]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={2.8}
          color="#eef4ff"
          scale={3.6}
          position={[0.4, 5.2, 1.4]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#f7cfa0"
          scale={[1.4, 5.5, 1]}
          position={[3.0, 1.4, -3.2]}
          target={[0, 0, 0]}
        />
      </Environment>

      {/* STAGE 1: Existing Red Bull Can Studio Presentation */}
      <group ref={canStageRef} name="RedBullStudioStage">
        <ambientLight ref={studioAmbientRef} intensity={0.22} color="#8ba8d8" />
        <directionalLight
          ref={studioKeyRef}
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
        <directionalLight
          ref={studioRimRef}
          position={[-4.2, 2.8, -2.6]}
          intensity={2.1}
          color="#5690ff"
        />
        <pointLight
          ref={studioTopRef}
          position={[0.3, 3.2, 1.2]}
          intensity={4.2}
          distance={8}
          decay={2}
          color="#f0f5ff"
        />

        <StudioAirMotes
          visible={phase === "ready" || phase === "loading"}
          reducedMotion={reducedMotion}
        />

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

        <ContactShadows
          position={[0, -1.44, 0]}
          opacity={0.55}
          scale={4.2}
          blur={2.4}
          far={2.6}
          resolution={256}
          color="#02050f"
        />
      </group>

      {/* STAGE 2: Procedural Surreal Metallic-to-Golden Tunnel (connects aperture -> sunflower field!) */}
      <MetallicTunnel
        stateRef={tunnelStateRef}
        particleCount={tunnelParticleCount}
        reducedMotion={reducedMotion}
      />

      {/* STAGE 3: Existing Sunflower Universe (preloaded hidden on GPU so reveal has zero pop-in or black frames!) */}
      {mountSunflowerPreload && (
        <Suspense fallback={null}>
          <SunflowerUniverseLayer
            controlRef={sunflowerControlRef}
            tier={tier}
            reducedMotion={reducedMotion}
          />
        </Suspense>
      )}
    </>
  );
}

export default function UnifiedJourneyCanvas({
  phase,
  reducedMotion,
  studioBgRef,
  experienceRootRef,
  onPullTabInteract,
  onTabHoverChange,
  onCanSceneReady,
  onCanOpened,
  onJourneyComplete,
  onWebGLFailure,
}: UnifiedJourneyCanvasProps) {
  const [tier, setTier] = useState<QualityTier>("high");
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
    setTier("balanced");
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
          near: 0.06,
          far: 240,
        }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.06,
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
          <UnifiedInner
            phase={phase}
            reducedMotion={reducedMotion}
            tier={tier}
            condensationCount={condensationCount}
            studioBgRef={studioBgRef}
            experienceRootRef={experienceRootRef}
            onPullTabInteract={onPullTabInteract}
            onTabHoverChange={onTabHoverChange}
            onCanSceneReady={onCanSceneReady}
            onCanOpened={onCanOpened}
            onJourneyComplete={onJourneyComplete}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}
