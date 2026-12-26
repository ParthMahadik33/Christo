"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

interface TitleOverlayProps {
  onNext: () => void;
  isTransitioning: boolean;
  reducedMotion: boolean;
  ready: boolean;
}

/**
 * Exact Scene 01 UI overlay:
 * 1. Live HTML editorial title: "One Last Mulaqat"
 * 2. One refined accessible button: "NEXT →"
 * Zero subtitles, cards, menus, sound toggles, or extra chrome.
 */
export function TitleOverlay({
  onNext,
  isTransitioning,
  reducedMotion,
  ready,
}: TitleOverlayProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const flourishRef = useRef<SVGSVGElement>(null);
  const buttonWrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const enteredRef = useRef(false);

  // Calm editorial GSAP reveal once scene initializes
  useEffect(() => {
    if (!ready || enteredRef.current) return;
    enteredRef.current = true;

    const titleEl = titleRef.current;
    const flourishEl = flourishRef.current;
    const btnWrapEl = buttonWrapRef.current;
    if (!titleEl || !btnWrapEl) return;

    if (reducedMotion) {
      gsap.set([titleEl, flourishEl, btnWrapEl], { opacity: 1, y: 0 });
      return;
    }

    const tl = gsap.timeline({ defaults: { ease: "power2.out" } });
    tl.fromTo(
      titleEl,
      { opacity: 0, y: 14 },
      { opacity: 1, y: 0, duration: 1.15 },
      0.15
    );
    if (flourishEl) {
      tl.fromTo(
        flourishEl,
        { opacity: 0, scale: 0.85 },
        { opacity: 0.72, scale: 1, duration: 0.9 },
        0.55
      );
    }
    tl.fromTo(
      btnWrapEl,
      { opacity: 0, y: 10 },
      { opacity: 1, y: 0, duration: 0.95 },
      0.65
    );

    return () => {
      tl.kill();
    };
  }, [ready, reducedMotion]);

  // Subtle fade out of UI elements during NEXT transition
  useEffect(() => {
    if (!isTransitioning) return;
    const targets = [
      titleRef.current,
      flourishRef.current,
      buttonWrapRef.current,
    ].filter(Boolean);

    gsap.to(targets, {
      opacity: 0,
      y: reducedMotion ? 0 : -10,
      duration: reducedMotion ? 0.3 : 0.75,
      ease: "power2.inOut",
      stagger: 0.05,
    });
  }, [isTransitioning, reducedMotion]);

  const handlePress = () => {
    if (isTransitioning) return;
    if (buttonRef.current && !reducedMotion) {
      gsap.fromTo(
        buttonRef.current,
        { scale: 0.96 },
        { scale: 1.0, duration: 0.28, ease: "power2.out" }
      );
    }
    onNext();
  };

  return (
    <main
      className="pointer-events-none relative z-20 flex h-full w-full flex-col items-center justify-start px-6 text-center"
      style={{
        paddingTop: "max(calc(env(safe-area-inset-top, 0px) + 11.5svh), 72px)",
        paddingBottom: "max(calc(env(safe-area-inset-bottom, 0px) + 28px), 36px)",
      }}
    >
      {/* Upper-middle open-sky editorial composition */}
      <div className="flex max-w-[92vw] flex-col items-center">
        {/* Minimalist hairline sunflower petal flourish (purely decorative, subtle) */}
        <svg
          ref={flourishRef}
          aria-hidden="true"
          viewBox="0 0 64 16"
          className="mb-3 h-3.5 w-14 opacity-0 transition-colors duration-500"
          style={{ color: "var(--title-color, #3a1e2c)" }}
        >
          <line
            x1="4"
            y1="8"
            x2="24"
            y2="8"
            stroke="currentColor"
            strokeWidth="0.7"
            strokeOpacity="0.45"
          />
          <circle
            cx="32"
            cy="8"
            r="2.1"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.85"
            strokeOpacity="0.7"
          />
          <path
            d="M32 3.2 L32 4.8 M32 11.2 L32 12.8 M27.2 8 L28.8 8 M35.2 8 L36.8 8 M28.6 4.6 L29.7 5.7 M34.3 10.3 L35.4 11.4 M35.4 4.6 L34.3 5.7 M29.7 10.3 L28.6 11.4"
            stroke="currentColor"
            strokeWidth="0.75"
            strokeLinecap="round"
            strokeOpacity="0.68"
          />
          <line
            x1="40"
            y1="8"
            x2="60"
            y2="8"
            stroke="currentColor"
            strokeWidth="0.7"
            strokeOpacity="0.45"
          />
        </svg>

        <h1
          ref={titleRef}
          className="font-display select-none italic font-medium tracking-[-0.015em] opacity-0"
          style={{
            fontSize: "clamp(2.85rem, 11.2vw, 5.25rem)",
            lineHeight: 1.04,
            color: "var(--title-color, #3a1e2c)",
            textShadow:
              "0 2px 22px var(--title-glow, rgba(255, 244, 234, 0.55)), 0 1px 4px var(--title-glow, rgba(255, 244, 234, 0.42))",
            transition: "color 280ms linear",
          }}
        >
          <span className="block sm:inline">One Last</span>
          <span className="hidden sm:inline"> </span>
          <span className="block sm:inline">Mulaqat</span>
        </h1>

        {/* Single refined NEXT button positioned cleanly below title in open sky */}
        <div
          ref={buttonWrapRef}
          className="pointer-events-auto mt-7 opacity-0 sm:mt-8"
        >
          <button
            ref={buttonRef}
            type="button"
            disabled={isTransitioning}
            onClick={handlePress}
            aria-label="Next scene"
            className="next-cta-button group relative inline-flex min-h-[50px] min-w-[152px] cursor-pointer items-center justify-center gap-2.5 rounded-full px-8 py-3 font-sans text-[13px] font-medium uppercase tracking-[0.22em] backdrop-blur-md transition-[transform,box-shadow,background-color,border-color] duration-200 active:scale-[0.96] disabled:pointer-events-none"
            style={{
              backgroundColor: "var(--btn-bg, rgba(255, 248, 240, 0.84))",
              color: "var(--btn-text, #381c2a)",
              border: "1px solid var(--btn-border, rgba(106, 67, 80, 0.24))",
              boxShadow:
                "0 8px 28px rgba(42, 22, 32, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.65)",
            }}
          >
            <span>NEXT</span>
            <span
              aria-hidden="true"
              className="inline-block text-[15px] leading-none transition-transform duration-200 group-hover:translate-x-0.5"
            >
              →
            </span>
          </button>
        </div>
      </div>
    </main>
  );
}
