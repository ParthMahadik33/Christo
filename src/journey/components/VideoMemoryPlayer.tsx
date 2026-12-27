"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import {
  isDeveloperPreview,
  resolveVideoPoster,
  type VideoMemoryEntry,
} from "@/data/memories";
import { canAudio } from "@/canExperience/canAudio";

interface VideoMemoryPlayerProps {
  entry: VideoMemoryEntry | null;
  reducedMotion: boolean;
  onClose: () => void;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/**
 * Refined in-world expanded video memory window.
 * - Uses native HTML5 <video playsInline> whenever `entry.status === "ready" && entry.src`.
 * - Displays the designed placeholder poster + working preview controls when `status === "placeholder"`.
 * - Never autoplays with sound; playback with sound follows direct user gesture.
 * - Pauses automatically on close, station change, or page visibility hidden.
 * - Keeps the surrounding live 3D sunflower clearing vividly visible around the frame.
 */
export function VideoMemoryPlayer({
  entry,
  reducedMotion,
  onClose,
}: VideoMemoryPlayerProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const isRealVideo = Boolean(entry && entry.status === "ready" && entry.src);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(entry?.placeholderDurationSec ?? 24);
  const [videoError, setVideoError] = useState(false);

  // Reset playback state whenever the active memory changes
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setVideoError(false);
    setDuration(entry?.placeholderDurationSec ?? 24);
    canAudio.setVideoDucking(false);

    return () => {
      canAudio.setVideoDucking(false);
    };
  }, [entry?.id, entry?.placeholderDurationSec]);

  // Smooth GSAP frame expansion entrance
  useEffect(() => {
    const el = frameRef.current;
    if (!entry || !el) return;
    if (reducedMotion) {
      gsap.set(el, { opacity: 1, scale: 1, y: 0 });
    } else {
      gsap.fromTo(
        el,
        { opacity: 0, scale: 0.92, y: 12 },
        { opacity: 1, scale: 1, y: 0, duration: 0.55, ease: "power2.out" }
      );
    }
    // Focus close button cleanly for keyboard accessibility without scrolling
    const t = window.setTimeout(() => closeBtnRef.current?.focus({ preventScroll: true }), 120);
    return () => window.clearTimeout(t);
  }, [entry, reducedMotion]);

  // Pause video whenever page becomes hidden or component unmounts
  useEffect(() => {
    if (!entry) return;
    const handleVisibility = () => {
      if (document.hidden) {
        if (videoRef.current) videoRef.current.pause();
        setIsPlaying(false);
        canAudio.setVideoDucking(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("keydown", handleKeyDown);
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.removeAttribute("src");
        videoRef.current.load();
      }
      canAudio.setVideoDucking(false);
    };
  }, [entry, onClose]);

  // Simulated gentle preview clock when station is in placeholder mode so all controls work smoothly
  useEffect(() => {
    if (!entry || isRealVideo || !isPlaying) return;
    let rafId = 0;
    let last = performance.now();
    const maxDur = entry.placeholderDurationSec || 24;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= maxDur) {
          setIsPlaying(false);
          return 0;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [entry, isRealVideo, isPlaying]);

  const handleTogglePlay = useCallback(() => {
    if (!entry) return;
    if (isRealVideo && !videoError) {
      const vid = videoRef.current;
      if (!vid) return;
      if (vid.paused) {
        vid.muted = isMuted;
        void vid
          .play()
          .then(() => {
            setIsPlaying(true);
            canAudio.setVideoDucking(!isMuted);
          })
          .catch(() => {
            // Fallback: if browser blocks unmuted play, start muted so user still sees video immediately
            vid.muted = true;
            setIsMuted(true);
            void vid
              .play()
              .then(() => setIsPlaying(true))
              .catch(() => setIsPlaying(false));
          });
      } else {
        vid.pause();
        setIsPlaying(false);
        canAudio.setVideoDucking(false);
      }
    } else {
      setIsPlaying((prev) => !prev);
    }
  }, [entry, isRealVideo, videoError, isMuted]);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (videoRef.current) {
        videoRef.current.muted = next;
      }
      if (isRealVideo && isPlaying) {
        canAudio.setVideoDucking(!next);
      }
      return next;
    });
  }, [isRealVideo, isPlaying]);

  const handleSeek = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const nextTime = Number(e.target.value);
      setCurrentTime(nextTime);
      if (isRealVideo && videoRef.current && Number.isFinite(nextTime)) {
        videoRef.current.currentTime = nextTime;
      }
    },
    [isRealVideo]
  );

  const handleClose = useCallback(() => {
    if (videoRef.current) {
      videoRef.current.pause();
    }
    setIsPlaying(false);
    canAudio.setVideoDucking(false);
    onClose();
  }, [onClose]);

  if (!entry) return null;

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const stationNum = String(entry.sortOrder).padStart(2, "0");
  const posterSrc = resolveVideoPoster(entry);
  const showDevHint = !isRealVideo && isDeveloperPreview();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={entry.title}
      data-video-player={entry.id}
      className="fixed inset-0 z-30 flex items-center justify-center px-4 sm:px-6"
      style={{
        paddingTop: "max(calc(env(safe-area-inset-top, 0px) + 56px), 62px)",
        paddingBottom: "max(calc(env(safe-area-inset-bottom, 0px) + 28px), 34px)",
        background:
          "radial-gradient(circle at 50% 48%, rgba(24, 16, 10, 0.14) 0%, rgba(16, 11, 7, 0.42) 100%)",
      }}
      onClick={handleClose}
    >
      {/* Expanded in-world memory frame (sunflowers stay visibly swaying around all sides) */}
      <div
        ref={frameRef}
        onClick={(e) => e.stopPropagation()}
        className="relative flex w-full max-w-[540px] flex-col overflow-hidden border border-[#e6c792]/55 bg-[#1e150f]/92 shadow-[0_24px_70px_rgba(14,10,6,0.62)]"
        style={{
          borderRadius: "4px",
        }}
      >
        {/* Top understated header bar with reachable safe-area Close button */}
        <div className="flex items-center justify-between border-b border-[#e6c792]/20 px-4 py-2">
          <div className="min-w-0 pr-3">
            <p className="truncate font-sans text-[10px] uppercase tracking-[0.24em] text-[#ecd2a4]/85">
              Clearing {stationNum}
              {showDevHint ? " · Placeholder" : ""}
            </p>
            <h2 className="truncate font-display text-[17px] italic text-[#fff6e6] sm:text-[19px]">
              {showDevHint
                ? `VIDEO MEMORY ${stationNum} — YOUR VIDEO GOES HERE`
                : entry.title}
            </h2>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={handleClose}
            aria-label="Close video memory"
            className="can-focus-ring inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#f6e8cf]/85 transition-colors hover:bg-[#f6e8cf]/10 hover:text-[#fff8eb]"
          >
            <svg
              viewBox="0 0 20 20"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <line x1="4.5" y1="4.5" x2="15.5" y2="15.5" />
              <line x1="15.5" y1="4.5" x2="4.5" y2="15.5" />
            </svg>
          </button>
        </div>

        {/* Video / Designed Placeholder Viewport (16:10 comfortable cinema framing) */}
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#1a120c]">
          {isRealVideo && !videoError ? (
            <video
              ref={videoRef}
              poster={posterSrc}
              playsInline
              preload="metadata"
              muted={isMuted}
              onClick={handleTogglePlay}
              onLoadedMetadata={(e) => {
                const d = e.currentTarget.duration;
                if (Number.isFinite(d) && d > 0) setDuration(d);
              }}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onEnded={() => {
                setIsPlaying(false);
                canAudio.setVideoDucking(false);
              }}
              onError={() => setVideoError(true)}
              className="h-full w-full cursor-pointer object-cover"
            >
              {entry.srcWebm && (
                <source src={entry.srcWebm} type="video/webm" />
              )}
              {entry.src && <source src={entry.src} type="video/mp4" />}
            </video>
          ) : (
            <div
              onClick={handleTogglePlay}
              className="relative h-full w-full cursor-pointer overflow-hidden"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={posterSrc}
                alt={entry.title}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-1000"
                style={{
                  transform:
                    isPlaying && !reducedMotion ? "scale(1.045)" : "scale(1.0)",
                }}
              />
              {/* Subtle warm sunlight shimmer while previewing placeholder */}
              {isPlaying && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      "radial-gradient(circle at 50% 42%, rgba(255, 224, 152, 0.16) 0%, rgba(255, 200, 120, 0) 68%)",
                  }}
                />
              )}
              {showDevHint && (
                <div className="pointer-events-none absolute top-3 right-3 border border-[#f2d8a8]/35 bg-[#20160f]/68 px-2.5 py-1">
                  <span className="font-sans text-[9.5px] uppercase tracking-[0.2em] text-[#f5e3c2]">
                    {isPlaying ? "Previewing Placeholder" : "Placeholder Ready"}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Subtle central play overlay when paused */}
          {!isPlaying && (
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={`Play ${entry.title}`}
              className="can-focus-ring absolute inset-0 flex cursor-pointer items-center justify-center bg-[#18100a]/15 transition-colors hover:bg-[#18100a]/25"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full border border-[#fff2d6]/75 bg-[#24180f]/55 text-[#fff7e6] transition-transform duration-200 hover:scale-105">
                <svg
                  viewBox="0 0 18 18"
                  className="ml-0.5 h-5 w-5"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M4.5 3.2L15 9L4.5 14.8V3.2Z" />
                </svg>
              </span>
            </button>
          )}
        </div>

        {/* Accessible Mobile Playback Controls (Play/Pause, Progress Scrubber, Time, Mute/Unmute) */}
        <div className="flex flex-col gap-2 border-t border-[#e6c792]/20 px-4 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? "Pause video" : "Play video"}
              className="can-focus-ring inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#e6c792]/35 text-[#fff6e6] transition-colors hover:border-[#e6c792]/75 hover:bg-[#e6c792]/10"
            >
              {isPlaying ? (
                <svg
                  viewBox="0 0 16 16"
                  className="h-4 w-4"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <rect x="3.5" y="2.8" width="3" height="10.4" rx="0.6" />
                  <rect x="9.5" y="2.8" width="3" height="10.4" rx="0.6" />
                </svg>
              ) : (
                <svg
                  viewBox="0 0 16 16"
                  className="ml-0.5 h-4 w-4"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M4 2.8L13.2 8L4 13.2V2.8Z" />
                </svg>
              )}
            </button>

            <div className="flex min-w-0 flex-1 flex-col gap-1 px-1">
              <div className="relative flex h-8 items-center">
                <div className="h-[3px] w-full overflow-hidden rounded-full bg-[#f5e3c2]/22">
                  <div
                    className="h-full bg-[#efc986]"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={duration}
                  step={0.1}
                  value={currentTime}
                  onChange={handleSeek}
                  aria-label="Video playback progress"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </div>
              <div className="flex justify-between font-sans text-[10px] tracking-[0.12em] text-[#ecd7b4]/75">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted ? "Unmute video" : "Mute video"}
              aria-pressed={isMuted}
              className="can-focus-ring inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#f6e8cf]/85 transition-colors hover:bg-[#f6e8cf]/10 hover:text-[#fff8eb]"
            >
              {isMuted ? (
                <svg
                  viewBox="0 0 24 24"
                  className="h-[18px] w-[18px]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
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
                  className="h-[18px] w-[18px]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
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

          {/* Personal sentence caption area + editor-friendly manifest note when placeholder */}
          <div className="border-t border-[#e6c792]/15 pt-2.5 text-center">
            <p className="font-display text-[15px] italic leading-relaxed text-[#fff5e4]/92 sm:text-[16px]">
              {entry.caption}
            </p>
            {showDevHint && (
              <p className="mt-1 font-sans text-[10px] tracking-[0.14em] text-[#e7cca0]/65">
                Add your video in{" "}
                <span className="text-[#f5dfa8]/90">public/media/videos/</span>{" "}
                &amp; update{" "}
                <span className="text-[#f5dfa8]/90">src/data/memories.ts</span>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
