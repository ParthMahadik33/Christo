"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import {
  MEMORY_WALK_PATH,
  getEnabledMemoryFlowers,
  type MemoryItem,
} from "@/data/memoryFlowers";
import { buildSunflowerGeometry } from "@/scene01/sunflowerGeometry";
import { getWalkTerrainHeight } from "@/scene01/fieldPathMath";
import type { SharedWindAndLightUniforms } from "@/scene01/sunflowerMaterials";
import type { SharedSunflowerMaterials } from "@/scene01/components/SunflowerHero";
import type { QualityTier } from "@/config/scene01Config";
import { canAudio } from "@/canExperience/canAudio";

export interface FocusedFlowerPlaybackControl {
  id: string;
  type: "video" | "photo";
  isPlaying: boolean;
  isMuted: boolean;
  videoReady: boolean;
  autoplayBlocked: boolean;
  togglePlay: () => void;
  toggleMute: () => void;
}

interface MemorySunflowers3DProps {
  visible: boolean;
  interactive: boolean;
  focusedMemoryId: string | null;
  materials: SharedSunflowerMaterials;
  sharedUniforms: SharedWindAndLightUniforms;
  castShadow: boolean;
  tier: QualityTier;
  onSelectFlower: (id: string) => void;
  onFocusedControlChange?: (ctrl: FocusedFlowerPlaybackControl | null) => void;
}

/**
 * Creates a soft warm fallback texture so a circular flower disk never renders blank
 * even before its poster finishes downloading or if a file path is missing.
 */
