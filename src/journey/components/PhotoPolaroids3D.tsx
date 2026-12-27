"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import {
  PHOTO_MEMORIES,
  isDeveloperPreview,
  resolvePhotoPlaceholder,
  type PhotoMemoryEntry,
} from "@/data/memories";
import { getWalkTerrainHeight } from "@/scene01/fieldPathMath";

interface PhotoPolaroids3DProps {
  visible: boolean;
  currentStationIndex: number;
  activePhotoMemoryId: string | null;
  anyOverlayOpen: boolean;
  visitedMemoryIds: readonly string[];
  reducedMotion: boolean;
  onSelectPhoto: (id: string) => void;
}

const CARD_W = 0.38;
const CARD_H = 0.46;
const CARD_D = 0.007;

interface SharedPolaroidGeoms {
  cardFront: THREE.PlaneGeometry;
  cardBody: THREE.BoxGeometry;
  clipBody: THREE.BoxGeometry;
  clipSpring: THREE.TorusGeometry;
  thread: THREE.TorusGeometry;
  hitPlane: THREE.PlaneGeometry;
  paperBackMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  threadMat: THREE.MeshStandardMaterial;
  hitMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

function createSharedPolaroidResources(): SharedPolaroidGeoms {
  const cardFront = new THREE.PlaneGeometry(CARD_W, CARD_H);
  const cardBody = new THREE.BoxGeometry(CARD_W, CARD_H, CARD_D);
  const clipBody = new THREE.BoxGeometry(0.022, 0.062, 0.022);
  const clipSpring = new THREE.TorusGeometry(0.0085, 0.0022, 6, 12);
  // Subtle short botanical twine knot/loop above the wooden clip (never pokes awkwardly into empty sky)
  const thread = new THREE.TorusGeometry(0.022, 0.0024, 6, 16);
  const hitPlane = new THREE.PlaneGeometry(CARD_W * 1.65, CARD_H * 1.55);

  const paperBackMat = new THREE.MeshStandardMaterial({
    color: "#efe6d4",
    roughness: 0.92,
    metalness: 0.0,
    emissive: "#5e4c36",
    emissiveIntensity: 0.07,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    color: "#b78655",
    roughness: 0.84,
    metalness: 0.02,
    emissive: "#4f341b",
    emissiveIntensity: 0.08,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: "#d9b980",
    roughness: 0.38,
    metalness: 0.7,
  });

  const threadMat = new THREE.MeshStandardMaterial({
    color: "#d5be95",
    roughness: 0.9,
    metalness: 0.0,
    transparent: true,
    opacity: 0.68,
  });

  const hitMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  return {
    cardFront,
    cardBody,
    clipBody,
    clipSpring,
    thread,
    hitPlane,
    paperBackMat,
    woodMat,
    brassMat,
    threadMat,
    hitMat,
    dispose: () => {
      cardFront.dispose();
      cardBody.dispose();
      clipBody.dispose();
      clipSpring.dispose();
      thread.dispose();
      hitPlane.dispose();
      paperBackMat.dispose();
      woodMat.dispose();
      brassMat.dispose();
      threadMat.dispose();
      hitMat.dispose();
    },
  };
}

/**
 * Draws a warm archival cream Polaroid card front texture (paper grain, recessed photo window,
 * warm sepia caption in the lower chin) into an HTMLCanvasElement for crisp real-3D PBR rendering.
 */
function paintPolaroidCanvas(
  canvas: HTMLCanvasElement,
  entry: PhotoMemoryEntry,
  img: HTMLImageElement | null,
  devPreview: boolean
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const W = canvas.width;
  const H = canvas.height;

  // 1. Warm cream archival paper base
  const paperGrad = ctx.createLinearGradient(0, 0, W, H);
  paperGrad.addColorStop(0, "#f9f3e6");
  paperGrad.addColorStop(0.55, "#f5ecd9");
  paperGrad.addColorStop(1, "#ede1ca");
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle tactile paper fiber speckling (deterministic pseudo-random)
  let seed = entry.sortOrder * 7919 + 131;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 650; i++) {
    const px = rng() * W;
    const py = rng() * H;
    const alpha = 0.02 + rng() * 0.04;
    ctx.fillStyle = rng() > 0.5 ? `rgba(128, 98, 66, ${alpha})` : `rgba(255, 252, 245, ${alpha})`;
    ctx.fillRect(px, py, 1.4, 1.4);
  }

