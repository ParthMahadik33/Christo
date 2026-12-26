"use client";

import { useEffect, useRef, useState } from "react";
import {
  colorToRgb,
  colorToRgba,
  sharedSceneClock,
} from "@/scene01/EnvironmentCycle";

interface FallbackSceneProps {
  /** True when acting as permanent non-WebGL fallback; false when acting as progressive dawn poster */
  activeFallbackMode: boolean;
  reducedMotion: boolean;
  overlayContainerRef: React.RefObject<HTMLDivElement | null>;
  visible: boolean;
}

/**
 * Art-directed dawn poster & non-WebGL fallback.
 * - While WebGL initializes: holds a seamless dawn meadow visual so there is never a blank frame or generic loader.
 * - When WebGL is unavailable: drives a calm layered day-to-night atmospheric veil & subtle breeze sway using the same 120s shared clock.
 */
export function FallbackScene({
  activeFallbackMode,
  reducedMotion,
  overlayContainerRef,
  visible,
}: FallbackSceneProps) {
  const skyVeilRef = useRef<HTMLDivElement>(null);
  const meadowLayerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [posterAvailable, setPosterAvailable] = useState(true);
  const [posterLoaded, setPosterLoaded] = useState(false);

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setPosterLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!activeFallbackMode) return;
    let rafId = 0;

    const tick = () => {
      const env = sharedSceneClock.tick(performance.now(), reducedMotion);

      if (skyVeilRef.current) {
        const zenith = colorToRgb(env.skyZenith);
        const mid = colorToRgb(env.skyMid);
        const horizon = colorToRgb(env.skyHorizon);
        skyVeilRef.current.style.background = `linear-gradient(180deg, ${zenith} 0%, ${mid} 46%, ${horizon} 78%)`;
        // Blend softly over poster when poster is present so dawn/day/sunset/night mood shifts gracefully
        const nightFactor = Math.max(0, Math.min(1, 1 - env.sunIntensity / 2.2));
        skyVeilRef.current.style.opacity = posterAvailable
          ? (0.22 + nightFactor * 0.56).toFixed(3)
          : "1";
      }

      if (meadowLayerRef.current && !reducedMotion) {
        const swayDeg = Math.sin(env.elapsedSeconds * 0.95) * 0.75;
        meadowLayerRef.current.style.transform = `scale(1.03) translateX(${(swayDeg * 4).toFixed(2)}px)`;
      }

      if (overlayContainerRef.current) {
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

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeFallbackMode, reducedMotion, overlayContainerRef, posterAvailable]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden transition-opacity duration-500 ease-out"
      style={{
        opacity: visible ? 1 : 0,
        zIndex: activeFallbackMode ? 0 : 5,
        background:
          "linear-gradient(180deg, #88a4c9 0%, #e4b6bc 42%, #fcd4b6 64%, #6a7438 82%, #3d4b23 100%)",
      }}
    >
      {/* Art-directed static dawn poster captured from Scene 01 (hidden until loaded so no broken icon ever renders) */}
      {posterAvailable && (
        <div
          ref={meadowLayerRef}
          className="absolute inset-0 transition-opacity duration-300 ease-out"
          style={{ opacity: posterLoaded ? 1 : 0 }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src="/assets/poster-dawn.jpg"
            alt=""
            className="h-full w-full object-cover object-center"
            onLoad={() => setPosterLoaded(true)}
            onError={() => setPosterAvailable(false)}
          />
        </div>
      )}

      {/* Atmospheric day-to-night tint veil for non-WebGL fallback mode */}
      <div
        ref={skyVeilRef}
        className="absolute inset-0"
        style={{
          opacity: activeFallbackMode ? 0.3 : 0,
          mixBlendMode: posterAvailable ? "multiply" : "normal",
        }}
      />
    </div>
  );
}
