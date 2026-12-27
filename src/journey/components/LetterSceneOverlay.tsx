"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { PERSONAL_LETTER } from "@/data/letter";
import type { CanExperiencePhase } from "@/canExperience/canStateStore";
import type { LetterStage } from "@/journey/components/LetterStationery3D";

interface LetterSceneOverlayProps {
  phase: CanExperiencePhase;
  letterStage: LetterStage;
  reducedMotion: boolean;
  onTriggerOpen: () => void;
  onContinueToQuestion: () => void;
  onBackToMontage: () => void;
}

/**
 * Splits a paragraph into natural sentence-length segments for a gentle,
 * readable line-by-line ink reveal (comfortable pace, never a slow typewriter).
 */
function splitIntoRevealLines(paragraph: string): string[] {
  const parts = paragraph.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g);
  if (!parts || parts.length <= 1) return [paragraph];
  return parts.map((s) => s.trim()).filter(Boolean);
}

/**
 * Prompt 2 — Tactile Physical Envelope Prompt + Aesthetic Handwritten Letter Layer.
 *
 * - `"sealed"`: Leaves the 3D wooden table, cream envelope, sunflower wax seal, fountain pen,
 *   and loose petals completely unobstructed; displays only a quiet prompt ("Open when you're ready")
 *   and an accessible open fallback for keyboard/touch users.
 * - `"opening"`: Fades UI completely out while the 3D wax seal lifts, flap opens, letter slides
 *   out & unfolds, and camera eases into the reading angle.
 * - `"reading"`: Presents an editable, accessible HTML handwritten letter (`Caveat`, warm sepia ink)
 *   on a custom deckled-edge cotton-fibre ivory sheet aligned naturally over the wooden table,
 *   ending with the understated handwritten link "One last question →".
 */
