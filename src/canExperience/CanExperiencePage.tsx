"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { CAN_SCENE_CONFIG } from "@/config/canSceneConfig";
import { canStateStore } from "@/canExperience/canStateStore";
import { canAudio } from "@/canExperience/canAudio";
import { CanLoader } from "@/canExperience/components/CanLoader";
import { CanOverlay } from "@/canExperience/components/CanOverlay";
import { CanFallback } from "@/canExperience/components/CanFallback";

const UnifiedJourneyCanvas = dynamic(
  () => import("@/journey/components/UnifiedJourneyCanvas"),
  { ssr: false }
);

export interface CanExperiencePageProps {
  /** Optional callback invoked once the mechanical can opening completes */
  onCanOpened?: () => void;
  /** Optional callback invoked once the continuous tunnel journey finishes inside the Sunflower Universe */
  onEnteredSunflowerUniverse?: () => void;
}

function detectWebGLSupport(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("fallback") === "1") return false;
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext("webgl", { failIfMajorPerformanceCaveat: false });
    return Boolean(gl);
  } catch {
    return false;
  }
}

/**
 * Unified orchestrator for:
 * - Screen 00: Midnight Loader (genuine asset preloading)
 * - Scene 01: Interactive 3D Red Bull Can presentation + mechanical pull-tab opening
 * - Scene 02: Continuous 5-shot real-time 3D journey through the opened aperture & surreal
 *             metallic-to-golden tunnel emerging directly into the existing Sunflower Universe.
 */
