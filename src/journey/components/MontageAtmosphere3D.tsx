"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import type { QualityTier } from "@/config/scene01Config";

interface MontageAtmosphere3DProps {
  visible: boolean;
  montageProgressRef: React.MutableRefObject<number>;
  tier: QualityTier;
  reducedMotion: boolean;
}

interface FloatingPetalSpec {
  seed: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  speedX: number;
  speedY: number;
  rotSpeedX: number;
  rotSpeedY: number;
  scale: number;
}

/**
 * Lightweight 3D golden light motes and delicate finale sunflower petals drifting gently
 * across the sunlit meadow during the Memory Montage and its calm settle into the letter.
 * Reuses the existing botanical petal PBR textures with minimal draw calls.
 */
export function MontageAtmosphere3D({
  visible,
  montageProgressRef,
  tier,
  reducedMotion,
}: MontageAtmosphere3DProps) {
  const motesRef = useRef<THREE.Points>(null);
  const petalsGroupRef = useRef<THREE.Group>(null);
  const moteCount = tier === "high" ? 150 : 75;
  const petalCount = tier === "high" ? 12 : 7;

  const [petalAlbedo, petalNormal] = useTexture([
    "/assets/textures/sunflower/petal_albedo.png",
    "/assets/textures/sunflower/petal_normal.png",
  ]);

  useEffect(() => {
    petalAlbedo.colorSpace = THREE.SRGBColorSpace;
    petalAlbedo.needsUpdate = true;
  }, [petalAlbedo]);

  const { moteGeom, moteMat } = useMemo(() => {
    let s = 4817;
    const rng = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const pos = new Float32Array(moteCount * 3);
    const phase = new Float32Array(moteCount);
    const scale = new Float32Array(moteCount);

    for (let i = 0; i < moteCount; i++) {
      pos[i * 3] = (rng() - 0.5) * 20;
      pos[i * 3 + 1] = 0.8 + rng() * 5.2;
      pos[i * 3 + 2] = -4 - rng() * 26;
      phase[i] = rng() * Math.PI * 2;
      scale[i] = 0.7 + rng() * 1.1;
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    g.setAttribute("aScale", new THREE.BufferAttribute(scale, 1));

    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: 1.5 },
        uOpacity: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute float aPhase;
        attribute float aScale;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vTwinkle;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.28 + aPhase) * 0.45;
          p.y += sin(uTime * 0.36 + aPhase * 1.3) * 0.28 + mod(uTime * 0.08 + aPhase, 1.4) * 0.35;
          p.z += cos(uTime * 0.22 + aPhase * 0.8) * 0.35;
          vTwinkle = 0.45 + 0.55 * sin(uTime * 1.1 + aPhase * 2.3);
          vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPos;
          gl_PointSize = clamp((24.0 * aScale * uPixelRatio) / max(1.4, -mvPos.z), 2.0, 12.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision mediump float;
        uniform float uOpacity;
        varying float vTwinkle;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float glow = pow(1.0 - d * 2.0, 2.2);
          float alpha = glow * vTwinkle * uOpacity;
          if (alpha < 0.004) discard;
          vec3 col = mix(vec3(1.0, 0.84, 0.46), vec3(1.0, 0.96, 0.82), glow);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    return { moteGeom: g, moteMat: m };
  }, [moteCount]);

  // Curved single botanical petal geometry for the calm finale drift
  const { petalGeom, petalMat, petalSpecs } = useMemo(() => {
    const geom = new THREE.PlaneGeometry(0.095, 0.24, 3, 6);
    const pos = geom.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const v = (y + 0.12) / 0.24; // 0..1 base to tip
      const taper = Math.sin(Math.pow(v, 0.75) * Math.PI);
      const archZ = Math.sin(v * Math.PI) * 0.024 + (x * x) * 1.6;
      pos.setXYZ(i, x * Math.max(0.14, taper), y, archZ);
    }
    geom.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      map: petalAlbedo,
      normalMap: petalNormal,
      color: "#ffd066",
      emissive: "#a86b14",
      emissiveIntensity: 0.22,
      roughness: 0.65,
      metalness: 0.0,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    });

    let s = 9137;
    const rng = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const specs: FloatingPetalSpec[] = [];
    for (let i = 0; i < petalCount; i++) {
      specs.push({
        seed: rng() * Math.PI * 2,
        offsetX: (rng() - 0.5) * 4.4,
        offsetY: (rng() - 0.35) * 2.2,
        offsetZ: -2.2 - rng() * 3.8,
        speedX: 0.38 + rng() * 0.32,
        speedY: -0.14 - rng() * 0.12,
        rotSpeedX: (rng() - 0.5) * 1.1,
        rotSpeedY: (rng() - 0.5) * 1.3,
        scale: 0.72 + rng() * 0.48,
      });
    }

    return { petalGeom: geom, petalMat: mat, petalSpecs: specs };
  }, [petalAlbedo, petalNormal, petalCount]);

  useEffect(() => {
    return () => {
      moteGeom.dispose();
      moteMat.dispose();
      petalGeom.dispose();
      petalMat.dispose();
    };
  }, [moteGeom, moteMat, petalGeom, petalMat]);

  useFrame(({ clock, camera, gl }) => {
    if (!visible) return;
    const t = clock.getElapsedTime();
    const prog = montageProgressRef.current;

    // 1. Golden particles swell gently through montage and linger calmly at finale
    moteMat.uniforms.uTime.value = reducedMotion ? t * 0.15 : t;
    moteMat.uniforms.uPixelRatio.value = gl.getPixelRatio();
    const moteBoost = 0.42 + Math.min(1, prog * 1.2) * 0.36;
    moteMat.uniforms.uOpacity.value = moteBoost;

    // 2. Delicate finale sunflower petals drift gracefully across camera in the closing stretch
    const petalGroup = petalsGroupRef.current;
    if (!petalGroup) return;
    const finaleMask = Math.max(0, Math.min(1, (prog - 0.74) / 0.18));
    petalGroup.visible = finaleMask > 0.01 && !reducedMotion;
    petalMat.opacity = finaleMask * 0.88;

    if (petalGroup.visible) {
      petalGroup.position.copy(camera.position);
      petalGroup.quaternion.copy(camera.quaternion);

      const children = petalGroup.children;
      for (let i = 0; i < children.length && i < petalSpecs.length; i++) {
        const sp = petalSpecs[i];
        const mesh = children[i];
        const cycleX = ((t * sp.speedX + sp.seed) % 5.4) - 2.7;
        const cycleY = ((t * sp.speedY + sp.seed * 0.7) % 2.8 + 2.8) % 2.8 - 1.25;
        mesh.position.set(
          cycleX + Math.sin(t * 0.9 + sp.seed) * 0.25,
          cycleY + Math.cos(t * 0.8 + sp.seed) * 0.18,
          sp.offsetZ
        );
        mesh.rotation.set(
          t * sp.rotSpeedX + sp.seed,
          t * sp.rotSpeedY + sp.seed * 1.3,
          Math.sin(t * 0.7 + sp.seed) * 0.8
        );
      }
    }
  });

  if (!visible) return null;

  return (
    <group name="MontageAtmosphereGroup">
      <points
        ref={motesRef}
        geometry={moteGeom}
        material={moteMat}
        frustumCulled={false}
      />
      <group ref={petalsGroupRef} visible={false}>
        {petalSpecs.map((sp, idx) => (
          <mesh
            key={idx}
            geometry={petalGeom}
            material={petalMat}
            scale={[sp.scale, sp.scale, sp.scale]}
          />
        ))}
      </group>
    </group>
  );
}
