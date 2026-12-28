"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import {
  MONTAGE_CONFIG,
  getMontageSequence,
  isDeveloperPreview,
  resolvePhotoPlaceholder,
  resolveVideoPoster,
  type MontageItem,
} from "@/data/memories";
import type { CanExperiencePhase } from "@/canExperience/canStateStore";
import { canAudio } from "@/canExperience/canAudio";

interface MemoryMontageOverlayProps {
  phase: CanExperiencePhase;
  reducedMotion: boolean;
  montageProgressRef: React.MutableRefObject<number>;
  onMontageComplete: () => void;
  onReplayMontage: () => void;
  onBackToField: () => void;
  onProceedToLetter?: () => void;
}

interface MutedExcerptVideoProps {
  src: string;
  srcWebm?: string | null;
  poster: string;
  active: boolean;
  paused: boolean;
}

/**
 * Controlled muted visual excerpt for ready video entries inside the montage.
 * Guarantees strictly muted playback, single-video activity, excerpt capping, and
 * explicit media buffer release on unmount.
 */
function MutedExcerptVideo({
  src,
  srcWebm,
  poster,
  active,
  paused,
}: MutedExcerptVideoProps) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const vid = ref.current;
    if (!vid) return;

    const sync = () => {
      if (active && !paused && !document.hidden) {
        vid.muted = true;
        void vid.play().catch(() => {
          // Silently stay on poster if low-power mode restricts muted autoplay
        });
      } else {
        vid.pause();
      }
    };

    const onTimeUpdate = () => {
      if (vid.currentTime >= MONTAGE_CONFIG.maxVideoExcerptSec) {
        vid.currentTime = 0;
      }
    };

    sync();
    vid.addEventListener("timeupdate", onTimeUpdate);
    document.addEventListener("visibilitychange", sync);
    return () => {
      vid.removeEventListener("timeupdate", onTimeUpdate);
      document.removeEventListener("visibilitychange", sync);
      vid.pause();
      vid.removeAttribute("src");
      vid.load();
    };
  }, [active, paused]);

  return (
    <video
      ref={ref}
      poster={poster}
      muted
      playsInline
      loop
      preload="metadata"
      className="h-full w-full object-cover"
    >
      {srcWebm && <source src={srcWebm} type="video/webm" />}
      <source src={src} type="video/mp4" />
    </video>
  );
}

/**
 * Choreographed cinematic Memory Montage floating over the live rising & sweeping
 * 3D Sunflower Universe.
 * - Reads directly from the central manifest (`getMontageSequence()`).
 * - Interleaves cream Polaroids and brushed-brass cinematic video frames at multiple depths.
 * - Brings one key memory closer to focus at a time with gentle parallax & warm lighting.
 * - Ends on a calm settled composition ready to transition smoothly into the future Letter.
 */
