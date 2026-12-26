"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useTexture } from "@react-three/drei";
import {
  buildRedBullCanGeometries,
  generateCondensationDroplets,
} from "@/canExperience/canGeometry";
import { CAN_SCENE_CONFIG } from "@/config/canSceneConfig";
import { FizzEffects } from "@/canExperience/components/FizzEffects";

export interface RedBullCanRefs {
  rootGroup: React.RefObject<THREE.Group | null>;
  pullTabPivot: React.RefObject<THREE.Group | null>;
  scoredPanelPivot: React.RefObject<THREE.Group | null>;
}

interface RedBullCanProps {
  refs: RedBullCanRefs;
  burstAgeRef: React.MutableRefObject<number>;
  condensationCount: number;
  interactive: boolean;
  reducedMotion: boolean;
  onPullTabInteract: () => void;
  onTabHoverChange?: (hovered: boolean) => void;
  onTexturesReady: () => void;
}

/**
 * Multi-part physically based 250ml Red Bull slim aluminium can:
 * - Authentic proportions, printed metallic blue/silver label with silkscreen PBR maps
 * - Separately modelled brushed aluminium lid deck with true teardrop aperture cutout
 * - Separately modelled hinged scored opening panel seated flush inside the aperture
 * - Separately modelled stay-on pull-tab with interactive touch/click collider
 * - GPU-instanced chilled condensation droplets hugging the curved aluminium exterior
 */