  // Subtle outer card border
  ctx.strokeStyle = "rgba(146, 118, 86, 0.25)";
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, W - 3, H - 3);

  // 2. Recessed square photo aperture
  const padX = Math.round(W * 0.072);
  const padTop = Math.round(H * 0.062);
  const photoW = W - padX * 2;
  const photoH = photoW;

  ctx.save();
  ctx.beginPath();
  ctx.rect(padX, padTop, photoW, photoH);
  ctx.clip();

  if (img && img.complete && img.naturalWidth > 0) {
    // Center-crop cover fill inside square aperture
    const scale = Math.max(photoW / img.naturalWidth, photoH / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, padX + (photoW - dw) / 2, padTop + (photoH - dh) / 2, dw, dh);
  } else {
    const fallbackGrad = ctx.createRadialGradient(
      padX + photoW * 0.38,
      padTop + photoH * 0.34,
      10,
      padX + photoW * 0.5,
      padTop + photoH * 0.5,
      photoW * 0.72
    );
    fallbackGrad.addColorStop(0, "#fae2b6");
    fallbackGrad.addColorStop(0.6, "#d4a170");
    fallbackGrad.addColorStop(1, "#7c5a41");
    ctx.fillStyle = fallbackGrad;
    ctx.fillRect(padX, padTop, photoW, photoH);
  }

  // Soft recessed inner print shadow
  ctx.strokeStyle = "rgba(56, 38, 22, 0.28)";
  ctx.lineWidth = 5;
  ctx.strokeRect(padX, padTop, photoW, photoH);

  // Developer-only placeholder cue on the print (never shown in production visitor builds)
  if (devPreview && (entry.status === "placeholder" || !entry.src)) {
    ctx.fillStyle = "rgba(32, 22, 14, 0.52)";
    ctx.fillRect(padX + 18, padTop + photoH - 48, photoW - 36, 30);
    ctx.fillStyle = "#fff4df";
    ctx.font = "500 12px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PHOTO MEMORY — YOUR PHOTO GOES HERE", padX + photoW / 2, padTop + photoH - 33);
  }
  ctx.restore();

  // 3. Legible dark warm-sepia handwritten-style caption in the lower cream chin
  const chinTop = padTop + photoH;
  const chinHeight = H - chinTop;
  const maxTextW = photoW - 14;

  ctx.fillStyle = "#3a281c";
  ctx.font = "italic 23px Georgia, 'Cormorant Garamond', serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const words = entry.caption.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxTextW && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  const clampedLines = lines.slice(0, 2);

  const lineGap = 28;
  const startY =
    chinTop + chinHeight * 0.48 - ((clampedLines.length - 1) * lineGap) / 2;
  clampedLines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, startY + idx * lineGap);
  });
}

interface SinglePolaroidProps {
  entry: PhotoMemoryEntry;
  index: number;
  resources: SharedPolaroidGeoms;
  isCurrentClearing: boolean;
  isOpen: boolean;
  anyOverlayOpen: boolean;
  isVisited: boolean;
  reducedMotion: boolean;
  onSelect: (id: string) => void;
}

