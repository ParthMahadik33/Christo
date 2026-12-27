"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import {
  FINAL_QUESTION_CONTENT,
  type FinalResponseChoiceId,
} from "@/data/finalQuestion";
import type { CanExperiencePhase } from "@/canExperience/canStateStore";

interface FinalQuestionOverlayProps {
  phase: CanExperiencePhase;
  finalResponseId: FinalResponseChoiceId | null;
  reducedMotion: boolean;
  onSelectResponse: (choiceId: FinalResponseChoiceId) => void;
  onBackToLetter: () => void;
}

/**
 * Scene 06 — The Final Question & Respectful Responses.
 * - Calm, uncluttered composition over the warm golden-hour sunflower cluster.
 * - All three choices are rendered with identical visual weight, contrast, spacing,
 *   and accessibility (zero coercion, zero hidden or diminished options).
 * - Each response is handled sincerely and privately (strictly local page state;
 *   never stored, tracked, or sent to a server).
 */
export function FinalQuestionOverlay({
  phase,
  finalResponseId,
  reducedMotion,
  onSelectResponse,
  onBackToLetter,
}: FinalQuestionOverlayProps) {
  const isQuestion = phase === "final_question";
  const isResponse = phase === "response" && finalResponseId !== null;
  const visible = isQuestion || isResponse;

  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = panelRef.current;
    if (!visible || !el) return;
    if (reducedMotion) {
      gsap.set(el, { opacity: 1, y: 0 });
      return;
    }
    const tween = gsap.fromTo(
      el,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.85, ease: "power2.out" }
    );
    return () => {
      tween.kill();
    };
  }, [visible, phase, finalResponseId, reducedMotion]);

  if (!visible) return null;

  const responseContent = finalResponseId
    ? FINAL_QUESTION_CONTENT.responses[finalResponseId]
    : null;

  return (
    <div
      data-screen={isResponse ? `final-response-${finalResponseId}` : "final-question"}
      className="fixed inset-0 z-25 flex flex-col items-center justify-end px-4 sm:justify-center sm:px-6"
      style={{
        paddingTop: "max(calc(env(safe-area-inset-top, 0px) + 56px), 62px)",
        paddingBottom: "max(calc(env(safe-area-inset-bottom, 0px) + 28px), 34px)",
        background:
          "linear-gradient(180deg, rgba(28, 18, 10, 0.06) 0%, rgba(24, 15, 9, 0.16) 46%, rgba(20, 13, 8, 0.42) 100%)",
      }}
    >
      {/* Discreet back-to-letter button ONLY before answering (never shown to pressure changing an answer) */}
      {isQuestion && (
        <div
          className="pointer-events-none fixed inset-x-0 z-30 flex items-center justify-between px-4 sm:px-6"
          style={{
            top: "max(calc(env(safe-area-inset-top, 0px) + 14px), 16px)",
          }}
        >
          <button
            type="button"
            onClick={onBackToLetter}
            aria-label="Return to the personal letter"
            className="can-focus-ring pointer-events-auto inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-[#fff4e0]/35 bg-[#20160e]/44 px-4 text-[#fff6e6] transition-colors hover:border-[#fff4e0]/70 hover:bg-[#20160e]/64"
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
              Letter
            </span>
          </button>
        </div>
      )}

      {/* Calm, warm cream stationery layout preserving visibility of the sunlit sunflowers behind */}
      <div
        ref={panelRef}
        className="flex max-h-[calc(100dvh-88px)] w-full max-w-[440px] flex-col items-center justify-end gap-3.5 overflow-y-auto opacity-0 sm:max-w-[480px] sm:justify-center sm:gap-4"
      >
        {/* Playful tactile cream Polaroid keepsake above the question choices */}
        {isQuestion && FINAL_QUESTION_CONTENT.photo && (
          <figure
            className="shrink-0 border border-[#e3d2b6]/90 bg-[#fbf5e9] p-2 pb-4 shadow-[0_18px_46px_rgba(18,12,6,0.44)] sm:p-2.5 sm:pb-5"
            style={{
              borderRadius: "2px",
              transform: "rotate(-1.6deg)",
            }}
          >
            <div className="h-[188px] w-[158px] overflow-hidden bg-[#2b1d13] sm:h-[214px] sm:w-[180px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={FINAL_QUESTION_CONTENT.photo.src}
                alt={FINAL_QUESTION_CONTENT.photo.alt}
                className="h-full w-full object-cover object-[50%_40%]"
              />
            </div>
          </figure>
        )}

        <div
          className="w-full border border-[#e3d2b6]/85 px-5 py-5 text-center shadow-[0_26px_72px_rgba(18,12,6,0.48)] sm:px-9 sm:py-8"
          style={{
            borderRadius: "4px",
            background:
              "linear-gradient(162deg, rgba(251, 245, 233, 0.94) 0%, rgba(244, 234, 216, 0.94) 100%)",
          }}
        >
          {isQuestion && (
            <section aria-labelledby="final-question-heading">
              <h1
                id="final-question-heading"
                className="font-display text-[24px] italic font-normal leading-[1.2] text-[#2e1e13] sm:text-[32px]"
              >
                {FINAL_QUESTION_CONTENT.question}
              </h1>

              <p className="mx-auto mt-2.5 max-w-[38ch] font-sans text-[13.5px] leading-[1.6] text-[#4e3a2b] sm:mt-3 sm:text-[15px]">
                {FINAL_QUESTION_CONTENT.supportingLine}
              </p>

              {/* Three equally styled, equally weighted semantic choices */}
              <div
                role="group"
                aria-label="Response choices"
                className="mt-4 flex flex-col gap-2.5 sm:mt-6 sm:gap-3"
              >
                {FINAL_QUESTION_CONTENT.choices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    data-choice-id={choice.id}
                    onClick={() => onSelectResponse(choice.id)}
                    className="can-focus-ring min-h-[46px] w-full cursor-pointer rounded-[3px] border border-[#7c5f47]/45 bg-[#fbf7ef] px-5 py-2.5 text-center font-sans text-[14.5px] font-medium text-[#2c1d13] shadow-[0_1px_3px_rgba(44,29,19,0.06)] transition-colors duration-200 hover:border-[#3d2718] hover:bg-[#f2e6d0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3d2718] active:bg-[#ead9bc] sm:min-h-[50px] sm:py-3 sm:text-[15px]"
                  >
                    {choice.label}
                  </button>
                ))}
              </div>
            </section>
          )}

          {isResponse && responseContent && (
            <section
              aria-live="polite"
              aria-label="Response message"
              className="py-2"
            >
              {/* Restrained warm botanical flourish solely for the joyful affirmative answer */}
              {responseContent.id === "yes" && (
                <div
                  aria-hidden="true"
                  className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-full border border-[#c99750]/45 bg-[#f7e7c4]/70 text-[#8a551f]"
                >
                  <svg
                    viewBox="0 0 28 28"
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.35"
                  >
                    <circle cx="14" cy="14" r="4.2" />
                    <path d="M14 4.2v3M14 20.8v3M4.2 14h3M20.8 14h3M7.1 7.1l2.1 2.1M18.8 18.8l2.1 2.1M20.9 7.1l-2.1 2.1M9.2 18.8l-2.1 2.1" />
                  </svg>
                </div>
              )}

              <p className="font-display text-[23px] italic leading-[1.45] text-[#2e1e13] sm:text-[26px]">
                {responseContent.message}
              </p>

              {/* Optional configurable contact link ONLY for "talk" if owner later sets a real href */}
              {responseContent.id === "talk" &&
                responseContent.optionalLink &&
                responseContent.optionalLink.href && (
                  <div className="mt-6">
                    <a
                      href={responseContent.optionalLink.href}
                      className="can-focus-ring inline-flex min-h-[48px] items-center justify-center rounded-[3px] border border-[#3d2718] bg-[#3d2718] px-6 py-2.5 font-sans text-[12px] font-medium uppercase tracking-[0.22em] text-[#faf4e8] transition-colors hover:bg-[#2a1a10]"
                    >
                      {responseContent.optionalLink.label}
                    </a>
                  </div>
                )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
