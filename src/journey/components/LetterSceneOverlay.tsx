"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { PERSONAL_LETTER } from "@/data/letter";
import type { CanExperiencePhase } from "@/canExperience/canStateStore";

interface LetterSceneOverlayProps {
  phase: CanExperiencePhase;
  reducedMotion: boolean;
  onContinueToQuestion: () => void;
  onBackToMontage: () => void;
}

/**
 * Scene 05 — The Personal Letter.
 * - Opens over the quiet sunlit sunflower clearing as a warm folded cream envelope with
 *   a tactile botanical wax seal.
 * - Tapping "Open letter" or the seal smoothly unfolds the warm cream stationery.
 * - Reveals greeting, body paragraphs, and signature at a comfortable pace (never a slow
 *   typewriter), with instant tap-to-reveal-all and full semantic HTML accessibility.
 * - Clear "Continue" action hands off cleanly to the future Final Question scene.
 */
export function LetterSceneOverlay({
  phase,
  reducedMotion,
  onContinueToQuestion,
  onBackToMontage,
}: LetterSceneOverlayProps) {
  const isLetterPhase = phase === "letter";
  const visible = isLetterPhase;

  const [isUnfolded, setIsUnfolded] = useState(false);
  const [revealDone, setRevealDone] = useState(false);

  const envelopeRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const revealItemsRef = useRef<(HTMLElement | null)[]>([]);
  const continueRowRef = useRef<HTMLDivElement>(null);
  const revealTlRef = useRef<gsap.core.Timeline | null>(null);

  // Reset to sealed folded envelope each time the visitor enters the letter scene
  useEffect(() => {
    if (isLetterPhase) {
      setIsUnfolded(false);
      setRevealDone(false);
    }
  }, [isLetterPhase]);

  // Calm entrance of the sealed cream envelope over the quiet clearing
  useEffect(() => {
    if (!isLetterPhase || isUnfolded || !envelopeRef.current) return;
    if (reducedMotion) {
      gsap.set(envelopeRef.current, { opacity: 1, y: 0, scale: 1 });
      return;
    }
    const tween = gsap.fromTo(
      envelopeRef.current,
      { opacity: 0, y: 18, scale: 0.96 },
      { opacity: 1, y: 0, scale: 1, duration: 0.9, ease: "power2.out" }
    );
    return () => {
      tween.kill();
    };
  }, [isLetterPhase, isUnfolded, reducedMotion]);

  // Restrained paper unfolding + comfortable progressive paragraph reveal
  useEffect(() => {
    if (!isLetterPhase || !isUnfolded) return;

    const sheet = sheetRef.current;
    const items = revealItemsRef.current.filter(Boolean) as HTMLElement[];
    const continueEl = continueRowRef.current;
    if (!sheet) return;

    revealTlRef.current?.kill();

    if (reducedMotion) {
      gsap.set(sheet, { opacity: 1, scaleY: 1, y: 0 });
      gsap.set(items, { opacity: 1, y: 0 });
      if (continueEl) gsap.set(continueEl, { opacity: 1, y: 0 });
      setRevealDone(true);
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        setRevealDone(true);
      },
    });
    revealTlRef.current = tl;

    // 1. Unfold paper smoothly from the fold crease
    tl.fromTo(
      sheet,
      { opacity: 0, scaleY: 0.84, y: 16 },
      {
        opacity: 1,
        scaleY: 1,
        y: 0,
        duration: 0.72,
        ease: "power2.out",
      },
      0
    );

    // 2. Comfortable staggered ink-settling reveal (greeting -> paragraphs -> signature)
    tl.fromTo(
      items,
      { opacity: 0, y: 9 },
      {
        opacity: 1,
        y: 0,
        duration: 0.72,
        stagger: PERSONAL_LETTER.paragraphStaggerSec,
        ease: "power2.out",
      },
      0.38
    );

    // 3. Calm Continue action fades in softly once the signature settles
    if (continueEl) {
      tl.fromTo(
        continueEl,
        { opacity: 0, y: 8 },
        { opacity: 1, y: 0, duration: 0.65, ease: "power2.out" },
        "+=0.15"
      );
    }

    return () => {
      tl.kill();
    };
  }, [isLetterPhase, isUnfolded, reducedMotion]);

  const handleOpenLetter = useCallback(() => {
    setIsUnfolded(true);
  }, []);

  /** Tap anywhere on the letter sheet to complete the progressive reveal immediately */
  const handleRevealAll = useCallback(() => {
    if (revealDone) return;
    if (revealTlRef.current) {
      revealTlRef.current.progress(1);
    } else {
      const items = revealItemsRef.current.filter(Boolean) as HTMLElement[];
      gsap.set(items, { opacity: 1, y: 0 });
      if (continueRowRef.current) {
        gsap.set(continueRowRef.current, { opacity: 1, y: 0 });
      }
    }
    setRevealDone(true);
  }, [revealDone]);

  // Keyboard support: Space/Enter opens sealed letter or completes reveal while reading
  useEffect(() => {
    if (!isLetterPhase) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const tag = document.activeElement?.tagName;
      if (tag === "BUTTON" || tag === "A") return;
      if (!isUnfolded) {
        e.preventDefault();
        handleOpenLetter();
      } else if (!revealDone) {
        e.preventDefault();
        handleRevealAll();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isLetterPhase, isUnfolded, revealDone, handleOpenLetter, handleRevealAll]);

  if (!visible) return null;

  const totalRevealSlots = 1 + PERSONAL_LETTER.paragraphs.length + 1; // greeting + paragraphs + signature
  revealItemsRef.current.length = totalRevealSlots;

  return (
    <div
      data-screen="personal-letter"
      data-letter-unfolded={isUnfolded ? "true" : "false"}
      data-letter-revealed={revealDone ? "true" : "false"}
      className="fixed inset-0 z-25 flex flex-col items-center justify-center px-4 sm:px-6"
      style={{
        paddingTop: "max(calc(env(safe-area-inset-top, 0px) + 56px), 62px)",
        paddingBottom: "max(calc(env(safe-area-inset-bottom, 0px) + 24px), 28px)",
        background:
          "radial-gradient(circle at 50% 48%, rgba(26, 18, 10, 0.1) 0%, rgba(18, 12, 7, 0.34) 100%)",
      }}
    >
      {/* Discreet top-left back navigation inside top safe area */}
      <div
        className="pointer-events-none fixed inset-x-0 z-30 flex items-center justify-between px-4 sm:px-6"
        style={{
          top: "max(calc(env(safe-area-inset-top, 0px) + 14px), 16px)",
        }}
      >
        <button
          type="button"
          onClick={onBackToMontage}
          aria-label="Return to montage finale"
          className="can-focus-ring pointer-events-auto inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-[#fff4e0]/30 bg-[#1e150e]/42 px-4 text-[#fff6e6] transition-colors hover:border-[#fff4e0]/65 hover:bg-[#1e150e]/60"
        >
          <svg
            viewBox="0 0 16 12"
            className="h-3 w-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.45"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M14 6H2" />
            <path d="M6.5 1.5L2 6l4.5 4.5" />
          </svg>
          <span className="font-sans text-[10px] uppercase tracking-[0.22em]">
            Back
          </span>
        </button>
      </div>

      {/* STATE 1: Sealed Folded Cream Paper Envelope + Botanical Wax Seal */}
      {isLetterPhase && !isUnfolded && (
        <div
          ref={envelopeRef}
          className="relative flex w-full max-w-[360px] flex-col items-center opacity-0 sm:max-w-[400px]"
        >
          <button
            type="button"
            onClick={handleOpenLetter}
            aria-label={PERSONAL_LETTER.openButtonLabel}
            className="can-focus-ring group relative flex w-full cursor-pointer flex-col items-center overflow-hidden border border-[#d8c7ab] px-7 pt-12 pb-10 text-center shadow-[0_26px_68px_rgba(18,12,6,0.46)] transition-transform duration-300 hover:-translate-y-0.5 active:translate-y-0"
            style={{
              borderRadius: "3px",
              background:
                "linear-gradient(160deg, #faf4e7 0%, #f4ead6 56%, #ebe0c8 100%)",
            }}
          >
            {/* Subtle folded envelope top-flap V crease */}
            <svg
              viewBox="0 0 400 132"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[112px] w-full"
            >
              <polygon
                points="0,0 400,0 200,118"
                fill="#efe2c9"
                fillOpacity="0.62"
              />
              <polyline
                points="0,0 200,118 400,0"
                fill="none"
                stroke="#cbb796"
                strokeWidth="1.35"
              />
            </svg>

            {/* Tactile matte terracotta-amber botanical wax seal at the flap apex */}
            <span
              aria-hidden="true"
              className="relative z-10 mt-10 flex h-14 w-14 items-center justify-center rounded-full border border-[#c9875d]/55 shadow-[0_6px_18px_rgba(74,34,18,0.34),inset_0_1px_2px_rgba(255,222,190,0.42)] transition-transform duration-300 group-hover:scale-105"
              style={{
                background:
                  "radial-gradient(circle at 36% 32%, #bc714c 0%, #985035 58%, #773a24 100%)",
              }}
            >
              {/* Minimal embossed sunflower rosette */}
              <svg
                viewBox="0 0 28 28"
                className="h-6 w-6 text-[#f5dec0]/85"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
              >
                <circle cx="14" cy="14" r="4.2" />
                <path d="M14 4.2v3M14 20.8v3M4.2 14h3M20.8 14h3M7.1 7.1l2.1 2.1M18.8 18.8l2.1 2.1M20.9 7.1l-2.1 2.1M9.2 18.8l-2.1 2.1" />
              </svg>
            </span>

            <p className="mt-6 font-display text-[23px] italic text-[#3b291c]">
              {PERSONAL_LETTER.envelopeLabel}
            </p>

            <span className="mt-4 inline-flex min-h-[44px] items-center gap-2 border-b border-[#6e513b]/55 px-2 pb-1 font-sans text-[10.5px] font-medium uppercase tracking-[0.26em] text-[#4a3423] transition-colors group-hover:border-[#3b291c] group-hover:text-[#2a1c12]">
              {PERSONAL_LETTER.openButtonLabel}
            </span>
          </button>
        </div>
      )}

      {/* STATE 2: Unfolded Warm Cream Stationery Letter */}
      {isLetterPhase && isUnfolded && (
        <article
          ref={sheetRef}
          aria-label="Personal letter"
          onClick={!revealDone ? handleRevealAll : undefined}
          className={`relative flex max-h-[calc(100dvh-112px)] w-full max-w-[540px] flex-col overflow-y-auto border border-[#d8c7ab] px-6 py-6 shadow-[0_28px_76px_rgba(16,11,6,0.52)] sm:px-9 sm:py-7 ${
            !revealDone ? "cursor-pointer" : ""
          }`}
          style={{
            borderRadius: "3px",
            transformOrigin: "center top",
            background:
              "linear-gradient(165deg, #fbf6ea 0%, #f6eedc 55%, #efe3cc 100%)",
          }}
        >
          {/* Soft warm sunlit corner highlight (never competes with ink legibility) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(circle at 88% 8%, rgba(255, 228, 168, 0.24) 0%, rgba(255, 228, 168, 0) 48%)",
            }}
          />

          {/* Subtle horizontal paper fold crease echo */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/2 h-[1px] bg-[#cbb796]/30"
          />

          <div className="relative z-10 mx-auto w-full max-w-[46ch]">
            {/* Greeting accent (refined serif italic — legible, never messy cursive) */}
            <h2
              ref={(el) => {
                revealItemsRef.current[0] = el;
              }}
              className="font-display text-[26px] italic font-normal text-[#3a2517] opacity-0 sm:text-[30px]"
            >
              {PERSONAL_LETTER.greeting}
            </h2>

            {/* Main letter body — high-contrast warm espresso ink, generous leading */}
            <div className="mt-5 space-y-4 sm:mt-6 sm:space-y-4.5">
              {PERSONAL_LETTER.paragraphs.map((para, idx) => (
                <p
                  key={idx}
                  ref={(el) => {
                    revealItemsRef.current[idx + 1] = el;
                  }}
                  className="font-sans text-[15px] leading-[1.78] text-[#2b1f16] opacity-0 sm:text-[16px]"
                >
                  {para}
                </p>
              ))}
            </div>

            {/* Sincere closing signature */}
            <p
              ref={(el) => {
                revealItemsRef.current[PERSONAL_LETTER.paragraphs.length + 1] = el;
              }}
              className="font-display mt-6 text-[23px] italic text-[#3a2517] opacity-0 sm:mt-7 sm:text-[26px]"
            >
              {PERSONAL_LETTER.signature}
            </p>

            {/* Tap-to-reveal-all helper while progressive reveal is running */}
            {!revealDone && (
              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRevealAll();
                  }}
                  className="can-focus-ring min-h-[40px] cursor-pointer px-2 font-sans text-[10px] uppercase tracking-[0.22em] text-[#7b6047] transition-colors hover:text-[#3a2517]"
                >
                  Tap to read all
                </button>
              </div>
            )}

            {/* Clear accessible Continue action leading to the Final Question scene */}
            <div
              ref={continueRowRef}
              className={`mt-5 flex items-center justify-end border-t border-[#d6c4a7]/70 pt-4 ${
                revealDone ? "opacity-100" : "pointer-events-none opacity-0"
              }`}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onContinueToQuestion();
                }}
                aria-label={`${PERSONAL_LETTER.continueButtonLabel} to the final question`}
                className="can-focus-ring group inline-flex min-h-[48px] cursor-pointer items-center gap-3 rounded-[2px] border border-[#3a2517]/80 bg-[#3a2517] px-6 py-2.5 font-sans text-[11px] font-medium uppercase tracking-[0.24em] text-[#faf4e8] transition-colors hover:bg-[#2a1a10]"
              >
                <span>{PERSONAL_LETTER.continueButtonLabel}</span>
                <svg
                  viewBox="0 0 16 10"
                  className="h-2.5 w-4 transition-transform duration-300 group-hover:translate-x-1"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.35"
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
        </article>
      )}
    </div>
  );
}
