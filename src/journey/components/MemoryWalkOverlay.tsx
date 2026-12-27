"use client";

import type { CanExperiencePhase } from "@/canExperience/canStateStore";
import type { FocusedFlowerPlaybackControl } from "@/journey/components/MemorySunflowers3D";

interface MemoryWalkOverlayProps {
  phase: CanExperiencePhase;
  focusedMemoryFlowerId: string | null;
  focusedControl: FocusedFlowerPlaybackControl | null;
  walkPaused: boolean;
  walkCompleted: boolean;
  visitedMemoryIds: readonly string[];
  reducedMotion: boolean;
  onToggleWalkPause: () => void;
  onFocusFlower: (id: string) => void;
  onCloseFocusedFlower: () => void;
  onContinue: () => void;
}

/**
 * Pure, uncluttered walking overlay for the Memory Sunflowers stroll:
 * - No "View closer" / focus zoom / modal buttons — all photos and looping videos
 *   live and play naturally right inside the swaying sunflowers as you walk past.
 * - Shows only a whisper-quiet Pause/Resume walk control and a discreet Continue link.
 */
export function MemoryWalkOverlay({
  phase,
  focusedMemoryFlowerId,
  focusedControl,
  walkPaused,
  walkCompleted,
  visitedMemoryIds,
  reducedMotion,
  onToggleWalkPause,
  onFocusFlower,
  onCloseFocusedFlower,
  onContinue,
}: MemoryWalkOverlayProps) {
  void focusedMemoryFlowerId;
  void focusedControl;
  void visitedMemoryIds;
  void onFocusFlower;
  void onCloseFocusedFlower;

  if (phase !== "sunflower") return null;

  return (
    <div
      data-screen="memory-sunflower-walk"
      className="pointer-events-none fixed inset-x-0 z-20 flex flex-col items-center px-5 select-none"
      style={{
        bottom: "max(calc(env(safe-area-inset-bottom, 0px) + 22px), 28px)",
      }}
    >
      <div className="pointer-events-auto flex items-center justify-center gap-4">
        {!reducedMotion && !walkCompleted && (
          <button
            type="button"
            onClick={onToggleWalkPause}
            aria-label={
              walkPaused ? "Resume walking through the field" : "Pause walking"
            }
            className="can-focus-ring inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-[#fff4e0]/36 bg-[#1c140c]/38 px-4 font-sans text-[10px] uppercase tracking-[0.22em] text-[#fff6e6] transition-colors hover:border-[#fff4e0]/72 hover:bg-[#1c140c]/58"
          >
            {walkPaused ? "Resume walk" : "Pause walk"}
          </button>
        )}

        <button
          type="button"
          onClick={onContinue}
          aria-label="Continue to memory montage"
          className="can-focus-ring inline-flex min-h-[44px] cursor-pointer items-center gap-2 px-3 font-sans text-[10.5px] font-medium uppercase tracking-[0.26em] text-[#fff8eb] transition-opacity hover:opacity-100"
          style={{
            textShadow:
              "0 2px 16px rgba(14, 18, 8, 0.92), 0 1px 4px rgba(14, 18, 8, 0.8)",
          }}
        >
          <span className="border-b border-[#fff5df]/62 pb-0.5">
            {walkCompleted ? "Continue" : "Continue"}
          </span>
          <svg
            viewBox="0 0 16 10"
            className="h-2.5 w-4 -translate-y-[1px]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M1 5h13" />
            <path d="M10 1.5L14 5l-4 3.5" />
          </svg>
        </button>
      </div>
    </div>
  );
}
