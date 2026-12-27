"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import {
  getEnabledMemoryFlowers,
  getMemoryFlowerById,
} from "@/data/memoryFlowers";
import { isDeveloperPreview } from "@/data/memories";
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
 * Restrained, touch-first UI overlay for the Memory Sunflower Walk:
 * - While strolling: no gallery toolbar or cards; only a whisper-quiet pause/resume toggle,
 *   a brief tap hint, and a discreet "Continue" affordance once the visitor has explored.
 * - When a Memory Sunflower is tapped: NO rectangular modal — shows only its short caption
 *   below the living circular video flower, minimal touch-friendly play/mute controls, and
 *   a discreet "Back to path" return affordance.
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
  const isWalkingPhase = phase === "sunflower";
  const focusedItem = getMemoryFlowerById(focusedMemoryFlowerId);
  const captionRef = useRef<HTMLDivElement>(null);
  const allFlowers = getEnabledMemoryFlowers();
  const devPreview = isDeveloperPreview();

  // Gentle fade-in of caption when focusing a Memory Sunflower
  useEffect(() => {
    const el = captionRef.current;
    if (!focusedItem || !el) return;
    if (reducedMotion) {
      gsap.set(el, { opacity: 1, y: 0 });
      return;
    }
    const tween = gsap.fromTo(
      el,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.65, delay: 0.18, ease: "power2.out" }
    );
    return () => {
      tween.kill();
    };
  }, [focusedItem, reducedMotion]);

  // Escape closes a focused flower and returns to the walking path
  useEffect(() => {
    if (!isWalkingPhase || !focusedItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseFocusedFlower();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isWalkingPhase, focusedItem, onCloseFocusedFlower]);

  if (!isWalkingPhase) return null;

  const showContinue = walkCompleted || visitedMemoryIds.length >= 1;

  return (
    <>
      {/* FOCUSED MEMORY SUNFLOWER VIEW — No rectangular modal; flower stays live in 3D center */}
      {focusedItem && (
        <div
          data-screen="focused-memory-flower"
          data-focused-flower={focusedItem.id}
          className="pointer-events-none fixed inset-0 z-25 flex flex-col justify-between px-5 select-none"
          style={{
            paddingTop: "max(calc(env(safe-area-inset-top, 0px) + 14px), 16px)",
            paddingBottom: "max(calc(env(safe-area-inset-bottom, 0px) + 24px), 30px)",
          }}
        >
          {/* Top-left discreet return-to-path affordance inside safe area */}
          <div className="flex items-center justify-start">
            <button
              type="button"
              onClick={onCloseFocusedFlower}
              aria-label="Return to sunflower walking path"
              className="can-focus-ring pointer-events-auto inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-[#fff4e0]/38 bg-[#1e150e]/46 px-4 text-[#fff7e8] transition-colors hover:border-[#fff4e0]/75 hover:bg-[#1e150e]/68"
            >
              <svg
                viewBox="0 0 16 12"
                className="h-3 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M14 6H2" />
                <path d="M6.5 1.5L2 6l4.5 4.5" />
              </svg>
              <span className="font-sans text-[10px] uppercase tracking-[0.22em]">
                Back to path
              </span>
            </button>
          </div>

          {/* Bottom restrained caption & minimal touch-friendly video controls */}
          <div
            ref={captionRef}
            className="mx-auto flex w-full max-w-[380px] flex-col items-center text-center opacity-0"
          >
            <p
              className="font-display text-[21px] italic leading-snug text-[#fff8eb] sm:text-[24px]"
              style={{
                textShadow:
                  "0 2px 18px rgba(14, 10, 6, 0.92), 0 1px 5px rgba(14, 10, 6, 0.84)",
              }}
            >
              {focusedItem.caption}
            </p>

            {devPreview && focusedItem.isPlaceholder && (
              <p
                className="mt-1.5 font-sans text-[9.5px] uppercase tracking-[0.2em] text-[#fae3b6]/85"
                style={{ textShadow: "0 1px 10px rgba(14, 10, 6, 0.9)" }}
              >
                Placeholder {focusedItem.type} · {focusedItem.id}
              </p>
            )}

            {/* Minimal optional play/pause & mute/unmute controls (video stays muted by default) */}
            {focusedItem.type === "video" && focusedControl && (
              <div className="pointer-events-auto mt-4 flex items-center gap-3">
                <button
                  type="button"
                  onClick={focusedControl.togglePlay}
                  aria-label={focusedControl.isPlaying ? "Pause memory video" : "Play memory video"}
                  className="can-focus-ring inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#fff3db]/45 bg-[#1e150e]/50 text-[#fff7e8] transition-colors hover:border-[#fff3db]/80 hover:bg-[#1e150e]/70"
                >
                  {focusedControl.isPlaying ? (
                    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
                      <rect x="3.5" y="2.8" width="3" height="10.4" rx="0.6" />
                      <rect x="9.5" y="2.8" width="3" height="10.4" rx="0.6" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 16 16" className="ml-0.5 h-3.5 w-3.5" fill="currentColor" aria-hidden="true">
                      <path d="M4 2.8L13.2 8L4 13.2V2.8Z" />
                    </svg>
                  )}
                </button>

                <button
                  type="button"
                  onClick={focusedControl.toggleMute}
                  aria-label={focusedControl.isMuted ? "Unmute memory video" : "Mute memory video"}
                  aria-pressed={!focusedControl.isMuted}
                  className="can-focus-ring inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#fff3db]/45 bg-[#1e150e]/50 text-[#fff7e8] transition-colors hover:border-[#fff3db]/80 hover:bg-[#1e150e]/70"
                >
                  {focusedControl.isMuted ? (
                    <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M11 5L6 9H2v6h4l5 4V5z" />
                      <line x1="22" y1="9" x2="16" y2="15" />
                      <line x1="16" y1="9" x2="22" y2="15" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" className="h-[17px] w-[17px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M11 5L6 9H2v6h4l5 4V5z" />
                      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                    </svg>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* GUIDED WALK DISCREET CONTROLS — Uncluttered, zero gallery toolbar */}
      {!focusedItem && (
        <div
          data-screen="memory-sunflower-walk"
          className="pointer-events-none fixed inset-x-0 z-20 flex flex-col items-center px-5 select-none"
          style={{
            bottom: "max(calc(env(safe-area-inset-bottom, 0px) + 20px), 26px)",
          }}
        >
          {/* Quiet hint before the visitor taps their first memory sunflower */}
          {visitedMemoryIds.length === 0 && (
            <p
              className="mb-2.5 font-sans text-[10px] uppercase tracking-[0.24em] text-[#fff6e5]/88"
              style={{
                textShadow:
                  "0 2px 14px rgba(14, 18, 8, 0.9), 0 1px 4px rgba(14, 18, 8, 0.8)",
              }}
            >
              Tap a memory sunflower to look closer
            </p>
          )}

          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3">
            {/* Pause / Resume guided stroll (or direct flower focus under reduced motion) */}
            {!reducedMotion && !walkCompleted && (
              <button
                type="button"
                onClick={onToggleWalkPause}
                aria-label={walkPaused ? "Resume walking through the field" : "Pause walking"}
                className="can-focus-ring inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-[#fff4e0]/34 bg-[#1c140c]/40 px-4 font-sans text-[10px] uppercase tracking-[0.22em] text-[#fff6e6] transition-colors hover:border-[#fff4e0]/70 hover:bg-[#1c140c]/60"
              >
                {walkPaused ? "Resume walk" : "Pause walk"}
              </button>
            )}

            {/* Accessible keyboard / reduced-motion fallback to inspect a nearby memory flower */}
            {allFlowers.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const nextUnvisited =
                    allFlowers.find((f) => !visitedMemoryIds.includes(f.id)) ??
                    allFlowers[0];
                  onFocusFlower(nextUnvisited.id);
                }}
                aria-label="Inspect nearest memory sunflower"
                className="can-focus-ring inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-[#ffe4a8]/42 bg-[#1c140c]/42 px-4 font-sans text-[10px] uppercase tracking-[0.22em] text-[#ffefc8] transition-colors hover:border-[#ffe4a8]/80 hover:bg-[#1c140c]/62"
              >
                <span>
                  {visitedMemoryIds.length > 0
                    ? `Memories (${Math.min(visitedMemoryIds.length, allFlowers.length)}/${allFlowers.length})`
                    : "View memory"}
                </span>
              </button>
            )}

            {/* Discreet Continue affordance once the visitor has walked or explored */}
            {showContinue && (
              <button
                type="button"
                onClick={onContinue}
                aria-label="Continue exploring"
                className="can-focus-ring inline-flex min-h-[44px] cursor-pointer items-center gap-2 px-3 font-sans text-[10.5px] font-medium uppercase tracking-[0.26em] text-[#fff8eb] transition-opacity hover:opacity-100"
                style={{
                  textShadow: "0 2px 16px rgba(14, 18, 8, 0.92)",
                }}
              >
                <span className="border-b border-[#fff5df]/60 pb-0.5">
                  Continue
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
            )}
          </div>
        </div>
      )}
    </>
  );
}
