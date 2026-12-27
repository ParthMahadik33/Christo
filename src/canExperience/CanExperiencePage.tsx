"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { CAN_SCENE_CONFIG } from "@/config/canSceneConfig";
import { canStateStore, isInSunflowerField } from "@/canExperience/canStateStore";
import { canAudio } from "@/canExperience/canAudio";
import { CanLoader } from "@/canExperience/components/CanLoader";
import { CanOverlay } from "@/canExperience/components/CanOverlay";
import { CanFallback } from "@/canExperience/components/CanFallback";
import { FieldEntryOverlay } from "@/journey/components/FieldEntryOverlay";
import { MemoryWalkOverlay } from "@/journey/components/MemoryWalkOverlay";
import { MemoryMontageOverlay } from "@/journey/components/MemoryMontageOverlay";
import { LetterSceneOverlay } from "@/journey/components/LetterSceneOverlay";
import { FinalQuestionOverlay } from "@/journey/components/FinalQuestionOverlay";
import type { FocusedFlowerPlaybackControl } from "@/journey/components/MemorySunflowers3D";
import type { LetterStage } from "@/journey/components/LetterStationery3D";
import type { FinalResponseChoiceId } from "@/data/finalQuestion";

const UnifiedJourneyCanvas = dynamic(
  () => import("@/journey/components/UnifiedJourneyCanvas"),
  { ssr: false }
);

