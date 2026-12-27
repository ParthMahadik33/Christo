"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import type { CanExperiencePhase } from "@/canExperience/canStateStore";

interface FieldEntryOverlayProps {
  phase: CanExperiencePhase;
  reducedMotion: boolean;
  onExplore: () => void;
}

/**
 * Restrained post-walk affordance shown ONLY after the guided camera walk
 * settles peacefully inside the open sunflower clearing (`phase === "field_settled"`).
 * No generic pill CTA, no personal media, no letter or final question.
 */
export function FieldEntryOverlay({
  phase,
  reducedMotion,
  onExplore,
}: FieldEntryOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const visible = phase === "field_settled";

  // Calm fade-in once the camera finishes settling in the clearing
  useEffect(() => {
    const el = containerRef.current;
    if (!visible || !el) return;

    if (reducedMotion) {
      gsap.set(el, { opacity: 1, y: 0 });
      return;
    }

    const tween = gsap.fromTo(
      el,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.95, delay: 0.18, ease: "power2.out" }
    );
    return () => {
      tween.kill();
    };
  }, [visible, reducedMotion]);

  // Keyboard accessibility: Enter or Space activates Explore once settled
  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const activeTag = document.activeElement?.tagName;
      if (activeTag === "BUTTON" || activeTag === "A" || activeTag === "INPUT") {
        return;
      }
      e.preventDefault();
      onExplore();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible, onExplore]);

  if (!visible) return null;

  return (
    <div
      ref={containerRef}
      data-screen="field-clearing-settled"
      className="pointer-events-none fixed inset-x-0 z-20 flex flex-col items-center px-6 opacity-0"
      style={{
        bottom: "max(calc(env(safe-area-inset-bottom, 0px) + 26px), 32px)",
      }}
    >
      {/* Subtle vertical hairline anchoring the quiet clearing moment */}
      <span
        aria-hidden="true"
        className="mb-3 block h-6 w-[1px]"
        style={{
          background:
            "linear-gradient(180deg, rgba(252, 244, 228, 0.08) 0%, rgba(252, 244, 228, 0.72) 100%)",
          boxShadow: "0 1px 10px rgba(14, 18, 10, 0.55)",
        }}
      />

      {/* Minimal, refined editorial Explore affordance (not a bulky pill CTA) */}
      <button
        type="button"
        onClick={onExplore}
        aria-label="Explore the sunflower clearing"
        className="can-focus-ring group pointer-events-auto inline-flex min-h-[48px] min-w-[48px] cursor-pointer items-center gap-3 px-5 py-2 text-[#fcf5e8] transition-opacity duration-300 hover:opacity-100"
        style={{
          textShadow: "0 2px 18px rgba(15, 20, 10, 0.82), 0 1px 4px rgba(15, 20, 10, 0.65)",
        }}
      >
        <span
          className="font-sans text-[11px] font-medium uppercase tracking-[0.28em] border-b border-[#fcf5e8]/55 pb-1 transition-colors duration-300 group-hover:border-[#fcf5e8]"
        >
          Explore
        </span>
        <svg
          viewBox="0 0 16 10"
          className="h-2.5 w-4 -translate-y-[2px] transition-transform duration-300 group-hover:translate-x-1"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M1 5h13" />
          <path d="M10 1.5L14 5l-4 3.5" />
        </svg>
      </button>
    </div>
  );
}