export function CanExperiencePage({
  onCanOpened,
  onEnteredSunflowerUniverse,
}: CanExperiencePageProps) {
  const snapshot = useSyncExternalStore(
    canStateStore.subscribe,
    canStateStore.getSnapshot,
    canStateStore.getSnapshot
  );

  const [webglAvailable, setWebglAvailable] = useState<boolean | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [assetsReady, setAssetsReady] = useState(false);
  const [canvasCompiled, setCanvasCompiled] = useState(false);
  const [tabHovered, setTabHovered] = useState(false);
  const [preloadAttempt, setPreloadAttempt] = useState(0);

  const experienceRootRef = useRef<HTMLDivElement>(null);
  const studioBgRef = useRef<HTMLDivElement>(null);
  const goldenVeilRef = useRef<HTMLDivElement>(null);
  const minLoaderStartRef = useRef<number>(0);

  useEffect(() => {
    const hasGl = detectWebGLSupport();
    setWebglAvailable(hasGl);
    if (!hasGl) {
      setCanvasCompiled(true);
    }

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onMqChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onMqChange);
    return () => mq.removeEventListener("change", onMqChange);
  }, []);

  // Genuine preloading of Scene 01 textures & active studio backdrop during Screen 00 Loader
  useEffect(() => {
    if (canStateStore.getSnapshot().loaderCompleted) {
      setAssetsReady(true);
      setCanvasCompiled(true);
      return;
    }

    let cancelled = false;
    minLoaderStartRef.current = performance.now();
    canStateStore.setError(null);
    canStateStore.setProgress(0.08);

    const isPortrait =
      typeof window !== "undefined" && window.innerHeight >= window.innerWidth;
    const activeBg = isPortrait
      ? CAN_SCENE_CONFIG.backgrounds.portrait
      : CAN_SCENE_CONFIG.backgrounds.landscape;
    const urls: string[] = [...CAN_SCENE_CONFIG.preloadTextures, activeBg];
    let completed = 0;

    const loadImage = (url: string) =>
      new Promise<void>((resolve, reject) => {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
          completed += 1;
          if (!cancelled) {
            canStateStore.setProgress(0.08 + (completed / urls.length) * 0.77);
          }
          resolve();
        };
        img.onerror = () => reject(new Error(`Failed to load ${url}`));
        img.src = url;
      });

    Promise.all(urls.map(loadImage))
      .then(() => {
        if (!cancelled) {
          setAssetsReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          canStateStore.setError(
            "Unable to load scene assets. Please check your connection and retry."
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [preloadAttempt]);

  // Smooth fade from Loader -> Scene 01 once essential assets & shaders are ready
  useEffect(() => {
    if (!assetsReady || !canvasCompiled || snapshot.loaderCompleted) return;

    const params =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : null;

    if (params?.get("holdLoader") === "1") {
      canStateStore.setProgress(0.68);
      return;
    }

    canStateStore.setProgress(1);
    const elapsed = performance.now() - minLoaderStartRef.current;
    const remaining = Math.max(0, 750 - elapsed);
    const timer = window.setTimeout(() => {
      canStateStore.markLoaded();
      // Optional dev-only direct shot scrub (?journeyAt=<seconds>) for visual verification
      if (params && params.get("journeyAt") !== null) {
        window.setTimeout(() => {
          canStateStore.startOpening();
          canStateStore.startJourney();
        }, 1200);
      }
    }, remaining);

    return () => window.clearTimeout(timer);
  }, [assetsReady, canvasCompiled, snapshot.loaderCompleted]);

  const handleCanSceneReady = useCallback(() => {
    setCanvasCompiled(true);
  }, []);

  const handleWebGLFailure = useCallback(() => {
    setWebglAvailable(false);
    setCanvasCompiled(true);
  }, []);

  const handleRetryPreload = useCallback(() => {
    setPreloadAttempt((n) => n + 1);
  }, []);

  const handlePullTab = useCallback(() => {
    canAudio.unlock();
    setTabHovered(false);
    const started = canStateStore.startOpening();
    if (!started) return;

    if (webglAvailable === false) {
      canAudio.playCanOpenSound();
      window.setTimeout(() => {
        canStateStore.startJourney();
        canStateStore.enterSunflowerUniverse();
        onCanOpened?.();
        onEnteredSunflowerUniverse?.();
      }, 900);
    }
  }, [webglAvailable, onCanOpened, onEnteredSunflowerUniverse]);

  /** Triggered strictly AFTER pull-tab mechanical opening completes -> starts Scene 02 continuous journey */
  const handleCanOpened = useCallback(() => {
    onCanOpened?.();
    canStateStore.startJourney();
  }, [onCanOpened]);

  /** Triggered once Shot 05 smoothly decelerates into the existing Sunflower Universe */
  const handleJourneyComplete = useCallback(() => {
    canStateStore.enterSunflowerUniverse();
    onEnteredSunflowerUniverse?.();
  }, [onEnteredSunflowerUniverse]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = canStateStore.toggleMute();
    canAudio.setMuted(nextMuted);
  }, []);

  const handleRestart = useCallback(() => {
    canAudio.stopJourneyAmbience();
    if (studioBgRef.current) {
      studioBgRef.current.style.opacity = "1";
    }
    if (goldenVeilRef.current) {
      goldenVeilRef.current.style.opacity = "0";
    }
    canStateStore.restartExperience();
  }, []);

  const isLoaderVisible = snapshot.phase === "loading";

  return (
    <div
      ref={experienceRootRef}
      data-experience="can-scene-01"
      data-phase={snapshot.phase}
      data-tab-hovered={tabHovered ? "true" : "false"}
      className="relative h-[100dvh] min-h-[100svh] w-full overflow-hidden bg-[#040917] select-none"
    >
      {/* Art-directed responsive cinematic studio background (fades smoothly as camera enters the can aperture) */}
      <div
        ref={studioBgRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full overflow-hidden"
      >
        <picture className="block h-full w-full">
          <source
            media="(orientation: landscape)"
            srcSet={CAN_SCENE_CONFIG.backgrounds.landscape}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={CAN_SCENE_CONFIG.backgrounds.portrait}
            alt=""
            className="h-full w-full object-cover object-center"
          />
        </picture>

        {/* Subtle top-edge vignette ensuring warm-ivory typography always reads cleanly over studio atmosphere */}
        <div
          className="absolute inset-x-0 top-0 h-[28svh]"
          style={{
            background:
              "linear-gradient(180deg, rgba(4, 9, 23, 0.58) 0%, rgba(4, 9, 23, 0.18) 62%, rgba(4, 9, 23, 0) 100%)",
          }}
        />
      </div>

      {/* Unified Real-Time 3D Stage: Red Bull Can -> Cosmic Galaxy Journey -> Existing Sunflower Universe */}
      {webglAvailable === true && assetsReady && (
        <UnifiedJourneyCanvas
          phase={snapshot.phase}
          reducedMotion={reducedMotion}
          studioBgRef={studioBgRef}
          goldenVeilRef={goldenVeilRef}
          experienceRootRef={experienceRootRef}
          onPullTabInteract={handlePullTab}
          onTabHoverChange={setTabHovered}
          onCanSceneReady={handleCanSceneReady}
          onCanOpened={handleCanOpened}
          onJourneyComplete={handleJourneyComplete}
          onWebGLFailure={handleWebGLFailure}
        />
      )}

      {/* Luminous warm golden sunlight bloom bridging the galactic core smoothly into the dawn Sunflower Universe (never black!) */}
      <div
        ref={goldenVeilRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-25 opacity-0"
        style={{
          background:
            "radial-gradient(circle at 50% 48%, #fff8e2 0%, #ffe299 42%, #f9c67c 78%, #f3be84 100%)",
        }}
      />

      {/* Non-WebGL graceful fallback */}
      {webglAvailable === false && (
        <CanFallback phase={snapshot.phase} onPullTab={handlePullTab} />
      )}

      {/* Screen 01 Editorial Title, Pull-Tab Hint & Minimal Upper-Right Sound Control */}
      <CanOverlay
        phase={snapshot.phase}
        muted={snapshot.muted}
        tabHovered={tabHovered}
        reducedMotion={reducedMotion}
        onPullTab={handlePullTab}
        onToggleMute={handleToggleMute}
        onRestart={handleRestart}
      />

      {/* Screen 00 Full-Screen Midnight Loader */}
      <CanLoader
        visible={isLoaderVisible}
        progress={snapshot.progress}
        error={snapshot.error}
        reducedMotion={reducedMotion}
        onRetry={handleRetryPreload}
      />
    </div>
  );
}
