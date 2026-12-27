"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import gsap from "gsap";
import {
  LETTER_CLEARING_CONFIG,
  getWalkTerrainHeight,
} from "@/scene01/fieldPathMath";

export type LetterStage = "sealed" | "opening" | "reading";

interface LetterStationery3DProps {
  visible: boolean;
  stage: LetterStage;
  reducedMotion: boolean;
  petalMaterial: THREE.Material;
  onTriggerOpen: () => void;
  onOpenAnimationComplete: () => void;
}

/** Deterministic PRNG for procedural wood grain, cotton paper fibres, and wax rim */
function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates high-craft procedural rustic warm walnut/cedar wood grain PBR textures
 * (albedo + bump + roughness) with plank seams and subtle natural grain variation.
 */
function createRusticWoodTextures() {
  const size = 512;
  const albedoCanvas = document.createElement("canvas");
  const bumpCanvas = document.createElement("canvas");
  albedoCanvas.width = bumpCanvas.width = size;
  albedoCanvas.height = bumpCanvas.height = size;
  const aCtx = albedoCanvas.getContext("2d")!;
  const bCtx = bumpCanvas.getContext("2d")!;
  const rng = createRng(4091);

  // Base warm aged walnut tone
  aCtx.fillStyle = "#5c3c26";
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  // 4 horizontal rustic tabletop planks with subtle per-plank tone variation
  const plankCount = 4;
  const plankH = size / plankCount;
  const plankTints = ["#62412a", "#563823", "#67462e", "#5a3b25"];
  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH;
    aCtx.fillStyle = plankTints[p % plankTints.length];
    aCtx.fillRect(0, y0, size, plankH);

    // Longitudinal organic wood grain fibers
    for (let i = 0; i < 165; i++) {
      const fy = y0 + rng() * plankH;
      const amp = 1.2 + rng() * 3.8;
      const freq = 0.008 + rng() * 0.014;
      const phase = rng() * Math.PI * 2;
      const dark = rng() > 0.42;
      aCtx.strokeStyle = dark
        ? `rgba(38, 22, 12, ${0.12 + rng() * 0.18})`
        : `rgba(138, 96, 62, ${0.09 + rng() * 0.14})`;
      aCtx.lineWidth = 0.7 + rng() * 1.9;
      aCtx.beginPath();
      for (let x = 0; x <= size; x += 16) {
        const yy = fy + Math.sin(x * freq + phase) * amp;
        if (x === 0) aCtx.moveTo(x, yy);
        else aCtx.lineTo(x, yy);
      }
      aCtx.stroke();

      bCtx.strokeStyle = dark
        ? `rgba(60, 60, 60, ${0.22 + rng() * 0.18})`
        : `rgba(185, 185, 185, ${0.15 + rng() * 0.15})`;
      bCtx.lineWidth = 1.0 + rng() * 1.4;
      bCtx.stroke();
    }

    // Subtle rustic plank seam groove
    if (p > 0) {
      aCtx.fillStyle = "rgba(24, 13, 7, 0.72)";
      aCtx.fillRect(0, y0 - 1.5, size, 3);
      bCtx.fillStyle = "#181818";
      bCtx.fillRect(0, y0 - 2, size, 4);
    }
  }

  // Subtle weathered surface sheen & warm edge patina
  const vignette = aCtx.createRadialGradient(
    size * 0.45,
    size * 0.45,
    size * 0.15,
    size * 0.5,
    size * 0.5,
    size * 0.72
  );
  vignette.addColorStop(0, "rgba(255, 222, 175, 0.07)");
  vignette.addColorStop(1, "rgba(22, 12, 6, 0.24)");
  aCtx.fillStyle = vignette;
  aCtx.fillRect(0, 0, size, size);

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = 4;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;

  return { albedo, bump };
}

