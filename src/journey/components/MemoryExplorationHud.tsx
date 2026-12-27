"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { VIDEO_MEMORIES, getPhotosForClearing } from "@/data/memories";
import type { CanExperiencePhase } from "@/canExperience/canStateStore";

interface MemoryExplorationHudProps {
  phase: CanExperiencePhase;
  currentStationIndex: number;
  activeVideoMemoryId: string | null;
  activePhotoMemoryId: string | null;
  visitedMemoryIds: readonly string[];
  reducedMotion: boolean;
  onSelectClearing: (index: number) => void;
  onOpenCurrentMemory: (id: string) => void;
  onOpenPhotoMemory: (id: string) => void;
  onStartMontage: () => void;
}

/**
 * Whisper-minimal bottom compass for progressively walking between memory clearings
 * inside the Sunflower Universe. Shown ONLY during `"sunflower"` exploration when no
 * video player is expanded, keeping the 3D sunflowers & in-world memory frame dominant.
 */
export function MemoryExplorationHud({
  phase,
  currentStationIndex,
  activeVideoMemoryId,
  activePhotoMemoryId,
  visitedMemoryIds,
  reducedMotion,
  onSelectClearing,
  onOpenCurrentMemory,
  onOpenPhotoMemory,
  onStartMontage,
}: MemoryExplorationHudProps) {
  const barRef = useRef<HTMLDivElement>(null);
  const visible =
    phase === "sunflower" &&
    activeVideoMemoryId === null &&
    activePhotoMemoryId === null;
  const total = VIDEO_MEMORIES.length;
  const currentEntry = VIDEO_MEMORIES[currentStationIndex] ?? VIDEO_MEMORIES[0];
  const clearingPhotos = getPhotosForClearing(currentStationIndex);
  // Subtle in-world invitation appears quietly only after the visitor has begun exploring
  // (at least 1 memory opened or walking past the first clearing) — never interrupts on arrival.
  const showMontageInvite =
    visitedMemoryIds.length >= 1 || currentStationIndex >= 1;

  useEffect(() => {
    const el = barRef.current;
    if (!visible || !el) return;
    if (reducedMotion) {
      gsap.set(el, { opacity: 1, y: 0 });
      return;
    }
    const tween = gsap.fromTo(
      el,
      { opacity: 0, y: 8 },
      { opacity: 1, y: 0, duration: 0.65, ease: "power2.out" }
    );
    return () => {
      tween.kill();
    };
  }, [visible, reducedMotion]);

  // Keyboard navigation between clearings (Left/Right arrows, Enter to open)
  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowRight" && currentStationIndex < total - 1) {
        e.preventDefault();
        onSelectClearing(currentStationIndex + 1);
      } else if (e.key === "ArrowLeft" && currentStationIndex > 0) {
        e.preventDefault();
        onSelectClearing(currentStationIndex - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible, currentStationIndex, total, onSelectClearing]);

  if (!visible || !currentEntry) return null;

  const canPrev = currentStationIndex > 0;
  const canNext = currentStationIndex < total - 1;
  const numLabel = String(currentStationIndex + 1).padStart(2, "0");
  const totalLabel = String(total).padStart(2, "0");

  return (
    <nav
      ref={barRef}
      aria-label="Memory clearing navigation"
      data-screen="memory-exploration"
      className="pointer-events-none fixed inset-x-0 z-20 flex flex-col items-center px-4 opacity-0"
      style={{
        bottom: "max(calc(env(safe-area-inset-bottom, 0px) + 20px), 24px)",
      }}
    >
      {/* Subtle in-world invitation to enter the Memory Montage once exploration has begun */}
      {showMontageInvite && (
        <button
          type="button"
          onClick={onStartMontage}
          aria-label="Relive these moments in a memory montage"
          className="can-focus-ring pointer-events-auto mb-1 inline-flex min-h-[40px] cursor-pointer items-center gap-2 px-4 py-1 font-display text-[15px] italic tracking-[0.03em] text-[#ffefc8] transition-opacity hover:opacity-100"
          style={{
            textShadow:
              "0 2px 16px rgba(14, 16, 6, 0.92), 0 0 18px rgba(255, 214, 130, 0.35)",
          }}
        >
          <span
            aria-hidden="true"
            className="inline-block h-1.5 w-1.5 rounded-full bg-[#ffe19c]"
            style={{ boxShadow: "0 0 8px rgba(255, 224, 148, 0.95)" }}
          />
          <span className="border-b border-[#ffe8ba]/45 pb-0.5">
            Relive these moments
          </span>
        </button>
      )}

      {/* Subtle direct tap fallback for current clearing video & suspended Polaroids */}
      <div
        className="pointer-events-auto mb-2 flex items-center gap-3 font-sans text-[10px] uppercase tracking-[0.24em] text-[#fcf4e6]/90"
        style={{
          textShadow:
            "0 2px 16px rgba(14, 18, 8, 0.9), 0 1px 4px rgba(14, 18, 8, 0.78)",
        }}
      >
        <button
          type="button"
          onClick={() => onOpenCurrentMemory(currentEntry.id)}
          aria-label={`Watch ${currentEntry.title}`}
          className="can-focus-ring min-h-[40px] cursor-pointer px-2 py-1 transition-opacity hover:opacity-100"
        >
          Video {numLabel} / {totalLabel}
        </button>

        {clearingPhotos.length > 0 && (
          <>
            <span aria-hidden="true" className="opacity-45">
              ·
            </span>
            <button
              type="button"
              onClick={() => onOpenPhotoMemory(clearingPhotos[0].id)}
              aria-label={`View photo keepsakes in clearing ${currentStationIndex + 1}`}
              className="can-focus-ring min-h-[40px] cursor-pointer px-2 py-1 text-[#fae3b6] transition-opacity hover:opacity-100"
            >
              {clearingPhotos.length === 1
                ? "1 Photo"
                : `${clearingPhotos.length} Photos`}
            </button>
          </>
        )}
      </div>

      {/* Restrained horizontal clearing stepper (44px+ touch targets, no bulky card) */}
      <div
        className="pointer-events-auto flex items-center gap-4 text-[#fcf4e6]"
        style={{
          textShadow: "0 2px 14px rgba(14, 18, 8, 0.85)",
        }}
      >
        <button
          type="button"
          onClick={() => onSelectClearing(currentStationIndex - 1)}
          disabled={!canPrev}
          aria-label="Previous memory clearing"
          className="can-focus-ring inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#fcf4e6]/30 bg-[#1a140c]/32 transition-all hover:border-[#fcf4e6]/70 disabled:cursor-default disabled:opacity-28"
        >
          <svg
            viewBox="0 0 16 12"
            className="h-3 w-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.35"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M14 6H2" />
            <path d="M6.5 1.5L2 6l4.5 4.5" />
          </svg>
        </button>

        {/* Minimal clearing progress dots */}
        <div className="flex items-center gap-2.5" role="tablist" aria-label="Clearings">
          {VIDEO_MEMORIES.map((m, idx) => {
            const isCurrent = idx === currentStationIndex;
            const isVisited = visitedMemoryIds.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                aria-label={`Walk to memory clearing ${idx + 1}`}
                onClick={() => onSelectClearing(idx)}
                className="can-focus-ring flex h-8 w-6 cursor-pointer items-center justify-center"
              >
                <span
                  className="block rounded-full transition-all duration-300"
                  style={{
                    width: isCurrent ? "16px" : "6px",
                    height: "6px",
                    backgroundColor: isCurrent
                      ? "#fff5e2"
                      : isVisited
                        ? "#f2cb82"
                        : "rgba(252, 244, 230, 0.45)",
                    boxShadow: isCurrent
                      ? "0 0 10px rgba(255, 232, 178, 0.85)"
                      : "0 1px 6px rgba(12, 16, 8, 0.7)",
                  }}
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onSelectClearing(currentStationIndex + 1)}
          disabled={!canNext}
          aria-label="Next memory clearing"
          className="can-focus-ring inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#fcf4e6]/30 bg-[#1a140c]/32 transition-all hover:border-[#fcf4e6]/70 disabled:cursor-default disabled:opacity-28"
        >
          <svg
            viewBox="0 0 16 12"
            className="h-3 w-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.35"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M2 6h12" />
            <path d="M9.5 1.5L14 6l-4.5 4.5" />
          </svg>
        </button>
      </div>
    </nav>
  );
}