export interface CanExperiencePageProps {
  /** Optional callback invoked once the mechanical can opening completes */
  onCanOpened?: () => void;
  /** Optional callback invoked once the galaxy exit reaches the sunflower meadow threshold */
  onEnteredSunflowerUniverse?: () => void;
  /** Optional callback invoked once the guided field walk settles inside the open clearing */
  onFieldEntryComplete?: () => void;
  /** Optional callback invoked when the visitor taps Explore after settling in the clearing */
  onExploreBegin?: () => void;
  /** Optional callback invoked once the Memory Montage settles and is ready for the future Letter */
  onMontageComplete?: () => void;
  /** Optional callback invoked when the visitor chooses Continue after the montage settles */
  onProceedToLetter?: () => void;
  /** Optional callback invoked when the visitor finishes the letter and taps Continue */
  onLetterComplete?: () => void;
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
 * - Scene 02: Continuous real-time 3D cosmic galaxy journey emerging into the Sunflower Universe
 * - Field Entry Walk: Guided cinematic walk along a natural curved path settling in the clearing
 */
export function CanExperiencePage({
  onCanOpened,
  onEnteredSunflowerUniverse,
  onFieldEntryComplete,
  onExploreBegin,
  onMontageComplete,
  onProceedToLetter,
  onLetterComplete,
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
  const [walkCompleted, setWalkCompleted] = useState(false);
  const [letterStage, setLetterStage] = useState<LetterStage>("sealed");
  const [focusedFlowerControl, setFocusedFlowerControl] =
    useState<FocusedFlowerPlaybackControl | null>(null);

  const experienceRootRef = useRef<HTMLDivElement>(null);
  const studioBgRef = useRef<HTMLDivElement>(null);
  const goldenVeilRef = useRef<HTMLDivElement>(null);
  const montageProgressRef = useRef<number>(0);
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
      // Optional dev-only direct scrubs (?journeyAt, ?walkAt, ?memories, ?montage, ?letter, ?question) for verification
      if (params && params.get("question") !== null) {
        window.setTimeout(() => {
          canStateStore.startOpening();
          canStateStore.startJourney();
          canStateStore.enterSunflowerUniverse();
          canStateStore.completeFieldEntry();
          canStateStore.beginFieldExploration();
          canStateStore.startMontage();
          canStateStore.completeMontage();
          montageProgressRef.current = 1;
          canStateStore.enterLetter();
          canStateStore.completeLetter();
        }, 1200);
      } else if (
        params &&
        (params.get("letter") !== null || params.get("letterOpen") !== null)
      ) {
        const openImmediately = params.get("letterOpen") !== null;
        window.setTimeout(() => {
          canStateStore.startOpening();
          canStateStore.startJourney();
          canStateStore.enterSunflowerUniverse();
          canStateStore.completeFieldEntry();
          canStateStore.beginFieldExploration();
          canStateStore.startMontage();
          canStateStore.completeMontage();
          montageProgressRef.current = 1;
          setLetterStage(openImmediately ? "reading" : "sealed");
          canStateStore.enterLetter();
        }, 1200);
      } else if (
        params &&
        (params.get("montage") !== null || params.get("montageAt") !== null)
      ) {
        window.setTimeout(() => {
          canStateStore.startOpening();
          canStateStore.startJourney();
          canStateStore.enterSunflowerUniverse();
          canStateStore.completeFieldEntry();
          canStateStore.beginFieldExploration();
          canStateStore.startMontage();
        }, 1200);
      } else if (
        params &&
        (params.get("memories") !== null ||
          params.get("walkProgress") !== null ||
          params.get("focusFlower") !== null)
      ) {
        window.setTimeout(() => {
          canStateStore.startOpening();
          canStateStore.startJourney();
          canStateStore.enterSunflowerUniverse();
          canStateStore.completeFieldEntry();
          canStateStore.beginFieldExploration();
          const focusId = params.get("focusFlower");
          if (focusId) {
            canStateStore.focusMemoryFlower(focusId);
          }
        }, 1200);
      } else if (params && params.get("walkAt") !== null) {
        window.setTimeout(() => {
          canStateStore.startOpening();
          canStateStore.startJourney();
          canStateStore.enterSunflowerUniverse();
        }, 1200);
      } else if (params && params.get("journeyAt") !== null) {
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
        if (studioBgRef.current) studioBgRef.current.style.opacity = "0";
        canStateStore.startJourney();
        canStateStore.enterSunflowerUniverse();
        canStateStore.completeFieldEntry();
        onCanOpened?.();
        onEnteredSunflowerUniverse?.();
        onFieldEntryComplete?.();
      }, 900);
    }
  }, [
    webglAvailable,
    onCanOpened,
    onEnteredSunflowerUniverse,
    onFieldEntryComplete,
  ]);

  /** Triggered strictly AFTER pull-tab mechanical opening completes -> starts Scene 02 continuous journey */
  const handleCanOpened = useCallback(() => {
    onCanOpened?.();
    canStateStore.startJourney();
  }, [onCanOpened]);

  /** Triggered when the galaxy exit reaches the sunflower meadow threshold -> begins guided field walk + Mulaqat song */
  const handleJourneyComplete = useCallback(() => {
    canStateStore.enterSunflowerUniverse();
    canAudio.startDestinationMusic();
    onEnteredSunflowerUniverse?.();
  }, [onEnteredSunflowerUniverse]);

  /** Triggered once the guided field walk decelerates and settles inside the open clearing */
  const handleFieldEntryComplete = useCallback(() => {
    canStateStore.completeFieldEntry();
    onFieldEntryComplete?.();
  }, [onFieldEntryComplete]);

  /** Triggered when the visitor activates the settled Explore affordance */
  const handleExploreBegin = useCallback(() => {
    canAudio.unlock();
    canAudio.ensureDestinationMusicPlaying();
    setWalkCompleted(false);
    canStateStore.beginFieldExploration();
    onExploreBegin?.();
  }, [onExploreBegin]);

  const handleSelectMemoryFlower = useCallback((id: string) => {
    canAudio.unlock();
    canAudio.ensureDestinationMusicPlaying();
    canStateStore.focusMemoryFlower(id);
  }, []);

  const handleCloseMemoryFlower = useCallback(() => {
    canStateStore.closeMemoryFlower();
  }, []);

  const handleToggleWalkPause = useCallback(() => {
    const cur = canStateStore.getSnapshot().memoryWalkPaused;
    canStateStore.setMemoryWalkPaused(!cur);
  }, []);

  const handleMemoryWalkComplete = useCallback(() => {
    setWalkCompleted(true);
  }, []);

  const handleStartMontage = useCallback(() => {
    canAudio.unlock();
    montageProgressRef.current = 0;
    canAudio.crossfadeToTrack("maahiVe", 2400);
    canStateStore.startMontage();
  }, []);

  const handleMontageComplete = useCallback(() => {
    canStateStore.completeMontage();
    onMontageComplete?.();
  }, [onMontageComplete]);

  const handleBackToFieldFromMontage = useCallback(() => {
    canAudio.crossfadeToTrack("mulaqat", 1800);
    canStateStore.returnToFieldFromMontage();
  }, []);

  const handleProceedToLetter = useCallback(() => {
    montageProgressRef.current = 1;
    setLetterStage("sealed");
    canStateStore.enterLetter();
    onProceedToLetter?.();
  }, [onProceedToLetter]);

  const handleTriggerLetterOpen = useCallback(() => {
    setLetterStage((prev) => (prev === "sealed" ? "opening" : prev));
  }, []);

  const handleLetterOpenComplete = useCallback(() => {
    setLetterStage("reading");
  }, []);

  const handleLetterComplete = useCallback(() => {
    canStateStore.completeLetter();
    onLetterComplete?.();
  }, [onLetterComplete]);

  const handleBackToMontageFromLetter = useCallback(() => {
    setLetterStage("sealed");
    canStateStore.returnToMontageFromLetter();
  }, []);

  const handleSelectFinalResponse = useCallback((choiceId: FinalResponseChoiceId) => {
    canStateStore.selectFinalResponse(choiceId);
  }, []);

  const handleBackToLetterFromQuestion = useCallback(() => {
    canStateStore.returnToLetterFromQuestion();
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = canStateStore.toggleMute();
    canAudio.setMuted(nextMuted);
    if (!nextMuted && isInSunflowerField(canStateStore.getSnapshot().phase)) {
      canAudio.unlock();
      canAudio.ensureDestinationMusicPlaying();
    }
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
      data-field-entry-complete={snapshot.fieldEntryCompleted ? "true" : "false"}
      data-montage-complete={snapshot.montageCompleted ? "true" : "false"}
      data-letter-complete={snapshot.letterCompleted ? "true" : "false"}
      data-final-response={snapshot.finalResponseId ?? ""}
      data-focused-flower={snapshot.focusedMemoryFlowerId ?? ""}
      data-walk-paused={snapshot.memoryWalkPaused ? "true" : "false"}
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
          focusedMemoryFlowerId={snapshot.focusedMemoryFlowerId}
          memoryWalkPaused={snapshot.memoryWalkPaused}
          letterStage={letterStage}
          finalResponseId={snapshot.finalResponseId}
          montageProgressRef={montageProgressRef}
          reducedMotion={reducedMotion}
          studioBgRef={studioBgRef}
          goldenVeilRef={goldenVeilRef}
          experienceRootRef={experienceRootRef}
          onPullTabInteract={handlePullTab}
          onTabHoverChange={setTabHovered}
          onCanSceneReady={handleCanSceneReady}
          onCanOpened={handleCanOpened}
          onJourneyComplete={handleJourneyComplete}
          onFieldEntryComplete={handleFieldEntryComplete}
          onSelectMemoryFlower={handleSelectMemoryFlower}
          onFocusedFlowerControlChange={setFocusedFlowerControl}
          onMemoryWalkComplete={handleMemoryWalkComplete}
          onTriggerLetterOpen={handleTriggerLetterOpen}
          onLetterOpenComplete={handleLetterOpenComplete}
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

      {/* Settled Clearing Explore Affordance (shown only after guided field walk completes) */}
      <FieldEntryOverlay
        phase={snapshot.phase}
        reducedMotion={reducedMotion}
        onExplore={handleExploreBegin}
      />

      {/* Guided Memory Sunflower Walk & Tap-to-Focus Flower Caption (no rectangular modal!) */}
      <MemoryWalkOverlay
        phase={snapshot.phase}
        focusedMemoryFlowerId={snapshot.focusedMemoryFlowerId}
        focusedControl={focusedFlowerControl}
        walkPaused={snapshot.memoryWalkPaused}
        walkCompleted={walkCompleted}
        visitedMemoryIds={snapshot.visitedMemoryIds}
        reducedMotion={reducedMotion}
        onToggleWalkPause={handleToggleWalkPause}
        onFocusFlower={handleSelectMemoryFlower}
        onCloseFocusedFlower={handleCloseMemoryFlower}
        onContinue={handleStartMontage}
      />

      {/* Choreographed Memory Montage & Calm Finale Settle */}
      <MemoryMontageOverlay
        phase={snapshot.phase}
        reducedMotion={reducedMotion}
        montageProgressRef={montageProgressRef}
        onMontageComplete={handleMontageComplete}
        onReplayMontage={handleStartMontage}
        onBackToField={handleBackToFieldFromMontage}
        onProceedToLetter={handleProceedToLetter}
      />

      {/* Scene 05 — Physical 3D Wax-Sealed Envelope & Tactile Handwritten Letter */}
      <LetterSceneOverlay
        phase={snapshot.phase}
        letterStage={letterStage}
        reducedMotion={reducedMotion}
        onTriggerOpen={handleTriggerLetterOpen}
        onContinueToQuestion={handleLetterComplete}
        onBackToMontage={handleBackToMontageFromLetter}
      />

      {/* Scene 06 — Final Question & Respectful Local-Only Responses */}
      <FinalQuestionOverlay
        phase={snapshot.phase}
        finalResponseId={snapshot.finalResponseId}
        reducedMotion={reducedMotion}
        onSelectResponse={handleSelectFinalResponse}
        onBackToLetter={handleBackToLetterFromQuestion}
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