export function RedBullCan({
  refs,
  burstAgeRef,
  condensationCount,
  interactive,
  reducedMotion,
  onPullTabInteract,
  onTabHoverChange,
  onTexturesReady,
}: RedBullCanProps) {
  const [hoveredTab, setHoveredTab] = useState(false);
  const dropletsMeshRef = useRef<THREE.InstancedMesh>(null);

  const [
    labelAlbedo,
    labelMetalness,
    labelRoughness,
    labelNormal,
    aluRoughness,
    aluNormal,
  ] = useTexture([...CAN_SCENE_CONFIG.preloadTextures]);

  useEffect(() => {
    labelAlbedo.colorSpace = THREE.SRGBColorSpace;
    labelAlbedo.anisotropy = 8;
    for (const tex of [
      labelAlbedo,
      labelMetalness,
      labelRoughness,
      labelNormal,
      aluRoughness,
      aluNormal,
    ]) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.needsUpdate = true;
    }
    aluRoughness.wrapT = THREE.RepeatWrapping;
    aluNormal.wrapT = THREE.RepeatWrapping;
    onTexturesReady();
  }, [
    labelAlbedo,
    labelMetalness,
    labelRoughness,
    labelNormal,
    aluRoughness,
    aluNormal,
    onTexturesReady,
  ]);

  // Update pointer cursor and subtle champagne-silver tactile highlight on desktop pull-tab hover
  useEffect(() => {
    const activeHover = interactive && hoveredTab;
    onTabHoverChange?.(activeHover);
    if (typeof document !== "undefined") {
      document.body.style.cursor = activeHover ? "pointer" : "auto";
    }
    return () => {
      if (typeof document !== "undefined") {
        document.body.style.cursor = "auto";
      }
    };
  }, [hoveredTab, interactive, onTabHoverChange]);

  const geometries = useMemo(() => buildRedBullCanGeometries(), []);

  useEffect(() => {
    return () => geometries.dispose();
  }, [geometries]);

  const materials = useMemo(() => {
    const label = new THREE.MeshPhysicalMaterial({
      map: labelAlbedo,
      metalnessMap: labelMetalness,
      metalness: 0.94,
      roughnessMap: labelRoughness,
      roughness: 0.95,
      normalMap: labelNormal,
      normalScale: new THREE.Vector2(0.42, 0.42),
      clearcoat: 0.35,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.45,
    });

    const bareAluminium = new THREE.MeshStandardMaterial({
      color: "#dde4ef",
      metalness: 0.96,
      roughnessMap: aluRoughness,
      roughness: 0.84,
      normalMap: aluNormal,
      normalScale: new THREE.Vector2(0.16, 0.16),
      envMapIntensity: 1.6,
    });

    // Precision satin-machined brushed aluminium pull-tab (highlights subtly on hover)
    const pullTabMat = new THREE.MeshPhysicalMaterial({
      color: "#d8e2f2",
      emissive: new THREE.Color("#f0d7b4"),
      emissiveIntensity: 0,
      metalness: 0.97,
      roughness: 0.19,
      clearcoat: 0.55,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.85,
    });

    const interiorDark = new THREE.MeshStandardMaterial({
      color: "#03060f",
      metalness: 0.35,
      roughness: 0.78,
      envMapIntensity: 0.12,
    });

    // Crystal-clear glistening chilled water beads (high specular studio highlights, zero milky opacity)
    const condensation = new THREE.MeshPhysicalMaterial({
      color: "#ffffff",
      metalness: 0.22,
      roughness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      reflectivity: 1.0,
      transparent: true,
      opacity: 0.24,
      envMapIntensity: 3.4,
      depthWrite: false,
    });

    return { label, bareAluminium, pullTabMat, interiorDark, condensation };
  }, [
    labelAlbedo,
    labelMetalness,
    labelRoughness,
    labelNormal,
    aluRoughness,
    aluNormal,
  ]);

  useEffect(() => {
    const activeHover = interactive && hoveredTab;
    materials.pullTabMat.emissiveIntensity = activeHover ? 0.34 : 0;
    materials.pullTabMat.envMapIntensity = activeHover ? 2.45 : 1.85;
    materials.pullTabMat.needsUpdate = true;

    // Gentle tactile micro-lift preview when hovering the pull-tab in ready state
    if (interactive && refs.pullTabPivot.current) {
      refs.pullTabPivot.current.rotation.x = activeHover ? 0.14 : 0;
    }
  }, [hoveredTab, interactive, materials.pullTabMat, refs.pullTabPivot]);

  useEffect(() => {
    return () => {
      materials.label.dispose();
      materials.bareAluminium.dispose();
      materials.pullTabMat.dispose();
      materials.interiorDark.dispose();
      materials.condensation.dispose();
    };
  }, [materials]);

  // Populate GPU-instanced chilled condensation droplets hugging the can exterior
  const droplets = useMemo(
    () => generateCondensationDroplets(condensationCount),
    [condensationCount]
  );

  useEffect(() => {
    const inst = dropletsMeshRef.current;
    if (!inst) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < droplets.length; i++) {
      const d = droplets[i];
      dummy.position.copy(d.position);
      dummy.rotation.set(0, d.rotationY, 0);
      dummy.scale.copy(d.scale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  }, [droplets]);

  return (
    <group ref={refs.rootGroup} name="RedBullCanRoot">
      {/* Printed metallic cylinder body */}
      <mesh
        name="CanLabelBody"
        geometry={geometries.labelBody}
        material={materials.label}
        castShadow
        receiveShadow
      />

      {/* Bare brushed aluminium bottom chime, tapered shoulder neck & rolled top double-seam */}
      <mesh
        name="CanAluminiumShell"
        geometry={geometries.aluShell}
        material={materials.bareAluminium}
        castShadow
        receiveShadow
      />

      {/* Separately modelled recessed aluminium lid deck with true teardrop aperture hole */}
      <mesh
        name="CanLidDeck"
        geometry={geometries.lidDeck}
        material={materials.bareAluminium}
        receiveShadow
      />
      <mesh
        name="CanLidRimBead"
        geometry={geometries.lidRimBead}
        material={materials.bareAluminium}
      />
      <mesh
        name="CanLidRivet"
        geometry={geometries.rivet}
        material={materials.bareAluminium}
      />

      {/* Shadowed dark interior cavity behind the aperture */}
      <mesh
        name="CanInteriorCavity"
        geometry={geometries.canInterior}
        material={materials.interiorDark}
      />

      {/* Separately modelled scored aluminium opening panel (hinged downward into the can on open) */}
      <group
        ref={refs.scoredPanelPivot}
        name="ScoredOpeningPanelPivot"
        position={geometries.panelHingePos}
      >
        <mesh
          name="ScoredOpeningPanel"
          geometry={geometries.scoredPanel}
          material={materials.bareAluminium}
        />
      </group>

      {/* Separately modelled stay-on pull-tab (rotates around mechanical rivet fulcrum) */}
      <group
        ref={refs.pullTabPivot}
        name="PullTabPivot"
        position={geometries.tabHingePos}
      >
        <mesh
          name="PullTabMesh"
          geometry={geometries.pullTab}
          material={materials.pullTabMat}
          castShadow
          onClick={(e) => {
            if (!interactive) return;
            e.stopPropagation();
            onPullTabInteract();
          }}
          onPointerOver={(e) => {
            if (!interactive) return;
            e.stopPropagation();
            setHoveredTab(true);
          }}
          onPointerOut={() => setHoveredTab(false)}
        />
      </group>

      {/* Invisible slightly enlarged mobile/desktop hit target centered around the physical pull-tab */}
      {interactive && (
        <mesh
          name="PullTabTouchTarget"
          position={[0, CAN_SCENE_CONFIG.can.lidY + 0.12, 0]}
          onClick={(e) => {
            e.stopPropagation();
            onPullTabInteract();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHoveredTab(true);
          }}
          onPointerOut={() => setHoveredTab(false)}
        >
          <cylinderGeometry args={[0.64, 0.64, 0.56, 24]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      {/* GPU-instanced chilled condensation droplets */}
      <instancedMesh
        ref={dropletsMeshRef}
        name="CanCondensationDroplets"
        args={[geometries.dropletUnit, materials.condensation, droplets.length]}
      />

      {/* Controlled carbonation micro-droplets & subtle cool CO2 mist */}
      <FizzEffects burstAgeRef={burstAgeRef} reducedMotion={reducedMotion} />
    </group>
  );
}