/**
 * Generates warm cotton-fibre handmade ivory paper textures (albedo + micro-grain bump)
 * with subtle warm deckled edge tone and optional faint ink lines for the unfolding 3D sheet.
 */
function createCottonPaperTextures(withFaintInkHints: boolean) {
  const size = 512;
  const albedoCanvas = document.createElement("canvas");
  const bumpCanvas = document.createElement("canvas");
  albedoCanvas.width = bumpCanvas.width = size;
  albedoCanvas.height = bumpCanvas.height = size;
  const aCtx = albedoCanvas.getContext("2d")!;
  const bCtx = bumpCanvas.getContext("2d")!;
  const rng = createRng(withFaintInkHints ? 7717 : 5503);

  // Warm ivory / lightly aged cream paper (never stark white)
  const bg = aCtx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, "#f7efe0");
  bg.addColorStop(0.55, "#f2e6cf");
  bg.addColorStop(1, "#e8d9bd");
  aCtx.fillStyle = bg;
  aCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = "#828282";
  bCtx.fillRect(0, 0, size, size);

  // Fine organic cotton paper fibres and subtle mottling
  for (let i = 0; i < 1600; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 3 + rng() * 11;
    const ang = rng() * Math.PI * 2;
    const isLight = rng() > 0.55;
    aCtx.strokeStyle = isLight
      ? `rgba(255, 250, 238, ${0.14 + rng() * 0.16})`
      : `rgba(176, 152, 118, ${0.08 + rng() * 0.12})`;
    aCtx.lineWidth = 0.5 + rng() * 0.7;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    aCtx.stroke();

    bCtx.fillStyle = isLight
      ? "rgba(165, 165, 165, 0.25)"
      : "rgba(95, 95, 95, 0.25)";
    bCtx.fillRect(x, y, 2, 2);
  }

  // Subtle organic warm aged deckled perimeter shading
  const edgeGrad = aCtx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.36,
    size * 0.5,
    size * 0.5,
    size * 0.68
  );
  edgeGrad.addColorStop(0, "rgba(165, 134, 96, 0)");
  edgeGrad.addColorStop(1, "rgba(154, 122, 82, 0.18)");
  aCtx.fillStyle = edgeGrad;
  aCtx.fillRect(0, 0, size, size);

  if (withFaintInkHints) {
    // Subtle center fold crease line
    aCtx.strokeStyle = "rgba(156, 128, 94, 0.28)";
    aCtx.lineWidth = 1.6;
    aCtx.beginPath();
    aCtx.moveTo(18, size * 0.5);
    aCtx.lineTo(size - 18, size * 0.5);
    aCtx.stroke();

    // Very soft, organic handwritten ink strokes visible while the 3D sheet unfolds
    aCtx.strokeStyle = "rgba(74, 48, 30, 0.24)";
    aCtx.lineWidth = 2.1;
    aCtx.lineCap = "round";
    const lineYs = [96, 146, 174, 202, 242, 270, 298, 326, 366, 394, 434];
    for (let li = 0; li < lineYs.length; li++) {
      const y = lineYs[li];
      const maxX =
        li === 0 ? 175 : li === lineYs.length - 1 ? 230 : size - 68 - rng() * 58;
      aCtx.beginPath();
      for (let x = 66; x <= maxX; x += 12) {
        const yy = y + Math.sin(x * 0.08 + li * 1.7) * 2.1 + (rng() - 0.5) * 1.6;
        if (x === 66) aCtx.moveTo(x, yy);
        else aCtx.lineTo(x, yy);
      }
      aCtx.stroke();
    }
  }

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = 4;
  const bump = new THREE.CanvasTexture(bumpCanvas);
  return { albedo, bump };
}

