"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import {
  PHOTO_MEMORIES,
  isDeveloperPreview,
  resolvePhotoPlaceholder,
  type PhotoMemoryEntry,
} from "@/data/memories";

interface PhotoMemoryViewerProps {
  entry: PhotoMemoryEntry | null;
  reducedMotion: boolean;
  onSelectPhoto: (id: string) => void;
  onClose: () => void;
}

/**
 * Crisp, portrait-first cream Polaroid viewer opened when tapping any suspended
 * 3D Polaroid in the sunflower field.
 * - Supports horizontal swipe left/right AND explicit accessible Prev/Next buttons + keyboard arrows.
 * - Keeps live swaying 3D sunflowers softly visible around the Polaroid frame.
 * - Displays developer-only placeholder text strictly in dev preview; shows calm neutral copy to visitors.
 * - On close, returns the Polaroid to its original world position and restores the exact clearing camera state.
 */
export function PhotoMemoryViewer({
  entry,
  reducedMotion,
  onSelectPhoto,
  onClose,
}: PhotoMemoryViewerProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const swipeStartRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [imgFailed, setImgFailed] = useState(false);

  const currentIdx = entry
    ? PHOTO_MEMORIES.findIndex((p) => p.id === entry.id)
    : -1;
  const total = PHOTO_MEMORIES.length;
  const canPrev = currentIdx > 0;
  const canNext = currentIdx >= 0 && currentIdx < total - 1;

  const goPrev = useCallback(() => {
    if (!canPrev) return;
    onSelectPhoto(PHOTO_MEMORIES[currentIdx - 1].id);
  }, [canPrev, currentIdx, onSelectPhoto]);

  const goNext = useCallback(() => {
    if (!canNext) return;
    onSelectPhoto(PHOTO_MEMORIES[currentIdx + 1].id);
  }, [canNext, currentIdx, onSelectPhoto]);

  // Reset fallback flag on photo switch
  useEffect(() => {
    setImgFailed(false);
    setDragOffsetX(0);
  }, [entry?.id]);

  // Smooth GSAP entrance bringing the Polaroid gently forward
  useEffect(() => {
    const el = cardRef.current;
    if (!entry || !el) return;
    if (reducedMotion) {
      gsap.set(el, { opacity: 1, scale: 1, y: 0, rotate: 0 });
    } else {
      gsap.fromTo(
        el,
        { opacity: 0, scale: 0.9, y: 16, rotate: -1.4 },
        { opacity: 1, scale: 1, y: 0, rotate: 0, duration: 0.52, ease: "power2.out" }
      );
    }
  }, [entry, reducedMotion]);

  // Focus close button when viewer first opens
  useEffect(() => {
    if (!entry) return;
    const t = window.setTimeout(
      () => closeBtnRef.current?.focus({ preventScroll: true }),
      120
    );
    return () => window.clearTimeout(t);
  }, [Boolean(entry)]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keyboard navigation: Escape closes, Left/Right arrows step between photographs
  useEffect(() => {
    if (!entry) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [entry, onClose, goPrev, goNext]);

  // Gentle horizontal swipe support across the Polaroid card
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary) return;
    swipeStartRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 10) {
      setDragOffsetX(Math.max(-90, Math.min(90, dx * 0.45)));
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    swipeStartRef.current = null;
    setDragOffsetX(0);

    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0 && canNext) {
        goNext();
      } else if (dx > 0 && canPrev) {
        goPrev();
      }
    }
  };

  if (!entry) return null;

  const isRealPhoto = Boolean(entry.status === "ready" && entry.src && !imgFailed);
  const displaySrc =
    isRealPhoto && entry.src ? entry.src : resolvePhotoPlaceholder(entry);
  const displaySrcSet =
    isRealPhoto && entry.responsiveSrcSet ? entry.responsiveSrcSet : undefined;
  const showDevBanner = !isRealPhoto && isDeveloperPreview();
  const numLabel = String(currentIdx + 1).padStart(2, "0");
  const totalLabel = String(total).padStart(2, "0");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={entry.title}
      data-photo-viewer={entry.id}
      className="fixed inset-0 z-30 flex flex-col items-center justify-center px-5"
      style={{
        paddingTop: "max(calc(env(safe-area-inset-top, 0px) + 52px), 58px)",
        paddingBottom: "max(calc(env(safe-area-inset-bottom, 0px) + 24px), 28px)",
        background:
          "radial-gradient(circle at 50% 48%, rgba(22, 16, 10, 0.14) 0%, rgba(16, 12, 8, 0.44) 100%)",
      }}
      onClick={onClose}
    >
      {/* Top reachable Back / Close control inside top safe area */}
      <div
        className="pointer-events-none fixed inset-x-0 z-40 flex items-center justify-between px-4 sm:px-6"
        style={{
          top: "max(calc(env(safe-area-inset-top, 0px) + 14px), 16px)",
        }}
      >
        <button
          ref={closeBtnRef}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          aria-label="Close photo and return to sunflower field"
          className="can-focus-ring pointer-events-auto inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-[#fff4e0]/35 bg-[#20170f]/52 px-4 text-[#fff6e6] transition-colors hover:border-[#fff4e0]/70 hover:bg-[#20170f]/70"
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
          <span className="font-sans text-[10.5px] uppercase tracking-[0.22em]">
            Back to Field
          </span>
        </button>
      </div>

      {/* Tactile Cream Archival Polaroid Frame */}
      <div
        ref={cardRef}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className="relative w-full max-w-[392px] touch-pan-y select-none border border-[#dfd2bc] p-4 pb-6 shadow-[0_26px_72px_rgba(16,11,6,0.58)] sm:max-w-[420px] sm:p-5 sm:pb-7"
        style={{
          borderRadius: "2px",
          background:
            "linear-gradient(155deg, #fbf5e8 0%, #f5ecd9 55%, #ede0c8 100%)",
          transform: `translate3d(${dragOffsetX}px, 0, 0) rotate(${dragOffsetX * 0.03}deg)`,
          transition: dragOffsetX === 0 ? "transform 240ms ease-out" : "none",
        }}
      >
        {/* Subtle tactile top wooden clip accent echoing the 3D suspended Polaroid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-2.5 left-1/2 h-5 w-3.5 -translate-x-1/2 rounded-[1px] border border-[#8e633b]/50 bg-[#b98755] shadow-sm"
        />

        {/* Crisp Square Photograph Aperture */}
        <div className="relative aspect-square w-full overflow-hidden border border-[#b9a589]/45 bg-[#dfd0b8] shadow-[inset_0_1px_8px_rgba(48,34,20,0.18)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={displaySrc}
            srcSet={displaySrcSet}
            sizes="(max-width: 640px) 90vw, 420px"
            alt={entry.title}
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => {
              if (isRealPhoto) setImgFailed(true);
            }}
            className="h-full w-full object-cover"
          />

          {/* Developer-only placeholder cue (never shown to final production visitors) */}
          {showDevBanner && (
            <div className="pointer-events-none absolute inset-x-3 bottom-3 border border-[#fff2d6]/40 bg-[#231810]/68 px-3 py-1.5 text-center">
              <span className="font-sans text-[10px] uppercase tracking-[0.18em] text-[#fff4df]">
                PHOTO MEMORY — YOUR PHOTO GOES HERE
              </span>
            </div>
          )}
        </div>

        {/* Warm Cream Caption Chin — legible dark warm sepia typography */}
        <div className="mt-4 px-1 text-center sm:mt-5">
          <p className="font-display text-[19px] italic leading-snug text-[#37261a] sm:text-[21px]">
            {entry.caption}
          </p>
          <p className="mt-2 font-sans text-[10px] uppercase tracking-[0.24em] text-[#7a6148]">
            {entry.title} · {numLabel} / {totalLabel}
          </p>
        </div>
      </div>

      {/* Explicit Accessible Prev / Next Controls beneath Polaroid (swipe is never the only method) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="mt-5 flex items-center gap-5 text-[#fff6e6]"
      >
        <button
          type="button"
          onClick={goPrev}
          disabled={!canPrev}
          aria-label="Previous photo memory"
          className="can-focus-ring inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#fff4e0]/35 bg-[#20170f]/48 transition-all hover:border-[#fff4e0]/75 disabled:cursor-default disabled:opacity-28"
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
        </button>

        <span
          className="font-sans text-[10px] uppercase tracking-[0.24em] text-[#fff4e0]/85"
          style={{ textShadow: "0 2px 12px rgba(14, 10, 6, 0.85)" }}
        >
          {numLabel} / {totalLabel}
        </span>

        <button
          type="button"
          onClick={goNext}
          disabled={!canNext}
          aria-label="Next photo memory"
          className="can-focus-ring inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#fff4e0]/35 bg-[#20170f]/48 transition-all hover:border-[#fff4e0]/75 disabled:cursor-default disabled:opacity-28"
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
            <path d="M2 6h12" />
            <path d="M9.5 1.5L14 6l-4.5 4.5" />
          </svg>
        </button>
      </div>
    </div>
  );
}
