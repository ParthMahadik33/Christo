"use client";

import { useEffect, useRef } from "react";

interface CanLoaderProps {
  visible: boolean;
  progress: number;
  error: string | null;
  reducedMotion: boolean;
  onRetry: () => void;
}

interface FloatingParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  hue: string;
  phase: number;
}

/**
 * Screen 00 — Deep midnight-navy cinematic loader.
 * - Strictly no sunflowers, no Red Bull can, no nature imagery, no future scene previews.
 * - Soft floating metallic silver & blue particles.
 * - Minimal circular SVG progress indicator driven by genuine Scene 01 asset preloading.
 * - Exact text: "Preparing something special..."
 */
export function CanLoader({
  visible,
  progress,
  error,
  reducedMotion,
  onRetry,
}: CanLoaderProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Subtle floating silver & blue ambient particles
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !visible) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
    };
    resize();
    window.addEventListener("resize", resize);

    let seed = 31337;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const count = 34;
    const particles: FloatingParticle[] = Array.from({ length: count }, () => ({
      x: rng(),
      y: rng(),
      vx: (rng() - 0.5) * 0.00018,
      vy: -0.00012 - rng() * 0.00024,
      r: 0.9 + rng() * 1.9,
      alpha: 0.14 + rng() * 0.34,
      hue: rng() > 0.45 ? "214, 229, 252" : "120, 168, 255",
      phase: rng() * Math.PI * 2,
    }));

    const start = performance.now();
    const drawFrame = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        if (!reducedMotion) {
          p.x = (p.x + p.vx + 1) % 1;
          p.y = (p.y + p.vy + 1) % 1;
        }
        const twinkle = reducedMotion
          ? 0.8
          : 0.55 + 0.45 * Math.sin(t * 1.15 + p.phase);
        const px = p.x * w;
        const py = p.y * h;
        const radius = p.r * dpr;

        const grad = ctx.createRadialGradient(px, py, 0, px, py, radius * 2.8);
        grad.addColorStop(0, `rgba(${p.hue}, ${(p.alpha * twinkle).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${p.hue}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, radius * 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [visible, reducedMotion]);

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const clampedProgress = Math.max(0.06, Math.min(1, progress));
  const strokeDashoffset = circumference * (1 - clampedProgress);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-hidden={!visible}
      data-screen="loader"
      className="fixed inset-0 z-40 flex flex-col items-center justify-center px-6 text-center transition-opacity duration-600 ease-out"
      style={{
        opacity: visible ? 1 : 0,
        pointerEvents: visible ? "auto" : "none",
        background:
          "radial-gradient(ellipse 72% 56% at 50% 45%, #0f1e40 0%, #071024 52%, #030712 100%)",
      }}
    >
      {/* Subtle floating metallic silver & blue particles */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Restrained metallic radial halo behind ring */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-56 w-56 rounded-full opacity-35 blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(132, 178, 255, 0.32) 0%, rgba(215, 228, 248, 0.12) 48%, rgba(5, 10, 24, 0) 75%)",
        }}
      />

      <div className="relative z-10 flex flex-col items-center">
        {/* Minimal animated circular metallic progress ring */}
        <div className="relative flex h-24 w-24 items-center justify-center">
          <svg
            viewBox="0 0 88 88"
            className="h-20 w-20 -rotate-90"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id="loaderSilverBlue"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#e8f0fc" />
                <stop offset="55%" stopColor="#8db6ff" />
                <stop offset="100%" stopColor="#f3dfc4" />
              </linearGradient>
            </defs>
            {/* Subtle track */}
            <circle
              cx="44"
              cy="44"
              r={radius}
              fill="none"
              stroke="rgba(196, 214, 242, 0.14)"
              strokeWidth="1.25"
            />
            {/* Genuine progress arc */}
            <circle
              cx="44"
              cy="44"
              r={radius}
              fill="none"
              stroke="url(#loaderSilverBlue)"
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              style={{
                transition: "stroke-dashoffset 240ms ease-out",
                filter: "drop-shadow(0 0 6px rgba(138, 182, 255, 0.45))",
              }}
            />
          </svg>

          {/* Subtle orbiting metallic glint */}
          {!reducedMotion && !error && (
            <div
              aria-hidden="true"
              className="loader-orbit pointer-events-none absolute inset-0"
            >
              <span
                className="absolute left-1/2 top-[9px] h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-[#e8f1ff]"
                style={{ boxShadow: "0 0 10px 2px rgba(155, 196, 255, 0.75)" }}
              />
            </div>
          )}
        </div>

        {/* Exact required loader copy */}
        <p
          className="font-display mt-6 italic tracking-[0.04em] text-[#e6eefb]"
          style={{
            fontSize: "clamp(1.15rem, 4.4vw, 1.42rem)",
            textShadow: "0 2px 18px rgba(118, 162, 255, 0.25)",
          }}
        >
          Preparing something special...
        </p>

        {/* Graceful error recovery if asset preloading fails */}
        {error && (
          <div className="mt-6 flex flex-col items-center gap-3">
            <p className="max-w-xs font-sans text-xs text-[#b8c7e2]/80">
              {error}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-full border border-[#c7daf8]/30 bg-white/10 px-6 py-2 font-sans text-xs uppercase tracking-[0.18em] text-[#eef4ff] backdrop-blur-md transition hover:bg-white/15"
            >
              Try Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