function createWarmFallbackTexture(seed: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(104, 96, 12, 128, 128, 138);
    g.addColorStop(0, seed % 2 === 0 ? "#fce3b4" : "#f7d5a2");
    g.addColorStop(0.55, "#c98b55");
    g.addColorStop(1, "#4c2f1b");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Custom ShaderMaterial for the circular memory surface embedded flush inside
 * a Memory Sunflower's dark central seed disk:
 * - Shares the EXACT botanical wind vertex math (`applyBotanicalShaderExtension`) so the
 *   circular video bends, sways, and nods in 100% lockstep with the petals and seed disk.
 * - Crossfades smoothly (`uVideoMix`) from poster fallback to live `VideoTexture` on first frame.
 * - Supports per-video `focalPoint` cover-crop UVs so faces & key action stay framed cleanly.
 * - Soft feathered circular rim blends organically into the surrounding dark seed disk with
 *   only a whisper-subtle warm golden rim lift for sunlit legibility (zero neon/sci-fi).
 */
function createCircularMemoryMaterial(
  sharedUniforms: SharedWindAndLightUniforms,
  posterTex: THREE.Texture,
  videoTex: THREE.Texture,
  focalPoint: { x: number; y: number }
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime: sharedUniforms.uTime,
      uWindStrength: sharedUniforms.uWindStrength,
      uWindWaveFreq: sharedUniforms.uWindWaveFreq,
      uWindWaveSpeed: sharedUniforms.uWindWaveSpeed,
      uHeadLag: sharedUniforms.uHeadLag,
      uBurstBoost: sharedUniforms.uBurstBoost,
      uSunColor: sharedUniforms.uSunColor,
      uPosterMap: { value: posterTex },
      uVideoMap: { value: videoTex },
      uVideoMix: { value: 0.0 },
      uMediaAspect: { value: 1.0 },
      uFocalPoint: { value: new THREE.Vector2(focalPoint.x, focalPoint.y) },
      uFocusBoost: { value: 0.0 },
      uAmbientTime: { value: 0.0 },
      uUseAmbientShimmer: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aSwayWeight;
      uniform float uTime;
      uniform float uWindStrength;
      uniform float uWindWaveFreq;
      uniform float uWindWaveSpeed;
      uniform float uHeadLag;
      uniform float uBurstBoost;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec3 transformed = position;

        // Exact shared botanical wind displacement (identical to sunflowerMaterials.ts)
        vec4 anchorWorld = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float flowerSeed = fract(sin(dot(anchorWorld.xz, vec2(12.9898, 78.233))) * 43758.5453);
        float freqVar = 0.84 + flowerSeed * 0.34;
        float ampVar = 0.78 + fract(flowerSeed * 7.13) * 0.44;
        float personalPhase = flowerSeed * 6.2831853;

        float waveCoord = dot(anchorWorld.xz, vec2(0.76, 0.65)) * uWindWaveFreq;
        float windWave = sin(uTime * uWindWaveSpeed - waveCoord) * 0.5 + 0.5;
        float gust = 1.0 + windWave * 0.55 + uBurstBoost * 0.85;

        float basePhase = uTime * (1.05 * freqVar) + personalPhase - waveCoord * 0.65;
        float swayX = (sin(basePhase) * 0.68 + sin(basePhase * 0.53 + 1.4) * 0.32) * uWindStrength * ampVar * gust;
        float swayZ = (cos(basePhase * 0.82 + 0.9) * 0.45 + sin(basePhase * 0.41) * 0.25) * uWindStrength * ampVar * gust;

        float headPhase = basePhase - uHeadLag;
        float headLagX = sin(headPhase) * uWindStrength * 0.28 * ampVar * gust;
        float headLagZ = cos(headPhase * 0.88) * uWindStrength * 0.22 * ampVar * gust;

        float stemW = aSwayWeight.x;
        float headW = aSwayWeight.y;

        transformed.x += swayX * stemW + headLagX * headW;
        transformed.z += swayZ * stemW + headLagZ * headW;
        float totalHoriz = (swayX * swayX + swayZ * swayZ) * stemW;
        transformed.y -= totalHoriz * 0.16;

        gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      uniform sampler2D uPosterMap;
      uniform sampler2D uVideoMap;
      uniform float uVideoMix;
      uniform float uMediaAspect;
      uniform vec2 uFocalPoint;
      uniform float uFocusBoost;
      uniform float uAmbientTime;
      uniform float uUseAmbientShimmer;
      uniform vec3 uSunColor;
      varying vec2 vUv;

      vec2 coverUv(vec2 uv, float aspect, vec2 focal) {
        vec2 centered = uv - 0.5;
        if (aspect > 1.0) {
          centered.x /= aspect;
        } else if (aspect > 0.01) {
          centered.y *= aspect;
        }
        vec2 shifted = centered + focal;
        return clamp(shifted, vec2(0.002), vec2(0.998));
      }

      void main() {
        vec2 dVec = vUv - 0.5;
        float r = length(dVec);
        if (r > 0.5) discard;

        vec2 sampleUv = coverUv(vUv, uMediaAspect, uFocalPoint);
        vec3 posterCol = texture2D(uPosterMap, sampleUv).rgb;
        vec3 videoCol = texture2D(uVideoMap, sampleUv).rgb;
        vec3 mediaCol = mix(posterCol, videoCol, uVideoMix);

        // Gentle warm organic shimmer if autoplay is blocked on mobile Low Power Mode
        if (uUseAmbientShimmer > 0.5) {
          float wave = 0.045 * sin(uAmbientTime * 1.2 + vUv.x * 5.0 + vUv.y * 4.0);
          mediaCol += vec3(0.12, 0.08, 0.03) * (wave + 0.04);
        }

        // Subtle warm golden-hour cohesion & delicate inner petal-rim catchlight (never neon)
        float innerRim = smoothstep(0.36, 0.465, r) * smoothstep(0.50, 0.455, r);
        float edgeVignette = smoothstep(0.50, 0.34, r);
        vec3 col = mediaCol * (0.92 + 0.08 * uFocusBoost);
        col = mix(col * vec3(0.46, 0.31, 0.18), col, 0.58 + 0.42 * edgeVignette);
        col += uSunColor * innerRim * (0.12 + 0.08 * uFocusBoost);

        // Smooth organic circular feathering into the surrounding dark seed disk
        // (Media textures are sampled directly in sRGB so colors stay rich & true without double-gamma)
        float alpha = smoothstep(0.50, 0.445, r);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

interface ManagedFlowerRuntime {
  item: MemoryItem;
  worldHeadPos: THREE.Vector3;
  videoEl: HTMLVideoElement | null;
  videoTex: THREE.VideoTexture | null;
  posterTex: THREE.Texture;
  material: THREE.ShaderMaterial;
  srcAttached: boolean;
  hasFirstFrame: boolean;
  autoplayBlocked: boolean;
  userPaused: boolean;
  userMuted: boolean;
  currentMix: number;
}

/**
 * Renders special Memory Sunflowers organically integrated into the existing Sunflower Universe:
 * - Same botanical species, 3-whorl golden petals, dark phyllotactic seed disk, and wind sway.
 * - Slightly larger (`1.24-1.34x`) with a circular live HTML5 `VideoTexture` (or still photo)
 *   seated naturally inside the dark central seed disk.
 * - Lazy-loads and autoplays muted inline videos only for the closest 3-4 flowers in view,
 *   pausing distant flowers and falling back seamlessly to posters if autoplay/decode fails.
 */
export function MemorySunflowers3D({
  visible,
  interactive,
  focusedMemoryId,
  materials,
  sharedUniforms,
  castShadow,
  tier,
  onSelectFlower,
  onFocusedControlChange,
}: MemorySunflowers3DProps) {
  const { camera } = useThree();
  const items = useMemo(() => getEnabledMemoryFlowers(), []);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [controlTick, setControlTick] = useState(0);

  // Build 3 distinct hero-LOD sunflower variants WITH domed circular memory disks
  const variants = useMemo(
    () => [
      buildSunflowerGeometry("hero", 811, true),
      buildSunflowerGeometry("hero", 929, true),
      buildSunflowerGeometry("hero", 1049, true),
    ],
    []
  );

  const hitSphereGeom = useMemo(() => new THREE.SphereGeometry(0.46, 12, 10), []);
  const hitMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    []
  );

  // Create per-flower runtime (VideoElement lazy pool + Poster Texture + Circular ShaderMaterial)
  const runtimes = useMemo<ManagedFlowerRuntime[]>(() => {
    const loader = new THREE.TextureLoader();

    return items.map((item, idx) => {
      const scale = item.scale ?? 1.28;
      const rotY = item.rotation?.[1] ?? 0;
      const groundY = getWalkTerrainHeight(item.position[0], item.position[2]) - 0.04;
      const headLocalZ = 0.16 * scale;
      const worldHeadPos = new THREE.Vector3(
        item.position[0] + Math.sin(rotY) * headLocalZ,
        groundY + item.position[1] + 1.42 * scale,
        item.position[2] + Math.cos(rotY) * headLocalZ
      );

      const fallbackTex = createWarmFallbackTexture(idx + 1);
      const focal = item.focalPoint ?? { x: 0.5, y: 0.5 };

      let videoEl: HTMLVideoElement | null = null;
      let videoTex: THREE.VideoTexture | null = null;

      if (item.type === "video" && typeof document !== "undefined") {
        const vid = document.createElement("video");
        vid.muted = true;
        vid.defaultMuted = true;
        vid.loop = true;
        vid.playsInline = true;
        vid.setAttribute("playsinline", "");
        vid.setAttribute("webkit-playsinline", "");
        vid.setAttribute("muted", "");
        vid.preload = "none";
        vid.crossOrigin = "anonymous";
        videoEl = vid;

        const vTex = new THREE.VideoTexture(vid);
        vTex.colorSpace = THREE.NoColorSpace;
        vTex.minFilter = THREE.LinearFilter;
        vTex.magFilter = THREE.LinearFilter;
        vTex.generateMipmaps = false;
        videoTex = vTex;
      }

      const material = createCircularMemoryMaterial(
        sharedUniforms,
        fallbackTex,
        videoTex ?? fallbackTex,
        focal
      );

      const rt: ManagedFlowerRuntime = {
        item,
        worldHeadPos,
        videoEl,
        videoTex,
        posterTex: fallbackTex,
        material,
        srcAttached: false,
        hasFirstFrame: false,
        autoplayBlocked: false,
        userPaused: false,
        userMuted: true,
        currentMix: 0,
      };

      // Load poster (for video) or main image (for photo) cleanly with safe fallback on error
      const imgPath = item.type === "photo" ? item.src : item.poster;
      if (imgPath) {
        loader.load(
          imgPath,
          (loadedTex) => {
            loadedTex.colorSpace = THREE.NoColorSpace;
            loadedTex.minFilter = THREE.LinearFilter;
            loadedTex.magFilter = THREE.LinearFilter;
            const img = loadedTex.image as { width?: number; height?: number } | undefined;
            if (img?.width && img?.height) {
              rt.material.uniforms.uMediaAspect.value = img.width / img.height;
            }
            const prevPoster = rt.posterTex;
            rt.posterTex = loadedTex;
            rt.material.uniforms.uPosterMap.value = loadedTex;
            if (item.type === "photo") {
              rt.material.uniforms.uVideoMap.value = loadedTex;
            }
            if (prevPoster !== loadedTex) {
              prevPoster.dispose();
            }
          },
          undefined,
          () => {
            // Keep warm procedural fallback texture silently on missing file
          }
        );
      }

      if (videoEl) {
        videoEl.addEventListener("loadedmetadata", () => {
          if (videoEl && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
            rt.material.uniforms.uMediaAspect.value =
              videoEl.videoWidth / videoEl.videoHeight;
          }
        });
        videoEl.addEventListener("loadeddata", () => {
          rt.hasFirstFrame = true;
          rt.autoplayBlocked = false;
        });
        videoEl.addEventListener("playing", () => {
          rt.hasFirstFrame = true;
          rt.autoplayBlocked = false;
        });
        videoEl.addEventListener("error", () => {
          rt.hasFirstFrame = false;
          rt.autoplayBlocked = true;
        });
      }

      return rt;
    });
  }, [items, sharedUniforms]);

  // Clean GPU & HTML5 video buffer disposal on unmount
  useEffect(() => {
    return () => {
      document.body.style.cursor = "";
      canAudio.setVideoDucking(false);
      variants.forEach((v) => v.dispose());
      hitSphereGeom.dispose();
      hitMat.dispose();
      runtimes.forEach((rt) => {
        if (rt.videoEl) {
          rt.videoEl.pause();
          rt.videoEl.removeAttribute("src");
          rt.videoEl.load();
        }
        rt.videoTex?.dispose();
        rt.posterTex.dispose();
        rt.material.dispose();
      });
    };
  }, [variants, hitSphereGeom, hitMat, runtimes]);

  // Pause all video elements cleanly when tab becomes hidden; re-mute any unfocused flower
  useEffect(() => {
    const onVisChange = () => {
      if (document.hidden) {
        runtimes.forEach((rt) => rt.videoEl?.pause());
        canAudio.setVideoDucking(false);
      }
    };
    document.addEventListener("visibilitychange", onVisChange);
    return () => document.removeEventListener("visibilitychange", onVisChange);
  }, [runtimes]);

  // Ensure whenever focused flower changes, all other flowers stay muted and userPaused resets cleanly
  useEffect(() => {
    let focusedRt: ManagedFlowerRuntime | null = null;
    runtimes.forEach((rt) => {
      if (rt.item.id === focusedMemoryId) {
        focusedRt = rt;
      } else {
        rt.userPaused = false;
        rt.userMuted = true;
        if (rt.videoEl) {
          rt.videoEl.muted = true;
        }
      }
    });

    if (!focusedRt) {
      canAudio.setVideoDucking(false);
      onFocusedControlChange?.(null);
      return;
    }

    const activeRt: ManagedFlowerRuntime = focusedRt;
    const publishControl = () => {
      onFocusedControlChange?.({
        id: activeRt.item.id,
        type: activeRt.item.type,
        isPlaying: activeRt.videoEl ? !activeRt.videoEl.paused : false,
        isMuted: activeRt.userMuted,
        videoReady: activeRt.hasFirstFrame,
        autoplayBlocked: activeRt.autoplayBlocked,
        togglePlay: () => {
          const vid = activeRt.videoEl;
          if (!vid) return;
          if (vid.paused) {
            activeRt.userPaused = false;
            vid.muted = activeRt.userMuted;
            void vid
              .play()
              .then(() => {
                activeRt.hasFirstFrame = true;
                activeRt.autoplayBlocked = false;
                canAudio.setVideoDucking(!activeRt.userMuted);
                setControlTick((n) => n + 1);
              })
              .catch(() => {
                vid.muted = true;
                activeRt.userMuted = true;
                void vid.play().catch(() => {
                  activeRt.autoplayBlocked = true;
                });
                setControlTick((n) => n + 1);
              });
          } else {
            activeRt.userPaused = true;
            vid.pause();
            canAudio.setVideoDucking(false);
            setControlTick((n) => n + 1);
          }
        },
        toggleMute: () => {
          const vid = activeRt.videoEl;
          if (!vid) return;
          const nextMuted = !activeRt.userMuted;
          activeRt.userMuted = nextMuted;
          vid.muted = nextMuted;
          if (!nextMuted && vid.paused && !activeRt.userPaused) {
            void vid.play().catch(() => {
              vid.muted = true;
              activeRt.userMuted = true;
            });
          }
          canAudio.setVideoDucking(!activeRt.userMuted && !vid.paused);
          setControlTick((n) => n + 1);
        },
      });
    };

    publishControl();
  }, [focusedMemoryId, controlTick, runtimes, onFocusedControlChange]);

  const camForwardRef = useRef(new THREE.Vector3());
  const toFlowerRef = useRef(new THREE.Vector3());
  const lastPoolCheckRef = useRef(0);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(0.05, delta);
    const t = clock.getElapsedTime();

    if (!visible) {
      // Keep all videos paused while the sunflower universe is hidden (e.g. during Can / Galaxy)
      for (let i = 0; i < runtimes.length; i++) {
        const v = runtimes[i].videoEl;
        if (v && !v.paused) v.pause();
      }
      return;
    }

    // 1. Update smooth fade-in (`uVideoMix`) and hover/focus warmth per flower
    for (let i = 0; i < runtimes.length; i++) {
      const rt = runtimes[i];
      const isFocused = rt.item.id === focusedMemoryId;
      const isHovered = rt.item.id === hoveredId;

      const targetMix =
        rt.item.type === "video" &&
        rt.hasFirstFrame &&
        rt.videoEl &&
        rt.videoEl.readyState >= 2
          ? 1.0
          : 0.0;
      rt.currentMix += (targetMix - rt.currentMix) * Math.min(1, dt * 4.5);
      rt.material.uniforms.uVideoMix.value = rt.currentMix;

      const targetBoost = isFocused ? 1.0 : isHovered ? 0.55 : 0.0;
      rt.material.uniforms.uFocusBoost.value +=
        (targetBoost - rt.material.uniforms.uFocusBoost.value) * Math.min(1, dt * 6);
      rt.material.uniforms.uAmbientTime.value = t;
      rt.material.uniforms.uUseAmbientShimmer.value =
        rt.item.type === "video" && rt.autoplayBlocked ? 1.0 : 0.0;
    }

    // 2. Throttle active video pool selection (~4 Hz) for zero frame overhead on mobile
    const nowMs = performance.now();
    if (nowMs - lastPoolCheckRef.current < 240 || document.hidden) return;
    lastPoolCheckRef.current = nowMs;

    camera.getWorldDirection(camForwardRef.current);
    const maxActive =
      tier === "high"
        ? MEMORY_WALK_PATH.maxActiveVideosHigh
        : MEMORY_WALK_PATH.maxActiveVideosBalanced;

    const scored: { rt: ManagedFlowerRuntime; score: number }[] = [];
    for (let i = 0; i < runtimes.length; i++) {
      const rt = runtimes[i];
      if (!rt.videoEl) continue;

      toFlowerRef.current.subVectors(rt.worldHeadPos, camera.position);
      const dist = toFlowerRef.current.length();
      const dot =
        dist > 0.01 ? toFlowerRef.current.dot(camForwardRef.current) / dist : 1;

      const isFocused = rt.item.id === focusedMemoryId;
      const inRange = dist <= MEMORY_WALK_PATH.lazyLoadDistance && dot > -0.15;
      if (isFocused || inRange) {
        // Focused flower always wins priority; otherwise favor closest ahead flowers
        const score = isFocused ? -100 : dist - dot * 2.5;
        scored.push({ rt, score });
      }
    }

    scored.sort((a, b) => a.score - b.score);
    const activeSet = new Set(scored.slice(0, maxActive).map((s) => s.rt));

    for (let i = 0; i < runtimes.length; i++) {
      const rt = runtimes[i];
      const vid = rt.videoEl;
      if (!vid) continue;

      if (activeSet.has(rt)) {
        // Lazy-attach video source only once the flower approaches view
        if (!rt.srcAttached) {
          rt.srcAttached = true;
          vid.preload = "auto";
          vid.src = rt.item.src;
          vid.load();
        }
        if (!rt.userPaused && vid.paused) {
          vid.muted = rt.item.id === focusedMemoryId ? rt.userMuted : true;
          void vid
            .play()
            .then(() => {
              rt.autoplayBlocked = false;
              if (rt.item.id === focusedMemoryId) {
                setControlTick((n) => n + 1);
              }
            })
            .catch(() => {
              // Mobile autoplay fallback: keep warm poster + subtle shimmer cleanly visible
              rt.autoplayBlocked = true;
            });
        }
      } else {
        // Pause out-of-view / distant videos to protect mobile CPU & battery
        if (!vid.paused) {
          vid.pause();
        }
      }
    }
  });

  return (
    <group name="MemorySunflowersGroup" visible={visible}>
      {runtimes.map((rt, idx) => {
        const geom = variants[idx % variants.length];
        const item = rt.item;
        const scale = item.scale ?? 1.28;
        const groundY = getWalkTerrainHeight(item.position[0], item.position[2]) - 0.04;
        const rotX = item.rotation?.[0] ?? 0.02;
        const rotY = item.rotation?.[1] ?? 0;
        const rotZ = item.rotation?.[2] ?? 0;

        return (
          <group
            key={item.id}
            name={`MemorySunflower_${item.id}`}
            position={[item.position[0], groundY + item.position[1], item.position[2]]}
            rotation={[rotX, rotY, rotZ]}
            scale={[scale, scale, scale]}
          >
            {/* Existing botanical sunflower petals, seed disk collar, stem, calyx & leaves */}
            <mesh
              geometry={geom.petals}
              material={materials.petal}
              castShadow={castShadow}
              receiveShadow
            />
            <mesh
              geometry={geom.seedDisk}
              material={materials.seedDisk}
              castShadow={castShadow}
              receiveShadow
            />
            <mesh
              geometry={geom.stemAndCalyx}
              material={materials.stem}
              castShadow={castShadow}
              receiveShadow
            />
            <mesh
              geometry={geom.leaves}
              material={materials.leaf}
              castShadow={castShadow}
              receiveShadow
            />

            {/* Circular live VideoTexture / photo surface embedded inside the central seed disk */}
            {geom.memoryDisk && (
              <mesh
                name={`MemoryDisk_${item.id}`}
                geometry={geom.memoryDisk}
                material={rt.material}
              />
            )}

            {/* Forgiving invisible tap sphere over the flower head for effortless mobile taps */}
            <mesh
              geometry={hitSphereGeom}
              material={hitMat}
              position={[geom.headCenter.x, geom.headCenter.y, geom.headCenter.z + 0.05]}
              onClick={(e) => {
                if (!interactive) return;
                e.stopPropagation();
                onSelectFlower(item.id);
              }}
              onPointerOver={(e) => {
                if (!interactive) return;
                e.stopPropagation();
                setHoveredId(item.id);
                document.body.style.cursor = "pointer";
              }}
              onPointerOut={() => {
                setHoveredId((prev) => (prev === item.id ? null : prev));
                document.body.style.cursor = "";
              }}
            />
          </group>
        );
      })}
    </group>
  );
}