function SinglePolaroid({
  entry,
  index,
  resources,
  isCurrentClearing,
  isOpen,
  anyOverlayOpen,
  isVisited,
  reducedMotion,
  onSelect,
}: SinglePolaroidProps) {
  const pivotRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  const groundY = useMemo(
    () => getWalkTerrainHeight(entry.position[0], entry.position[2]),
    [entry.position]
  );
  // Top clip pivot sits at centerY + CARD_H / 2 so gentle sway swings naturally like a hanging keepsake
  const pivotY = groundY + entry.position[1] + (CARD_H * entry.scale) * 0.5;

  const { frontMat, texture } = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 620;
    const devPreview = isDeveloperPreview();
    paintPolaroidCanvas(canvas, entry, null, devPreview);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;

    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.88,
      metalness: 0.0,
      emissive: new THREE.Color("#735d42"),
      emissiveIntensity: 0.1,
    });

    return { frontMat: mat, texture: tex, canvas };
  }, [entry]);

  // Lazy-load photo (or bespoke placeholder artwork) ONLY when this clearing is near the viewer
  useEffect(() => {
    if (!isCurrentClearing) return;
    let cancelled = false;
    const fallbackUrl = resolvePhotoPlaceholder(entry);
    const srcUrl =
      entry.status === "ready" && entry.src ? entry.src : fallbackUrl;
    const img = new Image();
    img.decoding = "async";
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (cancelled) return;
      const canvas = texture.image as HTMLCanvasElement;
      paintPolaroidCanvas(canvas, entry, img, isDeveloperPreview());
      texture.needsUpdate = true;
    };
    img.onerror = () => {
      if (cancelled || srcUrl === fallbackUrl) return;
      // Gracefully fall back to designed placeholder if a user-configured photo path is missing
      const fb = new Image();
      fb.decoding = "async";
      fb.onload = () => {
        if (cancelled) return;
        const canvas = texture.image as HTMLCanvasElement;
        paintPolaroidCanvas(canvas, entry, fb, isDeveloperPreview());
        texture.needsUpdate = true;
      };
      fb.src = fallbackUrl;
    };
    img.src = srcUrl;

    return () => {
      cancelled = true;
    };
  }, [entry, texture, isCurrentClearing]);

  useEffect(() => {
    return () => {
      texture.dispose();
      frontMat.dispose();
    };
  }, [texture, frontMat]);

  useEffect(() => {
    frontMat.emissiveIntensity = hovered ? 0.22 : isVisited ? 0.13 : 0.1;
  }, [hovered, isVisited, frontMat]);

  // Subtle pendulum breeze sway around the top wooden clip (calm & organic, never spinning wildly)
  useFrame(({ clock }) => {
    const p = pivotRef.current;
    if (!p) return;
    const hoverLift = hovered ? 0.022 : 0;
    if (reducedMotion) {
      p.position.y = pivotY + hoverLift;
      p.rotation.set(entry.rotation[0], entry.rotation[1], entry.rotation[2]);
      return;
    }
    const t = clock.getElapsedTime();
    const seed = index * 2.13 + 0.7;
    p.position.y = pivotY + hoverLift + Math.sin(t * 0.62 + seed) * 0.012;
    p.rotation.x = entry.rotation[0] + Math.sin(t * 0.48 + seed * 1.2) * 0.018;
    p.rotation.y = entry.rotation[1] + Math.sin(t * 0.38 + seed) * 0.04;
    p.rotation.z = entry.rotation[2] + Math.sin(t * 0.68 + seed * 0.8) * 0.028;
  });

  // Progressive discovery: render Polaroids nestled in the current clearing (hidden when expanded)
  if (!isCurrentClearing || isOpen) return null;

  return (
    <group
      ref={pivotRef}
      name={`PhotoPolaroid_${String(entry.sortOrder).padStart(2, "0")}`}
      position={[entry.position[0], pivotY, entry.position[2]]}
      rotation={[entry.rotation[0], entry.rotation[1], entry.rotation[2]]}
      scale={[entry.scale, entry.scale, entry.scale]}
    >
      {/* Delicate botanical hemp twine loop resting atop the wooden clip */}
      <mesh
        geometry={resources.thread}
        material={resources.threadMat}
        position={[0, 0.056, 0.001]}
      />

      {/* Miniature tactile wooden clothespin clip pinching the top center of the card */}
      <mesh
        geometry={resources.clipBody}
        material={resources.woodMat}
        position={[0, 0.014, 0.002]}
        castShadow
      />
      <mesh
        geometry={resources.clipSpring}
        material={resources.brassMat}
        position={[0, 0.016, 0.012]}
      />

      {/* Cream Polaroid card body hanging cleanly below the top clip */}
      <group position={[0, -CARD_H * 0.5, 0]}>
        <mesh
          geometry={resources.cardBody}
          material={resources.paperBackMat}
          castShadow
          receiveShadow
        />
        <mesh
          geometry={resources.cardFront}
          material={frontMat}
          position={[0, 0, CARD_D * 0.5 + 0.0008]}
          receiveShadow
        />

        {/* Forgiving invisible tap target for effortless mobile selection */}
        <mesh
          geometry={resources.hitPlane}
          material={resources.hitMat}
          position={[0, 0, 0.02]}
          onClick={(e) => {
            if (anyOverlayOpen) return;
            e.stopPropagation();
            onSelect(entry.id);
          }}
          onPointerOver={(e) => {
            if (anyOverlayOpen) return;
            e.stopPropagation();
            setHovered(true);
            document.body.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            setHovered(false);
            document.body.style.cursor = "";
          }}
        />
      </group>
    </group>
  );
}

/**
 * Mounts tactile cream Polaroid keepsakes hanging naturally along the sunflower field route,
 * integrated with live environmental lighting, gentle breeze sway, and one-tap inspection.
 */
export function PhotoPolaroids3D({
  visible,
  currentStationIndex,
  activePhotoMemoryId,
  anyOverlayOpen,
  visitedMemoryIds,
  reducedMotion,
  onSelectPhoto,
}: PhotoPolaroids3DProps) {
  const resources = useMemo(() => createSharedPolaroidResources(), []);

  useEffect(() => {
    return () => {
      document.body.style.cursor = "";
      resources.dispose();
    };
  }, [resources]);

  if (!visible) return null;

  return (
    <group name="PhotoPolaroidsGroup">
      {PHOTO_MEMORIES.map((entry, idx) => (
        <SinglePolaroid
          key={entry.id}
          entry={entry}
          index={idx}
          resources={resources}
          isCurrentClearing={entry.clearingIndex === currentStationIndex}
          isOpen={activePhotoMemoryId === entry.id}
          anyOverlayOpen={anyOverlayOpen}
          isVisited={visitedMemoryIds.includes(entry.id)}
          reducedMotion={reducedMotion}
          onSelect={onSelectPhoto}
        />
      ))}
    </group>
  );
}