/** Soft elliptical contact-shadow alpha texture for grounding stationery on the wooden table */
function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.14,
    size * 0.5,
    size * 0.5,
    size * 0.5
  );
  grad.addColorStop(0, "rgba(18, 9, 4, 0.56)");
  grad.addColorStop(0.62, "rgba(22, 11, 5, 0.26)");
  grad.addColorStop(1, "rgba(22, 11, 5, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds an organic irregular poured-wax seal geometry with slightly wavy rim
 * and a softly domed medallion top.
 */
function buildWaxSealGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.031, 0.034, 0.008, 36, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.002) {
      const ang = Math.atan2(z, x);
      // Organic hand-poured wax rim undulation
      const lobe =
        1.0 +
        0.065 * Math.sin(ang * 3.0 + 0.4) +
        0.045 * Math.cos(ang * 5.0 - 0.9) +
        0.025 * Math.sin(ang * 7.0 + 1.2);
      pos.setX(i, x * lobe);
      pos.setZ(i, z * lobe);
      // Gently raised outer wax lip & shallow recessed inner medallion
      if (y > 0) {
        const edgeLip = r > 0.022 ? 0.0022 : -0.0008;
        pos.setY(i, y + edgeLip);
      }
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/** Builds a delicate deckled-edge planar paper sheet lying flat on XZ (width x depth) */
function buildDeckledPaperGeometry(
  width: number,
  depth: number,
  seed: number
): THREE.BufferGeometry {
  const segX = 24;
  const segZ = 24;
  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const halfW = width * 0.5;
  const halfD = depth * 0.5;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const nx = x / halfW;
    const nz = z / halfD;
    // Delicate subtle deckled edge irregularity along outer perimeter (refined, never sawtooth)
    if (Math.abs(nx) > 0.96) {
      x += Math.sin(nz * 11.0 + seed) * 0.0009 + Math.cos(nz * 21.0 + seed * 2) * 0.00045;
    }
    if (Math.abs(nz) > 0.96) {
      z += Math.cos(nx * 13.0 + seed * 1.4) * 0.0009 + Math.sin(nx * 23.0 + seed) * 0.00045;
    }
    // Whisper-subtle natural paper curl & softness so it never looks like a rigid plastic board
    y += (nx * nx * 0.0018 + nz * nz * 0.0011) + Math.sin(nx * 3.0 + nz * 2.2) * 0.0005;

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Builds a single curved loose sunflower petal resting flat & gracefully on the wooden table */
function buildLoosePetalGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(0.034, 0.088, 6, 10);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const v = Math.max(0, Math.min(1, (z + 0.044) / 0.088)); // clamped 0..1 prevents NaN in Math.pow
    const widthScale = Math.sin(Math.pow(v, 0.78) * Math.PI);
    const scaledX = x * (0.24 + 0.86 * widthScale);
    const cupY = scaledX * scaledX * 4.2 + Math.sin(v * Math.PI) * 0.0032;
    pos.setXYZ(i, scaledX, cupY, z);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Creates a warm sunlit golden-yellow botanical petal CanvasTexture for resting tabletop petals */
function createLoosePetalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 128, 0, 0);
  grad.addColorStop(0, "#d87d14");
  grad.addColorStop(0.28, "#f0a71b");
  grad.addColorStop(0.76, "#f7c22c");
  grad.addColorStop(1, "#fae06b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);
  // Delicate longitudinal petal veins
  ctx.strokeStyle = "rgba(182, 98, 12, 0.22)";
  ctx.lineWidth = 1;
  for (let x = 8; x < 64; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 128);
    ctx.quadraticCurveTo(32 + (x - 32) * 0.75, 64, 32 + (x - 32) * 0.3, 4);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Physical 3D stationery table nestled in a quiet sunlit clearing of the EXISTING
 * Sunflower Universe:
 * - Rustic planked wooden table anchored on the meadow terrain
 * - Warm ivory deckled cotton envelope with hinged flap + interactive sunflower wax seal
 * - Folding ivory letter sheet sliding out and unfolding smoothly when opened
 * - Brass-and-espresso fountain pen + two loose golden sunflower petals
 */
export function LetterStationery3D({
  visible,
  stage,
  reducedMotion,
  petalMaterial,
  onTriggerOpen,
  onOpenAnimationComplete,
}: LetterStationery3DProps) {
  void petalMaterial;
  const [hovered, setHovered] = useState(false);

  const envelopeGroupRef = useRef<THREE.Group>(null);
  const flapPivotRef = useRef<THREE.Group>(null);
  const waxSealRef = useRef<THREE.Group>(null);
  const letterSlideRef = useRef<THREE.Group>(null);
  const letterTopFoldRef = useRef<THREE.Group>(null);
  const waxMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const openTlRef = useRef<gsap.core.Timeline | null>(null);

  const groundY = useMemo(
    () =>
      getWalkTerrainHeight(
        LETTER_CLEARING_CONFIG.tableX,
        LETTER_CLEARING_CONFIG.tableZ
      ),
    []
  );
  const tableTopY = LETTER_CLEARING_CONFIG.tableHeight;

  // Procedural PBR textures & sculpted stationery geometries (disposed cleanly on unmount)
  const resources = useMemo(() => {
    const wood = createRusticWoodTextures();
    const envPaper = createCottonPaperTextures(false);
    const letterPaper = createCottonPaperTextures(true);
    const shadowTex = createContactShadowTexture();

    const woodMat = new THREE.MeshStandardMaterial({
      map: wood.albedo,
      bumpMap: wood.bump,
      bumpScale: 0.008,
      roughness: 0.78,
      metalness: 0.03,
    });
    const legWoodMat = new THREE.MeshStandardMaterial({
      color: "#4a301e",
      roughness: 0.86,
      metalness: 0.02,
    });
    const envelopeMat = new THREE.MeshStandardMaterial({
      map: envPaper.albedo,
      bumpMap: envPaper.bump,
      bumpScale: 0.0025,
      roughness: 0.88,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const envelopeInsideMat = new THREE.MeshStandardMaterial({
      color: "#e6d6b8",
      bumpMap: envPaper.bump,
      bumpScale: 0.002,
      roughness: 0.92,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const letterSheetMat = new THREE.MeshStandardMaterial({
      map: letterPaper.albedo,
      bumpMap: letterPaper.bump,
      bumpScale: 0.0022,
      roughness: 0.87,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    });
    const penBarrelMat = new THREE.MeshStandardMaterial({
      color: "#2b1911",
      roughness: 0.24,
      metalness: 0.14,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: "#cca054",
      roughness: 0.28,
      metalness: 0.86,
    });
    const loosePetalTex = createLoosePetalTexture();
    const loosePetalMat = new THREE.MeshStandardMaterial({
      map: loosePetalTex,
      roughness: 0.62,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const waxSealGeom = buildWaxSealGeometry();

    // Triangular top envelope flap geometry hinged at z = 0 extending forward to z = +0.132
    const flapShape = new THREE.Shape();
    flapShape.moveTo(-0.172, 0);
    flapShape.lineTo(0.172, 0);
    flapShape.lineTo(0.012, -0.126);
    flapShape.quadraticCurveTo(0, -0.136, -0.012, -0.126);
    flapShape.closePath();
    const flapGeom = new THREE.ShapeGeometry(flapShape, 12);
    flapGeom.rotateX(-Math.PI / 2);

    // Subtle deckled envelope pocket & unfolding letter halves
    const envelopeBodyGeom = buildDeckledPaperGeometry(0.346, 0.232, 11);
    const letterHalfGeom = buildDeckledPaperGeometry(0.305, 0.195, 29);
    const loosePetalGeom = buildLoosePetalGeometry();

    return {
      wood,
      envPaper,
      letterPaper,
      shadowTex,
      woodMat,
      legWoodMat,
      envelopeMat,
      envelopeInsideMat,
      letterSheetMat,
      contactShadowMat,
      penBarrelMat,
      brassMat,
      loosePetalTex,
      loosePetalMat,
      waxSealGeom,
      flapGeom,
      envelopeBodyGeom,
      letterHalfGeom,
      loosePetalGeom,
    };
  }, []);

  useEffect(() => {
    return () => {
      document.body.style.cursor = "";
      resources.wood.albedo.dispose();
      resources.wood.bump.dispose();
      resources.envPaper.albedo.dispose();
      resources.envPaper.bump.dispose();
      resources.letterPaper.albedo.dispose();
      resources.letterPaper.bump.dispose();
      resources.shadowTex.dispose();
      resources.woodMat.dispose();
      resources.legWoodMat.dispose();
      resources.envelopeMat.dispose();
      resources.envelopeInsideMat.dispose();
      resources.letterSheetMat.dispose();
      resources.contactShadowMat.dispose();
      resources.penBarrelMat.dispose();
      resources.brassMat.dispose();
      resources.loosePetalTex.dispose();
      resources.loosePetalMat.dispose();
      resources.waxSealGeom.dispose();
      resources.flapGeom.dispose();
      resources.envelopeBodyGeom.dispose();
      resources.letterHalfGeom.dispose();
      resources.loosePetalGeom.dispose();
    };
  }, [resources]);

  // Synchronize 3D envelope / wax-seal / unfolding-letter mechanics with `stage`
  useEffect(() => {
    openTlRef.current?.kill();

    const envGrp = envelopeGroupRef.current;
    const flap = flapPivotRef.current;
    const seal = waxSealRef.current;
    const letter = letterSlideRef.current;
    const topFold = letterTopFoldRef.current;
    if (!envGrp || !flap || !seal || !letter || !topFold) return;

    if (stage === "sealed") {
      envGrp.position.set(-0.02, 0.005, 0.01);
      envGrp.rotation.set(0, -0.055, 0);
      flap.rotation.set(0, 0, 0);
      seal.position.set(0, 0.0075, 0.018);
      seal.rotation.set(0, 0.22, 0);
      seal.scale.set(1, 1, 1);
      letter.visible = false;
      letter.position.set(0, 0.0025, 0);
      topFold.rotation.set(Math.PI * 0.96, 0, 0);
      return;
    }

    if (stage === "reading") {
      envGrp.position.set(-0.04, 0.005, -0.17);
      envGrp.rotation.set(0, -0.09, 0);
      flap.rotation.set(-2.92, 0, 0);
      seal.position.set(0.24, 0.004, -0.05);
      seal.rotation.set(0.04, 0.62, -0.04);
      seal.scale.set(1, 1, 1);
      // Hide 3D unfolding sheet once crisp deckled HTML reading sheet takes over so no double-paper edge shows
      letter.visible = false;
      letter.position.set(0.02, 0.011, 0.19);
      topFold.rotation.set(0, 0, 0);
      return;
    }

    // stage === "opening": natural 3D wax-seal lift -> flap open -> letter slides & unfolds
    if (reducedMotion) {
      envGrp.position.set(-0.04, 0.005, -0.17);
      flap.rotation.set(-2.92, 0, 0);
      seal.position.set(0.24, 0.004, -0.05);
      letter.visible = true;
      letter.position.set(0.02, 0.011, 0.19);
      topFold.rotation.set(0, 0, 0);
      const timer = window.setTimeout(onOpenAnimationComplete, 220);
      return () => window.clearTimeout(timer);
    }

    letter.visible = true;
    letter.position.set(0, 0.0025, -0.01);
    topFold.rotation.set(Math.PI * 0.96, 0, 0);

    const tl = gsap.timeline({
      onComplete: onOpenAnimationComplete,
    });
    openTlRef.current = tl;

    // 1. Crack & gently lift sunflower wax seal, setting it delicately aside on the table
    tl.to(
      seal.position,
      { y: 0.036, duration: 0.24, ease: "power2.out" },
      0.0
    )
      .to(
        seal.rotation,
        { x: -0.18, y: 0.55, z: 0.12, duration: 0.34, ease: "power2.out" },
        0.0
      )
      .to(
        seal.position,
        { x: 0.24, y: 0.004, z: -0.05, duration: 0.56, ease: "power2.inOut" },
        0.24
      )
      .to(
        seal.rotation,
        { x: 0.04, y: 0.62, z: -0.04, duration: 0.45, ease: "power2.out" },
        0.35
      );

    // 2. Hinged envelope flap rotates smoothly open
    tl.to(
      flap.rotation,
      { x: -2.92, duration: 0.68, ease: "power2.inOut" },
      0.26
    );

    // 3. Envelope shifts gently back while folded ivory letter slides out smoothly
    tl.to(
      envGrp.position,
      { x: -0.04, z: -0.17, duration: 0.78, ease: "power2.inOut" },
      0.66
    )
      .to(
        envGrp.rotation,
        { y: -0.09, duration: 0.78, ease: "power2.inOut" },
        0.66
      )
      .to(
        letter.position,
        { x: 0.02, y: 0.011, z: 0.19, duration: 0.78, ease: "power2.out" },
        0.68
      );

    // 4. Letter unfolds along its center crease into a flat, warm cotton-paper sheet
    tl.to(
      topFold.rotation,
      { x: 0, duration: 0.66, ease: "power2.out" },
      1.04
    );

    return () => {
      tl.kill();
    };
  }, [stage, reducedMotion, onOpenAnimationComplete]);

  // Subtle warm breathing sheen on the sunflower wax seal while sealed & awaiting tap
  useFrame(({ clock }) => {
    if (!visible || !waxMatRef.current) return;
    if (stage === "sealed") {
      const pulse = reducedMotion ? 0 : Math.sin(clock.getElapsedTime() * 2.1) * 0.5 + 0.5;
      waxMatRef.current.emissiveIntensity = (hovered ? 0.24 : 0.06) + pulse * 0.06;
    } else {
      waxMatRef.current.emissiveIntensity = 0;
    }
  });

  // 12 embossed radial sunflower petals on top of the wax seal
  const sealPetals = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);
  }, []);

  return (
    <group
      name="LetterStationeryClearing"
      visible={visible}
      position={[
        LETTER_CLEARING_CONFIG.tableX,
        groundY,
        LETTER_CLEARING_CONFIG.tableZ,
      ]}
    >
      {/* Warm golden-hour side key accent grazing across paper fibres, wood grain & wax seal */}
      {visible && (
        <pointLight
          position={[-0.95, tableTopY + 0.65, 0.38]}
          intensity={1.45}
          distance={3.6}
          decay={2}
          color="#ffd89c"
        />
      )}

      {/* ===================================================================== */}
      {/* RUSTIC WOODEN WRITING TABLE                                           */}
      {/* ===================================================================== */}
      <group name="RusticWoodenTable">
        {/* Planked solid tabletop */}
        <mesh
          position={[0, tableTopY - 0.024, 0]}
          material={resources.woodMat}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[1.36, 0.048, 0.84]} />
        </mesh>

        {/* Subtle recessed table apron frame */}
        <mesh
          position={[0, tableTopY - 0.075, 0]}
          material={resources.legWoodMat}
          castShadow
        >
          <boxGeometry args={[1.2, 0.06, 0.7]} />
        </mesh>

        {/* Four tapered wooden legs anchored gently into the meadow terrain */}
        {[
          [-0.56, -0.32],
          [0.56, -0.32],
          [-0.56, 0.32],
          [0.56, 0.32],
        ].map(([lx, lz], i) => (
          <mesh
            key={i}
            position={[lx, (tableTopY - 0.05) * 0.5 - 0.06, lz]}
            material={resources.legWoodMat}
            castShadow
          >
            <cylinderGeometry args={[0.028, 0.02, tableTopY + 0.08, 10]} />
          </mesh>
        ))}
      </group>

      {/* ===================================================================== */}
      {/* TABLETOP STATIONERY ARRANGEMENT (at y = tableTopY)                    */}
      {/* ===================================================================== */}
      <group position={[0, tableTopY, 0]}>
        {/* Soft grounded contact shadows beneath envelope & pen */}
        <mesh
          position={[-0.02, 0.0012, 0.015]}
          rotation={[-Math.PI / 2, 0, -0.055]}
          material={resources.contactShadowMat}
        >
          <planeGeometry args={[0.42, 0.3]} />
        </mesh>
        <mesh
          position={[0.145, 0.0011, -0.155]}
          rotation={[-Math.PI / 2, 0, -1.22]}
          material={resources.contactShadowMat}
        >
          <planeGeometry args={[0.045, 0.23]} />
        </mesh>

        {/* ================================================================= */}
        {/* MATCHING CREAM ENVELOPE + HINGED FLAP + SUNFLOWER WAX SEAL        */}
        {/* ================================================================= */}
        <group
          ref={envelopeGroupRef}
          name="SealedEnvelopeGroup"
          position={[-0.02, 0.005, 0.01]}
          rotation={[0, -0.055, 0]}
        >
          {/* Envelope back & paper body thickness */}
          <mesh
            geometry={resources.envelopeBodyGeom}
            material={resources.envelopeMat}
            receiveShadow
            castShadow
          />
          <mesh position={[0, -0.0022, 0]} material={resources.envelopeMat} castShadow>
            <boxGeometry args={[0.342, 0.0044, 0.228]} />
          </mesh>

          {/* Subtle cream interior lining visible when flap opens */}
          <mesh
            position={[0, 0.0012, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            material={resources.envelopeInsideMat}
          >
            <planeGeometry args={[0.326, 0.214]} />
          </mesh>

          {/* Lower front pocket panel (creates real envelope V-seam lines) */}
          <mesh
            position={[0, 0.0022, 0.024]}
            rotation={[-Math.PI / 2, 0, 0]}
            material={resources.envelopeMat}
            receiveShadow
          >
            <planeGeometry args={[0.344, 0.18]} />
          </mesh>

          {/* Hinged triangular top flap pivoting at back edge z = -0.114 */}
          <group ref={flapPivotRef} position={[0, 0.0042, -0.114]}>
            <mesh
              geometry={resources.flapGeom}
              material={resources.envelopeMat}
              castShadow
              receiveShadow
            />
          </group>

          {/* Interactive Embossed Terracotta-Amber Sunflower Wax Seal */}
          <group
            ref={waxSealRef}
            name="SunflowerWaxSeal"
            position={[0, 0.0075, 0.018]}
            rotation={[0, 0.22, 0]}
          >
            <mesh geometry={resources.waxSealGeom} castShadow receiveShadow>
              <meshStandardMaterial
                ref={waxMatRef}
                color="#9c4b30"
                emissive="#c46a34"
                emissiveIntensity={0.08}
                roughness={0.42}
                metalness={0.04}
              />
            </mesh>
            {/* Raised embossed sunflower rosette center + 12 delicate petals */}
            <mesh position={[0, 0.0048, 0]}>
              <cylinderGeometry args={[0.0072, 0.008, 0.0024, 16]} />
              <meshStandardMaterial
                color="#843c24"
                roughness={0.48}
                metalness={0.04}
              />
            </mesh>
            {sealPetals.map((ang, idx) => (
              <mesh
                key={idx}
                position={[
                  Math.cos(ang) * 0.0145,
                  0.0046,
                  Math.sin(ang) * 0.0145,
                ]}
                rotation={[0, -ang, 0]}
              >
                <boxGeometry args={[0.011, 0.002, 0.0036]} />
                <meshStandardMaterial
                  color="#ae5839"
                  roughness={0.42}
                  metalness={0.04}
                />
              </mesh>
            ))}
          </group>

          {/* Unfolding 3D Ivory Cotton-Paper Letter Sheet emerging from the envelope */}
          <group ref={letterSlideRef} visible={false}>
            {/* Lower half of letter */}
            <mesh
              position={[0, 0, 0.097]}
              geometry={resources.letterHalfGeom}
              material={resources.letterSheetMat}
              castShadow
              receiveShadow
            />
            {/* Upper half hinged along center crease z = 0 */}
            <group ref={letterTopFoldRef} position={[0, 0.001, 0]}>
              <mesh
                position={[0, 0, -0.097]}
                geometry={resources.letterHalfGeom}
                material={resources.letterSheetMat}
                castShadow
                receiveShadow
              />
            </group>
          </group>

          {/* Forgiving invisible tap area over the sealed envelope & wax seal */}
          {stage === "sealed" && (
            <mesh
              position={[0, 0.025, 0]}
              onClick={(e) => {
                e.stopPropagation();
                setHovered(false);
                document.body.style.cursor = "";
                onTriggerOpen();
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
            >
              <boxGeometry args={[0.42, 0.09, 0.32]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          )}
        </group>

        {/* ================================================================= */}
        {/* FOUNTAIN PEN RESTING NATURALLY BESIDE THE STATIONERY              */}
        {/* ================================================================= */}
        <group
          name="FountainPen"
          position={[0.14, 0.0085, -0.158]}
          rotation={[0, -1.22, 0]}
        >
          {/* Deep espresso lacquer barrel */}
          <mesh
            rotation={[Math.PI / 2, 0, 0]}
            material={resources.penBarrelMat}
            castShadow
          >
            <cylinderGeometry args={[0.0068, 0.0056, 0.145, 14]} />
          </mesh>
          {/* Rounded barrel finial */}
          <mesh position={[0, 0, -0.074]} material={resources.brassMat}>
            <sphereGeometry args={[0.0056, 10, 8]} />
          </mesh>
          {/* Antique brass center band */}
          <mesh
            position={[0, 0, 0.026]}
            rotation={[Math.PI / 2, 0, 0]}
            material={resources.brassMat}
          >
            <cylinderGeometry args={[0.0073, 0.0073, 0.009, 14]} />
          </mesh>
          {/* Slender brass pocket clip */}
          <mesh position={[0, 0.0075, -0.026]} material={resources.brassMat}>
            <boxGeometry args={[0.0026, 0.0024, 0.068]} />
          </mesh>
          {/* Tapered grip section */}
          <mesh
            position={[0, 0, 0.084]}
            rotation={[Math.PI / 2, 0, 0]}
            material={resources.penBarrelMat}
            castShadow
          >
            <cylinderGeometry args={[0.0044, 0.0064, 0.026, 12]} />
          </mesh>
          {/* Gleaming sculpted brass fountain nib */}
          <mesh
            position={[0, -0.0005, 0.108]}
            rotation={[Math.PI / 2, 0, 0]}
            material={resources.brassMat}
            castShadow
          >
            <coneGeometry args={[0.0044, 0.026, 6]} />
          </mesh>
        </group>

        {/* ================================================================= */}
        {/* TWO LOOSE SUNFLOWER PETALS RESTING NATURALLY ON THE WOODEN TABLE  */}
        {/* ================================================================= */}
        <mesh
          position={[-0.145, 0.003, -0.145]}
          rotation={[0.02, 0.92, 0.01]}
          geometry={resources.loosePetalGeom}
          material={resources.loosePetalMat}
          castShadow
          receiveShadow
        />
        <mesh
          position={[0.155, 0.003, 0.132]}
          rotation={[-0.01, -0.68, -0.02]}
          geometry={resources.loosePetalGeom}
          material={resources.loosePetalMat}
          castShadow
          receiveShadow
        />
      </group>
    </group>
  );
}