export function LetterSceneOverlay({
  phase,
  letterStage,
  reducedMotion,
  onTriggerOpen,
  onContinueToQuestion,
  onBackToMontage,
}: LetterSceneOverlayProps) {
  const isLetterPhase = phase === "letter";
  const [revealDone, setRevealDone] = useState(false);

  const promptRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const revealItemsRef = useRef<(HTMLElement | null)[]>([]);
  const finalLinkRowRef = useRef<HTMLDivElement>(null);
  const revealTlRef = useRef<gsap.core.Timeline | null>(null);

  const paragraphLines = useMemo(
    () => PERSONAL_LETTER.paragraphs.map(splitIntoRevealLines),
    []
  );

  // Reset text reveal whenever leaving reading stage
  useEffect(() => {
    if (!isLetterPhase || letterStage !== "reading") {
      setRevealDone(false);
    }
  }, [isLetterPhase, letterStage]);

  // Soft entrance of the sealed-envelope instruction
  useEffect(() => {
    if (!isLetterPhase || letterStage !== "sealed" || !promptRef.current) return;
    if (reducedMotion) {
      gsap.set(promptRef.current, { opacity: 1, y: 0 });
      return;
    }
    const tween = gsap.fromTo(
      promptRef.current,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.85, delay: 0.2, ease: "power2.out" }
    );
    return () => {
      tween.kill();
    };
  }, [isLetterPhase, letterStage, reducedMotion]);

  // Natural paper settle + comfortable progressive line-by-line handwriting reveal
  useEffect(() => {
    if (!isLetterPhase || letterStage !== "reading") return;
    const sheet = sheetRef.current;
    const items = revealItemsRef.current.filter(Boolean) as HTMLElement[];
    const linkRow = finalLinkRowRef.current;
    if (!sheet) return;

    revealTlRef.current?.kill();

    if (reducedMotion) {
      gsap.set(sheet, { opacity: 1, y: 0, scale: 1 });
      gsap.set(items, { opacity: 1, y: 0, clipPath: "inset(0 0% 0 0)" });
      if (linkRow) gsap.set(linkRow, { opacity: 1, y: 0 });
      setRevealDone(true);
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        setRevealDone(true);
      },
    });
    revealTlRef.current = tl;

    // 1. Tactile paper sheet blends smoothly into the reading framing
    tl.fromTo(
      sheet,
      { opacity: 0, y: 12, scale: 0.975 },
      { opacity: 1, y: 0, scale: 1, duration: 0.56, ease: "power2.out" },
      0
    );

    // 2. Gentle ink-flow line-by-line reveal (left-to-right feather + subtle settle)
    tl.fromTo(
      items,
      { opacity: 0, y: 4, clipPath: "inset(0 18% 0 0)" },
      {
        opacity: 1,
        y: 0,
        clipPath: "inset(0 0% 0 0)",
        duration: 0.56,
        stagger: PERSONAL_LETTER.lineRevealStaggerSec,
        ease: "power2.out",
      },
      0.26
    );

    // 3. Understated handwritten "One last question →" settles quietly beneath the signature
    if (linkRow) {
      tl.fromTo(
        linkRow,
        { opacity: 0, y: 6 },
        { opacity: 1, y: 0, duration: 0.55, ease: "power2.out" },
        "+=0.14"
      );
    }

    return () => {
      tl.kill();
    };
  }, [isLetterPhase, letterStage, reducedMotion]);

  /** Instant tap-to-finish so the reader is never forced to wait */
  const handleRevealAll = useCallback(() => {
    if (revealDone) return;
    if (revealTlRef.current) {
      revealTlRef.current.progress(1);
    } else {
      const items = revealItemsRef.current.filter(Boolean) as HTMLElement[];
      gsap.set(items, { opacity: 1, y: 0, clipPath: "inset(0 0% 0 0)" });
      if (finalLinkRowRef.current) {
        gsap.set(finalLinkRowRef.current, { opacity: 1, y: 0 });
      }
    }
    setRevealDone(true);
  }, [revealDone]);

  // Keyboard support: Enter / Space opens sealed envelope or completes handwriting reveal
  useEffect(() => {
    if (!isLetterPhase) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const tag = document.activeElement?.tagName;
      if (tag === "BUTTON" || tag === "A") return;
      if (letterStage === "sealed") {
        e.preventDefault();
        onTriggerOpen();
      } else if (letterStage === "reading" && !revealDone) {
        e.preventDefault();
        handleRevealAll();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isLetterPhase, letterStage, revealDone, onTriggerOpen, handleRevealAll]);

  if (!isLetterPhase) return null;

  let slotCursor = 0;
  const totalSlots =
    1 + paragraphLines.reduce((acc, lines) => acc + lines.length, 0) + 1;
  revealItemsRef.current.length = totalSlots;

  return (
    <div
      data-screen="personal-letter"
      data-letter-stage={letterStage}
      data-letter-unfolded={letterStage === "reading" ? "true" : "false"}
      data-letter-revealed={revealDone ? "true" : "false"}
      className="pointer-events-none fixed inset-0 z-25 flex flex-col items-center justify-between px-4 sm:px-6"
      style={{
        paddingTop: "max(calc(env(safe-area-inset-top, 0px) + 52px), 58px)",
        paddingBottom: "max(calc(env(safe-area-inset-bottom, 0px) + 20px), 24px)",
      }}
    >
      {/* Inline SVG definitions: subtle organic deckled paper edge clipPath & fine cotton grain */}
      <svg aria-hidden="true" className="pointer-events-none fixed h-0 w-0">
        <defs>
          <clipPath id="deckled-paper-edge" clipPathUnits="objectBoundingBox">
            <path d="M 0.008,0.006 Q 0.14,0.002 0.28,0.007 T 0.54,0.004 T 0.80,0.008 T 0.992,0.005 Q 0.997,0.16 0.993,0.32 T 0.996,0.64 T 0.992,0.88 L 0.994,0.993 Q 0.84,0.997 0.68,0.992 T 0.36,0.996 T 0.12,0.992 L 0.007,0.995 Q 0.003,0.82 0.008,0.66 T 0.004,0.36 T 0.008,0.14 Z" />
          </clipPath>
          <filter id="cotton-paper-grain" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.78"
              numOctaves="3"
              seed="14"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>
      </svg>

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
          aria-label="Return to previous view"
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

      {/* ================================================================= */}
      {/* STAGE 1 — SEALED 3D ENVELOPE PROMPT (3D table & seal stay clear)  */}
      {/* ================================================================= */}
      {letterStage === "sealed" && (
        <div
          ref={promptRef}
          className="mt-auto mb-3 flex flex-col items-center text-center opacity-0"
        >
          <p
            className="font-display text-[24px] italic text-[#fff8eb] sm:text-[27px]"
            style={{
              textShadow:
                "0 2px 18px rgba(18, 11, 5, 0.92), 0 1px 5px rgba(18, 11, 5, 0.85)",
            }}
          >
            {PERSONAL_LETTER.envelopePrompt}
          </p>

          <button
            type="button"
            onClick={onTriggerOpen}
            aria-label={PERSONAL_LETTER.openButtonLabel}
            className="can-focus-ring pointer-events-auto mt-2 inline-flex min-h-[44px] cursor-pointer items-center gap-2 px-4 font-sans text-[10.5px] uppercase tracking-[0.26em] text-[#fdeac7] transition-opacity hover:text-[#ffffff]"
            style={{
              textShadow: "0 2px 14px rgba(16, 10, 5, 0.92)",
            }}
          >
            <span className="border-b border-[#fdeac7]/55 pb-0.5">
              Tap the wax seal to open
            </span>
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* STAGE 3 — PHYSICAL DECKLED IVORY PAPER + HANDWRITTEN HTML LAYER   */}
      {/* ================================================================= */}
      {letterStage === "reading" && (
        <div className="pointer-events-none my-auto flex w-full items-center justify-center">
          {/* Outer wrapper carries the soft natural tabletop contact shadow */}
          <div
            className="pointer-events-auto relative w-full max-w-[440px] sm:max-w-[495px]"
            style={{
              filter:
                "drop-shadow(0 14px 28px rgba(24, 13, 6, 0.34)) drop-shadow(0 2px 5px rgba(24, 13, 6, 0.22))",
            }}
          >
            <article
              ref={sheetRef}
              aria-label="Handwritten personal letter"
              onClick={!revealDone ? handleRevealAll : undefined}
              className={`relative max-h-[calc(100dvh-106px)] w-full overflow-y-auto px-6 py-6 sm:px-9 sm:py-7 ${
                !revealDone ? "cursor-pointer" : ""
              }`}
              style={{
                clipPath: "url(#deckled-paper-edge)",
                background:
                  "linear-gradient(158deg, #f8f0df 0%, #f3e7cf 54%, #eadac0 100%)",
              }}
            >
              {/* Tactile cotton-fibre paper grain overlay */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.075] mix-blend-multiply"
                style={{ filter: "url(#cotton-paper-grain)" }}
              />

              {/* Warm golden-hour side light falling softly across the stationery from upper left */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "radial-gradient(ellipse at 12% 10%, rgba(255, 232, 182, 0.34) 0%, rgba(255, 232, 182, 0) 56%), radial-gradient(ellipse at 92% 94%, rgba(138, 102, 66, 0.14) 0%, rgba(138, 102, 66, 0) 55%)",
                }}
              />

              {/* Subtle natural horizontal fold crease where the paper unfolded */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-3 top-1/2 h-[2px]"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(146, 118, 84, 0.16) 0%, rgba(255, 250, 238, 0.34) 100%)",
                }}
              />

              {/* Optional real owner handwriting scan replacement if configured later */}
              {PERSONAL_LETTER.handwrittenScanSrc ? (
                <div className="relative z-10">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={PERSONAL_LETTER.handwrittenScanSrc}
                    alt={
                      PERSONAL_LETTER.handwrittenScanAlt ??
                      "Handwritten personal letter"
                    }
                    className="h-auto w-full object-contain"
                  />
                </div>
              ) : (
                <div className="relative z-10 mx-auto w-full max-w-[38ch] text-[#3a2617]">
                  {/* Handwritten Greeting */}
                  <h2
                    ref={(el) => {
                      revealItemsRef.current[slotCursor++] = el;
                    }}
                    className="font-handwriting text-[28px] leading-tight font-medium text-[#3c2616] opacity-0 sm:text-[31px]"
                    style={{ transform: "rotate(-0.4deg)" }}
                  >
                    {PERSONAL_LETTER.greeting}
                  </h2>

                  {/* Handwritten Body Paragraphs — natural warm brown ink, generous line height */}
                  <div className="mt-3.5 space-y-3.5 sm:mt-4 sm:space-y-4">
                    {paragraphLines.map((lines, pIdx) => (
                      <p
                        key={pIdx}
                        className="font-handwriting text-[21.5px] leading-[1.46] font-normal text-[#3b2819] sm:text-[23.5px] sm:leading-[1.48]"
                        style={{
                          transform:
                            pIdx % 2 === 0 ? "rotate(-0.18deg)" : "rotate(0.14deg)",
                        }}
                      >
                        {lines.map((line, lIdx) => {
                          const mySlot = slotCursor++;
                          return (
                            <span
                              key={lIdx}
                              ref={(el) => {
                                revealItemsRef.current[mySlot] = el;
                              }}
                              className="inline-block opacity-0"
                            >
                              {line}
                              {lIdx < lines.length - 1 ? "\u00A0" : ""}
                            </span>
                          );
                        })}
                      </p>
                    ))}
                  </div>

                  {/* Closing Handwritten Signature */}
                  <p
                    ref={(el) => {
                      revealItemsRef.current[slotCursor++] = el;
                    }}
                    className="font-handwriting mt-5 text-[25px] leading-snug font-medium text-[#3c2616] opacity-0 sm:mt-6 sm:text-[28px]"
                    style={{ transform: "rotate(-0.5deg)" }}
                  >
                    {PERSONAL_LETTER.signature}
                  </p>
                </div>
              )}

              {/* Instant skip / read-all control while progressive handwriting reveal runs */}
              {!revealDone && !PERSONAL_LETTER.handwrittenScanSrc && (
                <div className="relative z-10 mt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRevealAll();
                    }}
                    className="can-focus-ring min-h-[40px] cursor-pointer px-2 font-sans text-[9.5px] uppercase tracking-[0.22em] text-[#7c6148] transition-colors hover:text-[#3b2819]"
                  >
                    Tap to read all
                  </button>
                </div>
              )}

              {/* Understated Handwritten Ink-Stroke Link -> Final Question Scene */}
              <div
                ref={finalLinkRowRef}
                className={`relative z-10 mt-4 flex justify-end pt-2 ${
                  revealDone || PERSONAL_LETTER.handwrittenScanSrc
                    ? "opacity-100"
                    : "pointer-events-none opacity-0"
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onContinueToQuestion();
                  }}
                  aria-label="Continue to one last question"
                  className="can-focus-ring group inline-flex min-h-[44px] cursor-pointer flex-col items-end justify-center px-1.5 py-1 text-right text-[#462d1b] transition-colors hover:text-[#23140b]"
                >
                  <span className="font-handwriting text-[23px] leading-none font-medium tracking-[0.01em] sm:text-[25px]">
                    {PERSONAL_LETTER.finalQuestionLinkLabel}
                  </span>
                  {/* Delicate hand-drawn ink underline stroke (never a generic pill CTA) */}
                  <svg
                    viewBox="0 0 160 8"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    className="mt-1 h-[6px] w-[144px] text-[#6d4b31]/70 transition-all duration-300 group-hover:w-[154px] group-hover:text-[#3c2414]"
                  >
                    <path
                      d="M 2 5.2 Q 46 2.1, 96 4.4 T 158 3.2"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>
            </article>
          </div>
        </div>
      )}
    </div>
  );
}