export function MemoryMontageOverlay({
  phase,
  reducedMotion,
  montageProgressRef,
  onMontageComplete,
  onReplayMontage,
  onBackToField,
  onProceedToLetter,
}: MemoryMontageOverlayProps) {
  const isPlayingPhase = phase === "montage";
  const isSettledPhase = phase === "montage_settled";
  const visible = isPlayingPhase || isSettledPhase;

  const sequence = useMemo(() => getMontageSequence(), []);
  const devPreview = useMemo(() => isDeveloperPreview(), []);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const settledRef = useRef<HTMLDivElement>(null);

  // Optional dev-only URL scrub (?montageAt=<sec>) for crisp verification
  const devMontageScrubRef = useRef<number | null>(null);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = new URLSearchParams(window.location.search).get("montageAt");
    if (raw !== null) {
      const n = Number(raw);
      if (Number.isFinite(n) && n >= 0) {
        devMontageScrubRef.current = n;
      }
    }
  }, []);

  // Master deterministic GSAP montage timeline
  useEffect(() => {
    if (!isPlayingPhase) {
      tlRef.current?.kill();
      tlRef.current = null;
      return;
    }

    setIsPaused(false);
    setElapsedSec(0);
    montageProgressRef.current = 0;

    const totalSec = reducedMotion
      ? Math.max(12, sequence.totalDurationSec * 0.6)
      : sequence.totalDurationSec;

    const proxy = { t: 0 };
    const tl = gsap.timeline({
      onComplete: () => {
        if (devMontageScrubRef.current !== null) return;
        montageProgressRef.current = 1;
        setElapsedSec(sequence.totalDurationSec);
        onMontageComplete();
      },
    });
    tlRef.current = tl;

    tl.to(proxy, {
      t: sequence.totalDurationSec,
      duration: totalSec,
      ease: "none",
      onUpdate: () => {
        const prog = Math.max(0, Math.min(1, proxy.t / sequence.totalDurationSec));
        montageProgressRef.current = prog;
        setElapsedSec(proxy.t);
      },
    });

    if (devMontageScrubRef.current !== null) {
      const target = Math.max(0, Math.min(sequence.totalDurationSec, devMontageScrubRef.current));
      const scaledTarget = (target / sequence.totalDurationSec) * totalSec;
      tl.seek(scaledTarget, false);
      tl.pause();
      setIsPaused(true);
      montageProgressRef.current = target / sequence.totalDurationSec;
      setElapsedSec(target);
      if (target >= sequence.totalDurationSec - 0.05) {
        onMontageComplete();
      }
    }

    return () => {
      tl.kill();
    };
  }, [
    isPlayingPhase,
    reducedMotion,
    sequence.totalDurationSec,
    montageProgressRef,
    onMontageComplete,
  ]);

  // Smooth fade-in of the calm finale settled state
  useEffect(() => {
    if (!isSettledPhase || !settledRef.current) return;
    montageProgressRef.current = 1;
    if (reducedMotion) {
      gsap.set(settledRef.current, { opacity: 1, y: 0 });
      return;
    }
    const tween = gsap.fromTo(
      settledRef.current,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 1.05, ease: "power2.out" }
    );
    return () => {
      tween.kill();
    };
  }, [isSettledPhase, reducedMotion, montageProgressRef]);

  // Pause both montage timeline and music cleanly when page becomes hidden
  useEffect(() => {
    if (!isPlayingPhase) return;
    const onVisChange = () => {
      if (document.hidden && tlRef.current && !tlRef.current.paused()) {
        tlRef.current.pause();
        canAudio.pauseMusic();
        setIsPaused(true);
      }
    };
    document.addEventListener("visibilitychange", onVisChange);
    return () => document.removeEventListener("visibilitychange", onVisChange);
  }, [isPlayingPhase]);

  const handleTogglePause = useCallback(() => {
    const tl = tlRef.current;
    if (!tl) return;
    if (tl.paused()) {
      tl.play();
      canAudio.resumeMusic();
      setIsPaused(false);
    } else {
      tl.pause();
      canAudio.pauseMusic();
      setIsPaused(true);
    }
  }, []);

  // Keyboard shortcuts during montage (Space toggles play/pause, Escape returns to field)
  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onBackToField();
      } else if (e.key === " " && isPlayingPhase) {
        const tag = document.activeElement?.tagName;
        if (tag === "BUTTON" || tag === "A") return;
        e.preventDefault();
        handleTogglePause();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible, isPlayingPhase, onBackToField, handleTogglePause]);

  // Compute start/end windows for every choreographed item
  const itemWindows = useMemo(() => {
    let cursor = MONTAGE_CONFIG.introDurationSec;
    return sequence.items.map((item) => {
      const start = cursor;
      const end = cursor + item.durationSec;
      cursor = end;
      return { item, start, end };
    });
  }, [sequence.items]);

  if (!visible) return null;

  const progressPct =
    sequence.totalDurationSec > 0
      ? Math.min(100, (elapsedSec / sequence.totalDurationSec) * 100)
      : 0;

  // Opening whisper title envelope (0.25s -> 2.75s while camera rises above the sunflowers)
  const introAlpha = isPlayingPhase
    ? Math.max(
        0,
        Math.min(
          1,
          elapsedSec < 1.1
            ? (elapsedSec - 0.2) / 0.85
            : (MONTAGE_CONFIG.introDurationSec - 0.15 - elapsedSec) / 0.9
        )
      )
    : 0;

  // Determine which item is currently the foreground hero (for single muted video playback)
  const primaryIndex = itemWindows.findIndex(
    (w) => elapsedSec >= w.start && elapsedSec < w.end
  );

  return (
    <div
      data-screen={isSettledPhase ? "montage-settled" : "memory-montage"}
      className="pointer-events-none fixed inset-0 z-25 overflow-hidden select-none"
    >
      {/* Subtle warm radial atmosphere vignette keeping live sunflowers luminous behind memories */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 48%, rgba(28, 19, 10, 0.04) 0%, rgba(20, 14, 8, 0.28) 100%)",
        }}
      />

      {/* Top safe-area minimal navigation (Back to field + Play/Pause) */}
      <div
        className="pointer-events-none fixed inset-x-0 z-30 flex items-center justify-between px-4 sm:px-6"
        style={{
          top: "max(calc(env(safe-area-inset-top, 0px) + 14px), 16px)",
        }}
      >
        <button
          type="button"
          onClick={onBackToField}
          aria-label="Return to sunflower field"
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
            Field
          </span>
        </button>

        {/* Leave right space for the global upper-right mute button in CanOverlay */}
        {isPlayingPhase && (
          <button
            type="button"
            onClick={handleTogglePause}
            aria-label={isPaused ? "Resume montage" : "Pause montage"}
            className="can-focus-ring pointer-events-auto mr-12 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#fff4e0]/30 bg-[#1e150e]/42 text-[#fff6e6] transition-colors hover:border-[#fff4e0]/65 hover:bg-[#1e150e]/60 sm:mr-14"
          >
            {isPaused ? (
              <svg
                viewBox="0 0 16 16"
                className="ml-0.5 h-3.5 w-3.5"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M4 2.8L13.2 8L4 13.2V2.8Z" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 16 16"
                className="h-3.5 w-3.5"
                fill="currentColor"
                aria-hidden="true"
              >
                <rect x="3.5" y="2.8" width="3" height="10.4" rx="0.6" />
                <rect x="9.5" y="2.8" width="3" height="10.4" rx="0.6" />
              </svg>
            )}
          </button>
        )}
      </div>

      {/* Opening whisper title while camera rises gracefully above the field */}
      {introAlpha > 0.01 && (
        <div
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center"
          style={{
            opacity: introAlpha,
            transform: reducedMotion
              ? "none"
              : `translate3d(0, ${(1 - introAlpha) * 10}px, 0)`,
          }}
        >
          <p
            className="font-sans text-[10px] uppercase tracking-[0.28em] text-[#fff2d8]/85"
            style={{ textShadow: "0 2px 16px rgba(20, 14, 8, 0.8)" }}
          >
            Moments kept in warm light
          </p>
          <h2
            className="font-display mt-2 text-[32px] italic font-normal text-[#fff8eb] sm:text-[42px]"
            style={{ textShadow: "0 4px 26px rgba(18, 12, 6, 0.78)" }}
          >
            Reliving these moments
          </h2>
        </div>
      )}

      {/* Depth-Layered Choreographed Floating Polaroids & Video Frames */}
      {isPlayingPhase && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-5">
          {itemWindows.map(({ item, start, end }, idx) => {
            const fadeOverlap = 1.25;
            const visibleStart = start - fadeOverlap;
            const visibleEnd = end + fadeOverlap;
            if (elapsedSec < visibleStart || elapsedSec > visibleEnd) return null;

            const isPrimary = idx === primaryIndex;
            const dur = end - start;
            const localU = (elapsedSec - start) / dur; // <0 entering from depth, 0..1 foreground focus, >1 receding

            // Compute calm, smooth opacity & 3-plane depth choreography (never chaotic!)
            let opacity = 0;
            let scale = 0.82;
            let tx = item.lane * 76;
            let ty = 14;
            let zIndex = 10;

            if (localU < 0) {
              // Gently rising out of mid-depth companion layer toward center stage
              const enterT = Math.max(0, Math.min(1, (elapsedSec - visibleStart) / fadeOverlap));
              const smooth = enterT * enterT * (3 - 2 * enterT);
              opacity = smooth * 0.42;
              scale = 0.72 + smooth * 0.16;
              tx = item.lane * (92 - smooth * 44);
              ty = 26 - smooth * 14;
              zIndex = 8;
            } else if (localU <= 1) {
              // Key foreground focus: glides gracefully closer to viewer one at a time
              const inT = Math.min(1, localU / 0.22);
              const outT = Math.min(1, (1 - localU) / 0.22);
              const edgeMask = Math.min(inT, outT);
              const smoothEdge = edgeMask * edgeMask * (3 - 2 * edgeMask);
              opacity = 0.42 + smoothEdge * 0.58;
              scale = 0.88 + Math.sin(localU * Math.PI * 0.65) * 0.12;
              tx = item.lane * (48 * (1 - Math.min(1, localU * 1.45)));
              ty = (0.5 - localU) * (reducedMotion ? 4 : 14);
              zIndex = 20;
            } else {
              // Softly receding to the opposite calm depth pocket as next memory enters
              const exitT = Math.max(0, Math.min(1, (elapsedSec - end) / fadeOverlap));
              const smooth = exitT * exitT * (3 - 2 * exitT);
              opacity = (1 - smooth) * 0.42;
              scale = 0.94 - smooth * 0.2;
              tx = -item.lane * (smooth * 72) + (item.lane === 0 ? -smooth * 54 : 0);
              ty = -8 - smooth * 22;
              zIndex = 9;
            }

            const rot = reducedMotion ? 0 : item.tiltDeg * (1 - (isPrimary ? 0.35 : 0));

            return (
              <div
                key={`${item.entry.id}-${idx}`}
                data-montage-item={item.entry.id}
                data-montage-primary={isPrimary ? "true" : "false"}
                className="absolute will-change-transform"
                style={{
                  zIndex,
                  opacity,
                  transform: `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(3)}) rotate(${rot.toFixed(2)}deg)`,
                }}
              >
                <MontageMemoryCard
                  item={item}
                  isPrimary={isPrimary}
                  isPaused={isPaused}
                  devPreview={devPreview}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Calm Settled Finale State — memories have settled, golden petals drift, ready for future Letter */}
      {isSettledPhase && (
        <div
          ref={settledRef}
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-end px-6 text-center opacity-0"
          style={{
            paddingBottom: "max(calc(env(safe-area-inset-bottom, 0px) + 34px), 42px)",
          }}
        >
          <p
            className="font-display text-[24px] italic text-[#fff8ec] sm:text-[28px]"
            style={{
              textShadow: "0 3px 22px rgba(18, 12, 6, 0.82)",
            }}
          >
            Every quiet moment, held here.
          </p>

          <span
            aria-hidden="true"
            className="my-4 block h-6 w-[1px]"
            style={{
              background:
                "linear-gradient(180deg, rgba(255, 244, 224, 0.12) 0%, rgba(255, 244, 224, 0.78) 100%)",
            }}
          />

          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-5">
            {onProceedToLetter && (
              <button
                type="button"
                onClick={onProceedToLetter}
                aria-label="Continue to the letter"
                className="can-focus-ring inline-flex min-h-[48px] cursor-pointer items-center gap-2.5 px-4 py-2 font-sans text-[11px] font-medium uppercase tracking-[0.26em] text-[#fff8eb] transition-opacity hover:opacity-100"
                style={{
                  textShadow: "0 2px 16px rgba(16, 12, 6, 0.88)",
                }}
              >
                <span className="border-b border-[#fff5df]/65 pb-1">
                  Continue
                </span>
                <svg
                  viewBox="0 0 16 10"
                  className="h-2.5 w-4 -translate-y-[2px]"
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
            )}

            <button
              type="button"
              onClick={onReplayMontage}
              aria-label="Replay memory montage"
              className="can-focus-ring inline-flex min-h-[44px] cursor-pointer items-center px-3 py-2 font-sans text-[10px] uppercase tracking-[0.24em] text-[#fae7c2]/85 transition-colors hover:text-[#fff7e6]"
              style={{
                textShadow: "0 2px 14px rgba(16, 12, 6, 0.88)",
              }}
            >
              Relive Again
            </button>

            <button
              type="button"
              onClick={onBackToField}
              aria-label="Return to sunflower field"
              className="can-focus-ring inline-flex min-h-[44px] cursor-pointer items-center px-3 py-2 font-sans text-[10px] uppercase tracking-[0.24em] text-[#fae7c2]/78 transition-colors hover:text-[#fff7e6]"
              style={{
                textShadow: "0 2px 14px rgba(16, 12, 6, 0.88)",
              }}
            >
              Back to Field
            </button>
          </div>
        </div>
      )}

      {/* Hairline golden progress whisper along the very bottom during playback */}
      {isPlayingPhase && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-6 z-30 flex items-center gap-3"
          style={{
            bottom: "max(calc(env(safe-area-inset-bottom, 0px) + 16px), 18px)",
          }}
        >
          <div className="h-[2px] flex-1 overflow-hidden rounded-full bg-[#fff5df]/24">
            <div
              className="h-full bg-[#f4cf88]"
              style={{ width: `${progressPct.toFixed(2)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

interface MontageMemoryCardProps {
  item: MontageItem;
  isPrimary: boolean;
  isPaused: boolean;
  devPreview: boolean;
}

function MontageMemoryCard({
  item,
  isPrimary,
  isPaused,
  devPreview,
}: MontageMemoryCardProps) {
  const { entry, isPlaceholder } = item;

  if (entry.type === "photo") {
    const imgSrc =
      !isPlaceholder && entry.src ? entry.src : resolvePhotoPlaceholder(entry);
    const imgSrcSet =
      !isPlaceholder && entry.responsiveSrcSet
        ? entry.responsiveSrcSet
        : undefined;
    return (
      <figure className="flex w-[min(82vw,328px)] flex-col items-center sm:w-[356px]">
        <div
          className="relative w-full border border-[#dfd2bc] p-3 pb-4 shadow-[0_24px_60px_rgba(16,11,6,0.48)] sm:p-3.5 sm:pb-5"
          style={{
            borderRadius: "2px",
            background:
              "linear-gradient(155deg, #fbf5e8 0%, #f5ecd9 55%, #ede0c8 100%)",
          }}
        >
          <div
            aria-hidden="true"
            className="absolute -top-2 left-1/2 h-4 w-3 -translate-x-1/2 rounded-[1px] border border-[#8e633b]/50 bg-[#b98755]"
          />
          <div className="relative aspect-square w-full overflow-hidden border border-[#b9a589]/45 bg-[#dfd0b8]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imgSrc}
              srcSet={imgSrcSet}
              sizes="(max-width: 640px) 82vw, 356px"
              alt={entry.caption}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
            {isPlaceholder && devPreview && (
              <div className="absolute inset-x-2.5 bottom-2.5 border border-[#fff2d6]/38 bg-[#231810]/65 px-2 py-1 text-center">
                <span className="font-sans text-[9px] uppercase tracking-[0.16em] text-[#fff4df]">
                  Photo Placeholder · Dev Preview
                </span>
              </div>
            )}
          </div>
          <figcaption className="mt-3 px-1.5 text-center font-handwriting text-[19px] font-medium leading-[1.34] text-[#352216] break-words sm:mt-3.5 sm:text-[21px]">
            {entry.caption}
          </figcaption>
        </div>
      </figure>
    );
  }

  // Video entry: keep video completely unobstructed; personal handwritten subtitle sits cleanly below the frame
  const posterSrc = resolveVideoPoster(entry);
  return (
    <figure className="flex w-[min(88vw,384px)] flex-col items-center sm:w-[448px]">
      <div
        className="relative w-full overflow-hidden border border-[#e6c792]/60 bg-[#1e150f]/88 p-2 shadow-[0_24px_64px_rgba(14,10,6,0.52)]"
        style={{ borderRadius: "3px" }}
      >
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#1a120c]">
          {!isPlaceholder && entry.src ? (
            <MutedExcerptVideo
              src={entry.src}
              srcWebm={entry.srcWebm}
              poster={posterSrc}
              active={isPrimary}
              paused={isPaused}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={posterSrc}
              alt={entry.caption}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
          )}
          {isPlaceholder && devPreview && (
            <div className="absolute top-2.5 right-2.5 border border-[#f2d8a8]/35 bg-[#20160f]/68 px-2 py-0.5">
              <span className="font-sans text-[9px] uppercase tracking-[0.16em] text-[#f5e3c2]">
                Video Placeholder · Dev Preview
              </span>
            </div>
          )}
        </div>
      </div>
      <figcaption
        className="mt-3 max-w-[34ch] px-3 text-center font-handwriting text-[20px] font-medium leading-[1.35] text-[#fff8ec] break-words sm:mt-3.5 sm:max-w-[40ch] sm:text-[22.5px]"
        style={{
          textShadow:
            "0 2px 16px rgba(16, 11, 6, 0.92), 0 1px 4px rgba(16, 11, 6, 0.85)",
        }}
      >
        {entry.caption}
      </figcaption>
    </figure>
  );
}
