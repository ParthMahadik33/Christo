"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import {
  isInSunflowerField,
  type CanExperiencePhase,
} from "@/canExperience/canStateStore";

interface CanOverlayProps {
  phase: CanExperiencePhase;
  muted: boolean;
  tabHovered: boolean;
  reducedMotion: boolean;
  onPullTab: () => void;
  onToggleMute: () => void;
  onRestart: () => void;
}

/**
 * Refined Scene 01 & Scene 02 UI overlay:
 * - Scene 01 ("ready" / "opening"): Dedicated top title ("One Last Mulaqat") + subtle projected
 *   instruction ("TO OPEN, TAP THE PULL TAB") + minimal upper-right sound icon.
 * - Scene 02 ("journey") & Sunflower Universe ("sunflower"): Uncluttered cinematic full-bleed
 *   3D view with only the minimal upper-right sound icon remaining softly accessible.
 */
export function CanOverlay({
  phase,
  muted,
  tabHovered,
  reducedMotion,
  onPullTab,
  onToggleMute,
}: CanOverlayProps) {
  const titleRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);
  const enteredRef = useRef(false);

  // Calm entrance when Scene 01 reveals after Loader
  useEffect(() => {
    if (phase !== "ready") return;
    const titleEl = titleRef.current;
    const hintEl = hintRef.current;
    if (!titleEl || !hintEl) return;

    if (reducedMotion) {
      gsap.set([titleEl, hintEl], { opacity: 1, y: 0 });
      enteredRef.current = true;
      return;
    }

    const tl = gsap.timeline({ defaults: { ease: "power2.out" } });
    tl.fromTo(
      titleEl,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.95 },
      enteredRef.current ? 0.05 : 0.2
    ).fromTo(
      hintEl,
      { opacity: 0, y: 6 },
      { opacity: 1, y: 0, duration: 0.85 },
      enteredRef.current ? 0.16 : 0.55
    );
    enteredRef.current = true;

    return () => {
      tl.kill();
    };
  }, [phase, reducedMotion]);

  // Smooth fade-out of title & pull-tab instruction once the pull tab is activated
  useEffect(() => {
    if (phase !== "opening") return;
    const targets = [titleRef.current, hintRef.current].filter(Boolean);
    gsap.to(targets, {
      opacity: 0,
      y: reducedMotion ? 0 : -8,
      duration: reducedMotion ? 0.22 : 0.55,
      ease: "power2.inOut",
      stagger: 0.04,
    });
  }, [phase, reducedMotion]);

  // Keyboard accessibility fallback: Enter or Space activates the pull tab when ready
  useEffect(() => {
    if (phase !== "ready") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const activeTag = document.activeElement?.tagName;
      if (activeTag === "BUTTON" || activeTag === "A" || activeTag === "INPUT") {
        return;
      }
      e.preventDefault();
      onPullTab();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, onPullTab]);

  const showPrimaryChrome = phase === "ready" || phase === "opening";
  const isInSunflowers = isInSunflowerField(phase);

  return (
    <>
      {/* Minimal elegant bare sound icon in upper-right corner (always reachable above overlays) */}
      {phase !== "loading" && (
        <div
          className="fixed right-4 z-40 sm:right-6"
          style={{
            top: "max(calc(env(safe-area-inset-top, 0px) + 14px), 16px)",
          }}
        >
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? "Unmute sound" : "Mute sound"}
            aria-pressed={muted}
            className="can-focus-ring inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-colors duration-700 hover:opacity-100"
            style={{
              color: isInSunflowers
                ? "rgba(58, 30, 44, 0.78)"
                : "rgba(235, 228, 216, 0.76)",
              filter: isInSunflowers
                ? "drop-shadow(0 1px 6px rgba(255, 245, 232, 0.65))"
                : "drop-shadow(0 2px 8px rgba(3, 8, 22, 0.6))",
            }}
          >
            {muted ? (
              <svg
                viewBox="0 0 24 24"
                className="h-[19px] w-[19px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <line x1="22" y1="9" x2="16" y2="15" />
                <line x1="16" y1="9" x2="22" y2="15" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 24 24"
                className="h-[19px] w-[19px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            )}
          </button>
        </div>
      )}

      {/* Scene 01 Dedicated Top Title + Projected Physical Pull-Tab Instruction */}
      {showPrimaryChrome && (
        <main
          data-screen="scene-01-can"
          className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
        >
          <header
            ref={titleRef}
            className="flex w-full flex-col items-center px-14 text-center opacity-0"
            style={{
              paddingTop:
                "max(calc(env(safe-area-inset-top, 0px) + 4.4svh), 32px)",
            }}
          >
            <p
              className="font-sans uppercase text-[#dfcaa6]/75"
              style={{
                fontSize: "clamp(0.55rem, 2.05vw, 0.68rem)",
                letterSpacing: "0.24em",
              }}
            >
              A LITTLE JOURNEY, MADE JUST FOR YOU
            </p>
            <h1
              className="font-display mt-2 select-none italic font-normal tracking-[0.015em] text-[#f6f0e6]"
              style={{
                fontSize: "clamp(2.25rem, 8.4vw, 3.55rem)",
                lineHeight: 1.05,
                textShadow: "0 6px 30px rgba(3, 8, 22, 0.72)",
              }}
            >
              One Last Mulaqat
            </h1>
          </header>

          {/* Subtle non-button visual instruction anchored directly above the physical 3D pull tab */}
          <div
            ref={hintRef}
            aria-hidden="true"
            className="pointer-events-none fixed left-1/2 flex -translate-x-1/2 flex-col items-center opacity-0"
            style={{
              left: "var(--tab-x, 50%)",
              top: "calc(var(--tab-y, 33%) - 58px)",
            }}
          >
            <span
              className="whitespace-nowrap font-sans uppercase transition-colors duration-250"
              style={{
                fontSize: "clamp(0.58rem, 2.2vw, 0.66rem)",
                letterSpacing: "0.24em",
                color: tabHovered
                  ? "rgba(246, 232, 206, 0.96)"
                  : "rgba(222, 200, 168, 0.78)",
                textShadow: "0 2px 14px rgba(3, 7, 18, 0.85)",
              }}
            >
              TO OPEN, TAP THE PULL TAB
            </span>

            <div
              className={`mt-2 flex flex-col items-center ${
                reducedMotion ? "" : "tab-hint-float"
              }`}
            >
              <span
                className="block h-5 w-[1px] transition-opacity duration-250"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(226, 204, 170, 0.15) 0%, rgba(235, 214, 180, 0.85) 100%)",
                  opacity: tabHovered ? 1 : 0.78,
                }}
              />
              <svg
                viewBox="0 0 12 8"
                className="-mt-[1px] h-2 w-3"
                fill="none"
                stroke={tabHovered ? "#f6e7ce" : "#dec8a4"}
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M1.5 1.5L6 6L10.5 1.5" />
              </svg>
            </div>
          </div>

          {phase === "ready" && (
            <button
              type="button"
              onClick={onPullTab}
              aria-label="Open can by pulling the tab"
              className="sr-only focus:not-sr-only focus:pointer-events-auto focus:fixed focus:-translate-x-1/2 focus:-translate-y-1/2 focus:rounded-full focus:border focus:border-[#f0ddc1]/75 focus:bg-[#081228]/70 focus:px-4 focus:py-2 focus:font-sans focus:text-[11px] focus:uppercase focus:tracking-[0.2em] focus:text-[#f6efe5] focus:outline-none"
              style={{
                left: "var(--tab-x, 50%)",
                top: "var(--tab-y, 34%)",
              }}
            >
              Tap Pull Tab
            </button>
          )}
        </main>
      )}
    </>
  );
}
