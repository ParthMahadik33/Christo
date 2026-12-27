"use client";

import {
  isInSunflowerField,
  type CanExperiencePhase,
} from "@/canExperience/canStateStore";

interface CanFallbackProps {
  phase: CanExperiencePhase;
  onPullTab: () => void;
}

/**
 * Graceful fallback when WebGL is unsupported or context is lost.
 * Preserves the midnight-navy studio atmosphere for Scene 01, then smoothly transitions
 * into a warm golden-hour meadow backdrop so Explore, Video Memories, Polaroid Photos,
 * Montage, Personal Letter, and Final Question all remain 100% usable without WebGL.
 */
export function CanFallback({ phase, onPullTab }: CanFallbackProps) {
  const inMeadow = isInSunflowerField(phase);

  return (
    <div
      data-mode="fallback"
      className="fixed inset-0 z-0 flex items-center justify-center overflow-hidden transition-colors duration-1000"
      style={{
        background: inMeadow
          ? "linear-gradient(180deg, #98a8c7 0%, #e4b49c 36%, #f5c886 64%, #4f592c 68%, #2d3419 100%)"
          : "radial-gradient(ellipse 75% 60% at 50% 48%, #101f42 0%, #071026 52%, #030713 100%)",
      }}
    >
      {!inMeadow && (
        /* Tasteful CSS metallic 250ml slim can silhouette tribute (clickable) */
        <button
          type="button"
          disabled={phase !== "ready"}
          onClick={onPullTab}
          aria-label="Open can"
          className="group relative flex h-[56svh] max-h-[460px] min-h-[300px] aspect-[525/1350] cursor-pointer flex-col items-center justify-between overflow-hidden rounded-[22px] border border-[#dce8fc]/25 shadow-[0_28px_80px_rgba(0,0,0,0.65)] transition-transform duration-500 active:scale-[0.98]"
          style={{
            background:
              "linear-gradient(90deg, #0d1d52 0%, #1d3c99 22%, #dde4ef 50%, #163082 78%, #091336 100%)",
          }}
        >
          <div className="h-[11%] w-full bg-gradient-to-b from-[#e4ebf5] via-[#bcc8db] to-[#8f9eb5]" />
          <div className="flex flex-col items-center px-3 text-center">
            <span className="font-sans text-lg font-extrabold tracking-tight text-[#d91e2b] drop-shadow-[0_1px_2px_rgba(255,255,255,0.85)]">
              Red Bull
            </span>
            <span className="mt-2 h-8 w-8 rounded-full bg-[#fcc918] shadow-[0_0_16px_rgba(252,201,24,0.45)]" />
            <span className="mt-3 font-sans text-[9px] font-semibold tracking-[0.22em] text-white/90">
              ENERGY DRINK
            </span>
          </div>
          <div className="h-[7%] w-full bg-gradient-to-t from-[#8b98ad] to-[#cfd8e6]" />
        </button>
      )}
    </div>
  );
}
