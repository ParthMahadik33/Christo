"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { TitleOverlay } from "@/scene01/components/TitleOverlay";
import { FallbackScene } from "@/scene01/components/FallbackScene";
import { SceneTransition } from "@/scene01/components/SceneTransition";

const SunflowerWorldCanvas = dynamic(
  () => import("@/scene01/components/SunflowerWorldCanvas"),
  { ssr: false }
);

export interface TitlePageSceneProps {
  /** Optional scene-handoff callback; defaults to navigating to the Scene 02 boundary route */
  onNext?: () => void;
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

export function TitlePageScene({ onNext }: TitlePageSceneProps) {
  const router = useRouter();
  const overlayContainerRef = useRef<HTMLDivElement>(null);
  const transitionBoostRef = useRef<number>(0);

  const [webglAvailable, setWebglAvailable] = useState<boolean | null>(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);

  useEffect(() => {
    const hasWebGL = detectWebGLSupport();
    setWebglAvailable(hasWebGL);
    if (!hasWebGL) {
      setSceneReady(true);
    }

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onMqChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onMqChange);
    return () => mq.removeEventListener("change", onMqChange);
  }, []);

  const handleCanvasReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  const handleWebGLFailure = useCallback(() => {
    setWebglAvailable(false);
    setSceneReady(true);
  }, []);

  const handleNextTap = useCallback(() => {
    setIsTransitioning((prev) => (prev ? prev : true));
  }, []);

  const handleTransitionComplete = useCallback(() => {
    if (onNext) {
      onNext();
    } else {
      router.push("/scene-02");
    }
  }, [onNext, router]);

  const isFallbackActive = webglAvailable === false;

  return (
    <div
      ref={overlayContainerRef}
      data-scene="scene-01"
      data-mode={isFallbackActive ? "fallback" : "webgl"}
      className="relative h-[100dvh] min-h-[100svh] w-full overflow-hidden select-none"
      style={{
        backgroundColor: "#f3cdb8",
      }}
    >
      {/* Client-only 3D Sunflower World */}
      {webglAvailable === true && (
        <SunflowerWorldCanvas
          reducedMotion={reducedMotion}
          transitionBoostRef={transitionBoostRef}
          overlayContainerRef={overlayContainerRef}
          onReady={handleCanvasReady}
          onWebGLFailure={handleWebGLFailure}
        />
      )}

      {/* Art-directed progressive poster (fades seamlessly on first 3D frame) & non-WebGL fallback */}
      <FallbackScene
        activeFallbackMode={isFallbackActive}
        reducedMotion={reducedMotion}
        overlayContainerRef={overlayContainerRef}
        visible={isFallbackActive || !sceneReady}
      />

      {/* Exact two-element UI overlay: live HTML Title + single NEXT button */}
      <TitleOverlay
        onNext={handleNextTap}
        isTransitioning={isTransitioning}
        reducedMotion={reducedMotion}
        ready={sceneReady}
      />

      {/* Cinematic NEXT handoff dissolve */}
      <SceneTransition
        active={isTransitioning}
        reducedMotion={reducedMotion}
        transitionBoostRef={transitionBoostRef}
        onComplete={handleTransitionComplete}
      />
    </div>
  );
}
