"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import {
  VIDEO_MEMORIES,
  resolveVideoPoster,
  type VideoMemoryEntry,
} from "@/data/memories";
import { getWalkTerrainHeight } from "@/scene01/fieldPathMath";
import type { QualityTier } from "@/config/scene01Config";

interface VideoMemoryStations3DProps {
  visible: boolean;
  currentStationIndex: number;
  activeVideoMemoryId: string | null;
  visitedMemoryIds: readonly string[];
  tier: QualityTier;
  reducedMotion: boolean;
  onSelectStation: (id: string) => void;
}

const FRAME_INNER_W = 1.344; // matches 384px * (1.40 / 400)
const FRAME_INNER_H = 0.84; // matches 240px * (1.40 / 400)
const FRAME_BAR = 0.024;
const FRAME_DEPTH = 0.028;
const HTML_DISTANCE_FACTOR = 1.4;

interface SharedStationResources {
  topBottomBar: THREE.BoxGeometry;
  leftRightBar: THREE.BoxGeometry;
  cornerPin: THREE.CylinderGeometry;
  backingPlane: THREE.PlaneGeometry;
  haloPlane: THREE.PlaneGeometry;
  hitPlane: THREE.PlaneGeometry;
  frameMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  backingMat: THREE.MeshStandardMaterial;
  haloMat: THREE.ShaderMaterial;
  hitMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

function createSharedStationResources(): SharedStationResources {
  const outerW = FRAME_INNER_W + FRAME_BAR * 2;
  const outerH = FRAME_INNER_H + FRAME_BAR * 2;

  const topBottomBar = new THREE.BoxGeometry(outerW, FRAME_BAR, FRAME_DEPTH);
  const leftRightBar = new THREE.BoxGeometry(FRAME_BAR, FRAME_INNER_H, FRAME_DEPTH);
  const cornerPin = new THREE.CylinderGeometry(0.012, 0.012, FRAME_DEPTH + 0.008, 12);
  cornerPin.rotateX(Math.PI / 2);

  const backingPlane = new THREE.PlaneGeometry(FRAME_INNER_W + 0.01, FRAME_INNER_H + 0.01);
  const haloPlane = new THREE.PlaneGeometry(outerW * 1.42, outerH * 1.56);
  const hitPlane = new THREE.PlaneGeometry(outerW * 1.24, outerH * 1.38);

  // Subtle brushed warm champagne-brass bezel catching real golden-hour sunlight
  const frameMat = new THREE.MeshStandardMaterial({
    color: "#e6c792",
    metalness: 0.62,
    roughness: 0.36,
    emissive: "#6b471b",
    emissiveIntensity: 0.16,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: "#f5dfae",
    metalness: 0.72,
    roughness: 0.24,
    emissive: "#a5722b",
    emissiveIntensity: 0.22,
  });

  const backingMat = new THREE.MeshStandardMaterial({
    color: "#2a1e15",
    roughness: 0.65,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  // Whisper-soft warm golden rim glow behind the frame (never neon)
  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uGlowColor: { value: new THREE.Color("#ffd488") },
      uIntensity: { value: 0.22 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      varying vec2 vUv;
      uniform vec3 uGlowColor;
      uniform float uIntensity;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float d = length(p * vec2(0.92, 1.05));
        float soft = smoothstep(1.0, 0.12, d);
        float alpha = soft * soft * uIntensity;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uGlowColor, alpha);
      }
    `,
  });

  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  return {
    topBottomBar,
    leftRightBar,
    cornerPin,
    backingPlane,
    haloPlane,
    hitPlane,
    frameMat,
    accentMat,
    backingMat,
    haloMat,
    hitMat,
    dispose: () => {
      topBottomBar.dispose();
      leftRightBar.dispose();
      cornerPin.dispose();
      backingPlane.dispose();
      haloPlane.dispose();
      hitPlane.dispose();
      frameMat.dispose();
      accentMat.dispose();
      backingMat.dispose();
      haloMat.dispose();
      hitMat.dispose();
    },
  };
}

interface SingleStationProps {
  entry: VideoMemoryEntry;
  index: number;
  resources: SharedStationResources;
  isCurrentClearing: boolean;
  isNearEnoughForDom: boolean;
  isOpen: boolean;
  anyVideoOpen: boolean;
  isVisited: boolean;
  allowMutedPreview: boolean;
  reducedMotion: boolean;
  onSelect: (id: string) => void;
}

function SingleMemoryStation({
  entry,
  index,
  resources,
  isCurrentClearing,
  isNearEnoughForDom,
  isOpen,
  anyVideoOpen,
  isVisited,
  allowMutedPreview,
  reducedMotion,
  onSelect,
}: SingleStationProps) {
  const groupRef = useRef<THREE.Group>(null);
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const [hovered, setHovered] = useState(false);

  const groundY = useMemo(
    () => getWalkTerrainHeight(entry.position[0], entry.position[2]),
    [entry.position]
  );
  const baseY = groundY + entry.position[1];

  // Controlled optional muted preview playback: ONLY when real video is ready, station is in view,
  // no full video is open, hardware tier allows it, and page is visible.
  const shouldPlayPreview =
    entry.status === "ready" &&
    Boolean(entry.src) &&
    isCurrentClearing &&
    !anyVideoOpen &&
    allowMutedPreview &&
    !reducedMotion;

  useEffect(() => {
    const vid = previewVideoRef.current;
    if (!vid) return;

    const syncPlayback = () => {
      if (shouldPlayPreview && !document.hidden) {
        vid.muted = true;
        void vid.play().catch(() => {
          // Silently stay on poster if mobile low-power mode blocks muted preview
        });
      } else {
        vid.pause();
      }
    };

    syncPlayback();
    document.addEventListener("visibilitychange", syncPlayback);
    return () => {
      document.removeEventListener("visibilitychange", syncPlayback);
      vid.pause();
      vid.removeAttribute("src");
      vid.load();
    };
  }, [shouldPlayPreview]);

  // Subtle calm botanical suspension matching the gentle meadow breeze
  useFrame(({ clock }) => {
    const g = groupRef.current;
    if (!g) return;
    if (reducedMotion) {
      g.position.y = baseY;
      g.rotation.y = entry.rotation[1];
      return;
    }
    const t = clock.getElapsedTime();
    const phase = index * 1.7 + 0.5;
    g.position.y = baseY + Math.sin(t * 0.72 + phase) * 0.026;
    g.rotation.y = entry.rotation[1] + Math.sin(t * 0.45 + phase) * 0.022;
  });

  const halfW = FRAME_INNER_W * 0.5 + FRAME_BAR * 0.5;
  const halfH = FRAME_INNER_H * 0.5 + FRAME_BAR * 0.5;
  const stationNum = String(entry.sortOrder).padStart(2, "0");

  const posterSrc = resolveVideoPoster(entry);

  // Progressive discovery: keep each memory clearing intimate and uncluttered —
  // render only the active clearing's 3D frame, and hide the 3D frame while expanded
  // in VideoMemoryPlayer so only lush swaying sunflowers & sky appear behind the player.
  if (!isCurrentClearing || isOpen) return null;

  const showDomWindow = isNearEnoughForDom;

  return (
    <group
      ref={groupRef}
      name={`VideoMemoryStation_${stationNum}`}
      position={[entry.position[0], baseY, entry.position[2]]}
      rotation={[entry.rotation[0], entry.rotation[1], entry.rotation[2]]}
      scale={[entry.scale, entry.scale, entry.scale]}
    >
      {/* Whisper-soft golden rim glow behind frame */}
      <mesh
        geometry={resources.haloPlane}
        material={resources.haloMat}
        position={[0, 0, -0.026]}
      />

      {/* Recessed warm backing */}
      <mesh
        geometry={resources.backingPlane}
        material={resources.backingMat}
        position={[0, 0, -0.006]}
      />

      {/* Slender brushed champagne-brass bezel (4 mitered bars) */}
      <mesh
        geometry={resources.topBottomBar}
        material={resources.frameMat}
        position={[0, halfH, 0]}
      />
      <mesh
        geometry={resources.topBottomBar}
        material={resources.frameMat}
        position={[0, -halfH, 0]}
      />
      <mesh
        geometry={resources.leftRightBar}
        material={resources.frameMat}
        position={[-halfW, 0, 0]}
      />
      <mesh
        geometry={resources.leftRightBar}
        material={resources.frameMat}
        position={[halfW, 0, 0]}
      />

      {/* Delicate corner botanical pins */}
      <mesh
        geometry={resources.cornerPin}
        material={resources.accentMat}
        position={[-halfW, halfH, 0]}
      />
      <mesh
        geometry={resources.cornerPin}
        material={resources.accentMat}
        position={[halfW, halfH, 0]}
      />
      <mesh
        geometry={resources.cornerPin}
        material={resources.accentMat}
        position={[-halfW, -halfH, 0]}
      />
      <mesh
        geometry={resources.cornerPin}
        material={resources.accentMat}
        position={[halfW, -halfH, 0]}
      />

      {/* Generous invisible 3D raycast hit target so tapping anywhere on/near the frame opens it */}
      <mesh
        geometry={resources.hitPlane}
        material={resources.hitMat}
        position={[0, 0, 0.024]}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(entry.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = "";
        }}
      />

      {/* 3D-Anchored HTML5 Media Window seated pixel-exact inside the brass frame */}
      {showDomWindow && (
        <Html
          transform
          position={[0, 0, 0.016]}
          distanceFactor={HTML_DISTANCE_FACTOR}
          zIndexRange={[16, 0]}
          style={{
            pointerEvents: anyVideoOpen ? "none" : "auto",
            opacity: anyVideoOpen ? 0.25 : 1,
            transition: "opacity 320ms ease",
          }}
        >
          {/* Outer box is EXACTLY 384x240 so Drei centers it pixel-flush inside the 3D brass bezel */}
          <div className="relative h-[240px] w-[384px] select-none">
            <button
              type="button"
              data-memory-station={entry.id}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(entry.id);
              }}
              onMouseEnter={() => setHovered(true)}
              onMouseLeave={() => setHovered(false)}
              aria-label={`Open ${entry.title}`}
              className="group relative block h-full w-full cursor-pointer overflow-hidden bg-[#261a12] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f7dfae]"
              style={{
                boxShadow: hovered
                  ? "inset 0 0 0 1px rgba(255, 241, 210, 0.58)"
                  : "inset 0 0 0 1px rgba(255, 238, 204, 0.28)",
              }}
            >
              {entry.status === "ready" && entry.src ? (
                <video
                  ref={previewVideoRef}
                  poster={posterSrc}
                  muted
                  playsInline
                  loop
                  preload="metadata"
                  className="h-full w-full object-cover"
                >
                  {entry.srcWebm && (
                    <source src={entry.srcWebm} type="video/webm" />
                  )}
                  <source src={entry.src} type="video/mp4" />
                </video>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={posterSrc}
                  alt={entry.title}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
              )}

              {/* Warm golden-hour film-edge glaze so frame integrates organically with meadow lighting */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(255, 232, 188, 0.08) 0%, rgba(28, 18, 12, 0.02) 48%, rgba(22, 14, 10, 0.4) 100%)",
                }}
              />

              {/* Subtle restrained play affordance centered gently in the memory window */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span
                  className="flex h-12 w-12 items-center justify-center rounded-full border transition-all duration-300"
                  style={{
                    borderColor: hovered
                      ? "rgba(255, 244, 218, 0.88)"
                      : "rgba(255, 240, 210, 0.58)",
                    backgroundColor: hovered
                      ? "rgba(38, 26, 16, 0.48)"
                      : "rgba(38, 26, 16, 0.28)",
                    transform: hovered ? "scale(1.06)" : "scale(1)",
                  }}
                >
                  <svg
                    viewBox="0 0 16 16"
                    className="ml-0.5 h-3.5 w-3.5 text-[#fff7e6]"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M4 2.8L13.2 8L4 13.2V2.8Z" />
                  </svg>
                </span>
              </div>

              {/* Tiny visited dot in top-right corner when already discovered */}
              {isVisited && (
                <span
                  aria-label="Visited"
                  className="pointer-events-none absolute top-3 right-3 h-2 w-2 rounded-full bg-[#ffe3a8]"
                  style={{ boxShadow: "0 0 8px rgba(255, 224, 152, 0.85)" }}
                />
              )}
            </button>

            {/* Caption positioned absolutely BELOW the 240px box so it never shifts frame centering */}
            <div
              className="pointer-events-none absolute top-full left-1/2 mt-4 w-[364px] -translate-x-1/2 text-center"
              style={{
                textShadow:
                  "0 2px 14px rgba(16, 12, 6, 0.94), 0 1px 4px rgba(16, 12, 6, 0.85)",
              }}
            >
              <p className="font-display text-[15px] italic leading-snug tracking-[0.02em] text-[#fff7e8]">
                {entry.caption}
              </p>
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}

/**
 * Mounts all progressive Video Memory stations inside the existing Sunflower Universe.
 * Stations are staggered along the winding meadow route so visitors discover them one
 * clearing at a time rather than seeing a cluttered row.
 */
export function VideoMemoryStations3D({
  visible,
  currentStationIndex,
  activeVideoMemoryId,
  visitedMemoryIds,
  tier,
  reducedMotion,
  onSelectStation,
}: VideoMemoryStations3DProps) {
  const resources = useMemo(() => createSharedStationResources(), []);

  useEffect(() => {
    return () => {
      document.body.style.cursor = "";
      resources.dispose();
    };
  }, [resources]);

  if (!visible) return null;

  const anyVideoOpen = activeVideoMemoryId !== null;
  const allowMutedPreview = tier === "high";

  return (
    <group name="VideoMemoryStationsGroup">
      {VIDEO_MEMORIES.map((entry, idx) => {
        const isCurrentClearing = idx === currentStationIndex;
        // Progressive discovery: render HTML window only for the current clearing (and subtle next clearing peek)
        const isNearEnoughForDom = idx === currentStationIndex || idx === currentStationIndex + 1;
        const isOpen = activeVideoMemoryId === entry.id;
        const isVisited = visitedMemoryIds.includes(entry.id);

        return (
          <SingleMemoryStation
            key={entry.id}
            entry={entry}
            index={idx}
            resources={resources}
            isCurrentClearing={isCurrentClearing}
            isNearEnoughForDom={isNearEnoughForDom}
            isOpen={isOpen}
            anyVideoOpen={anyVideoOpen}
            isVisited={isVisited}
            allowMutedPreview={allowMutedPreview}
            reducedMotion={reducedMotion}
            onSelect={onSelectStation}
          />
        );
      })}
    </group>
  );
}
