"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

interface SceneTransitionProps {
  active: boolean;
  reducedMotion: boolean;
  transitionBoostRef: React.MutableRefObject<number>;
  onComplete: () => void;
}

/**
 * GSAP-choreographed handoff from Scene 01 to the Scene 02 boundary.
 * Softly brightens the meadow light, stirs a gentle breeze swell, then dissolves cleanly.
 */
export function SceneTransition({
  active,
  reducedMotion,
  transitionBoostRef,
  onComplete,
}: SceneTransitionProps) {
  const veilRef = useRef<HTMLDivElement>(null);
  const completedRef = useRef(false);

  useEffect(() => {
    if (!active || completedRef.current) return;
    const veil = veilRef.current;
    if (!veil) return;

    const proxy = { boost: 0 };
    const tl = gsap.timeline({
      onComplete: () => {
        if (!completedRef.current) {
          completedRef.current = true;
          onComplete();
        }
      },
    });

    if (reducedMotion) {
      tl.to(veil, {
        opacity: 1,
        duration: 0.45,
        ease: "power1.inOut",
      });
    } else {
      tl.to(
        proxy,
        {
          boost: 1,
          duration: 1.05,
          ease: "power2.inOut",
          onUpdate: () => {
            transitionBoostRef.current = proxy.boost;
          },
        },
        0
      ).to(
        veil,
        {
          opacity: 1,
          duration: 0.9,
          ease: "power2.inOut",
        },
        0.35
      );
    }

    return () => {
      tl.kill();
    };
  }, [active, reducedMotion, transitionBoostRef, onComplete]);

  return (
    <div
      ref={veilRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 opacity-0"
      style={{
        background:
          "radial-gradient(circle at 50% 42%, #fff8ef 0%, #f7e4d3 58%, #ead0be 100%)",
      }}
    />
  );
}
