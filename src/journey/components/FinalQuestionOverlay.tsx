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
 * Scene 06 — Final YES / NO Response Screen.
 * - Romantic editorial keepsake layout in warm ivory, soft cream, pale peach,
 *   muted sunflower gold, and warm dark brown over the golden-hour sunflower world.
 * - Upper section: exact two-paragraph message only (no extra heading/question).
 * - Lower section: two equally weighted, full-card clickable photograph choices
 *   side by side (LEFT = Pic 17 YES, RIGHT = Pic 18 NO).
 * - Preserves existing local-only YES and NO response states cleanly.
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

  const containerRef = useRef<HTMLDivElement>(null);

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
      { opacity: 1, y: 0, duration: 0.78, ease: "power2.out" }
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
      className="fixed inset-0 z-25 overflow-y-auto overscroll-contain"
      style={{
        background:
          "linear-gradient(180deg, rgba(252, 245, 234, 0.72) 0%, rgba(248, 234, 216, 0.76) 46%, rgba(240, 220, 196, 0.84) 100%)",
      }}
    >
      {/* Discreet back-to-letter button ONLY before answering */}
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
            className="can-focus-ring pointer-events-auto inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-[#6e4f37]/30 bg-[#fbf5e9]/82 px-4 text-[#3b2718] transition-colors hover:border-[#6e4f37]/65 hover:bg-[#fbf5e9]"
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

      {/* Centered safe-area layout allowing natural vertical scrolling on small viewports */}
      <div
        className="flex min-h-[100dvh] w-full flex-col items-center justify-center px-4 sm:px-8"
        style={{
          paddingTop: "max(calc(env(safe-area-inset-top, 0px) + 56px), 44px)",
          paddingBottom: "max(calc(env(safe-area-inset-bottom, 0px) + 24px), 28px)",
        }}
      >
        <div
          ref={containerRef}
          className="w-full max-w-[440px] opacity-0 sm:max-w-[580px] lg:max-w-[620px]"
        >
          {isQuestion && (
            <section aria-label="Personal message and response choices">
              {/* UPPER SECTION — Exact two paragraphs only, centered in warm editorial serif */}
              <div
                className="mx-auto max-w-[36ch] border border-[#e1ceb3]/75 px-5 py-5 text-center shadow-[0_14px_38px_rgba(62,38,18,0.10)] sm:max-w-[54ch] sm:px-9 sm:py-6"
                style={{
                  borderRadius: "3px",
                  background:
                    "linear-gradient(164deg, rgba(253, 249, 241, 0.94) 0%, rgba(248, 238, 223, 0.92) 60%, rgba(245, 231, 212, 0.93) 100%)",
                }}
              >
                <p className="font-display text-[20px] font-normal leading-[1.46] tracking-[0.005em] text-[#322014] sm:text-[23px] sm:leading-[1.42] lg:text-[25px]">
                  {FINAL_QUESTION_CONTENT.paragraphs[0]}
                </p>
                <p className="font-display mt-3 text-[20px] italic font-normal leading-[1.46] tracking-[0.005em] text-[#432c1d] sm:mt-3.5 sm:text-[22px] sm:leading-[1.42] lg:text-[24px]">
                  {FINAL_QUESTION_CONTENT.paragraphs[1]}
                </p>
              </div>

              {/* LOWER SECTION — Two side-by-side image-led choice cards of equal visual weight */}
              <div
                role="group"
                aria-label="Choose your response"
                className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:gap-6"
              >
                {FINAL_QUESTION_CONTENT.choices.map((choice) => {
                  const isWarm = choice.accent === "warm";
                  return (
                    <button
                      key={choice.id}
                      type="button"
                      data-choice-id={choice.id}
                      onClick={() => onSelectResponse(choice.id)}
                      className={`can-focus-ring group flex w-full cursor-pointer flex-col overflow-hidden border p-2 text-center transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 sm:p-2.5 ${
                        isWarm
                          ? "border-[#d6b17e]/85 bg-[#fdf8ee]/96 shadow-[0_14px_34px_rgba(92,56,22,0.14)] hover:border-[#b98643] hover:bg-[#fef4e3] hover:shadow-[0_18px_40px_rgba(116,70,24,0.20)]"
                          : "border-[#d4c6b6]/85 bg-[#faf5ed]/96 shadow-[0_14px_34px_rgba(58,42,28,0.12)] hover:border-[#8e7a67] hover:bg-[#f4ece2] hover:shadow-[0_18px_40px_rgba(68,50,34,0.18)]"
                      }`}
                      style={{ borderRadius: "3px" }}
                    >
                      {/* Photograph frame — preserves natural photo appearance with careful subject framing */}
                      <div className="aspect-[3/4] w-full overflow-hidden bg-[#2b1d13] sm:max-h-[340px] lg:max-h-[365px]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={choice.imageSrc}
                          alt={choice.imageAlt}
                          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.02]"
                          style={{ objectPosition: choice.objectPosition }}
                        />
                      </div>

                      {/* Dedicated cream caption zone beneath photo (never overlaps photograph) */}
                      <div className="flex flex-1 flex-col items-center justify-center px-1 pt-2.5 pb-1.5 sm:px-2.5 sm:pt-3 sm:pb-2">
                        <span
                          className={`font-sans text-[13px] font-medium leading-[1.4] sm:text-[14.5px] sm:leading-[1.4] ${
                            isWarm ? "text-[#3a2214]" : "text-[#3d2d22]"
                          }`}
                        >
                          {choice.fullText}
                        </span>
                        <span
                          aria-hidden="true"
                          className={`mt-2 h-[1px] w-7 transition-all duration-300 group-hover:w-12 ${
                            isWarm ? "bg-[#c89652]/75" : "bg-[#9e8c7a]/65"
                          }`}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {isResponse && responseContent && (
            <section
              aria-live="polite"
              aria-label="Response message"
              className="mx-auto max-w-[440px] border border-[#e1ceb3]/85 px-6 py-8 text-center shadow-[0_22px_58px_rgba(44,27,13,0.18)] sm:max-w-[500px] sm:px-10 sm:py-10"
              style={{
                borderRadius: "3px",
                background:
                  "linear-gradient(164deg, rgba(253, 249, 241, 0.96) 0%, rgba(246, 236, 220, 0.95) 100%)",
              }}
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

              <p className="font-display text-[23px] italic leading-[1.48] text-[#2f1e13] sm:text-[27px]">
                {responseContent.message}
              </p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
