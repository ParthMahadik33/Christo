import * as THREE from "three";

export interface SharedWindAndLightUniforms {
  uTime: { value: number };
  uWindStrength: { value: number };
  uWindWaveFreq: { value: number };
  uWindWaveSpeed: { value: number };
  uHeadLag: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uTranslucency: { value: number };
  uBurstBoost: { value: number };
}

export function createSharedBotanicalUniforms(): SharedWindAndLightUniforms {
  return {
    uTime: { value: 0 },
    uWindStrength: { value: 0.16 },
    uWindWaveFreq: { value: 0.24 },
    uWindWaveSpeed: { value: 0.72 },
    uHeadLag: { value: 0.55 },
    uSunDir: { value: new THREE.Vector3(-0.4, 0.25, -0.88).normalize() },
    uSunColor: { value: new THREE.Color("#ffd19e") },
    uTranslucency: { value: 0.85 },
    uBurstBoost: { value: 0 },
  };
}

/**
 * Enhances a Three.js MeshStandardMaterial with:
 * 1) Layered hierarchical wind bending driven by the single shared clock (stem bend + delayed head sway + petal/leaf tip flutter + traveling meadow breeze wave).
 * 2) Warm backlit botanical translucency (subsurface-scattering approximation) so petals and leaves glow naturally at dawn, golden hour, and sunset.
 */
export function applyBotanicalShaderExtension(
  material: THREE.MeshStandardMaterial,
  uniforms: SharedWindAndLightUniforms,
  options: {
    cacheKey: string;
    translucencyColor: THREE.Color;
    translucencyFactor: number;
    useWorldPositionPhase?: boolean;
  }
): THREE.MeshStandardMaterial {
  const transColor = options.translucencyColor.clone();
  const transFactor = options.translucencyFactor;

  material.customProgramCacheKey = () => options.cacheKey;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindStrength = uniforms.uWindStrength;
    shader.uniforms.uWindWaveFreq = uniforms.uWindWaveFreq;
    shader.uniforms.uWindWaveSpeed = uniforms.uWindWaveSpeed;
    shader.uniforms.uHeadLag = uniforms.uHeadLag;
    shader.uniforms.uSunDir = uniforms.uSunDir;
    shader.uniforms.uSunColor = uniforms.uSunColor;
    shader.uniforms.uTranslucency = uniforms.uTranslucency;
    shader.uniforms.uBurstBoost = uniforms.uBurstBoost;
    shader.uniforms.uTransColor = { value: transColor };
    shader.uniforms.uTransFactor = { value: transFactor };

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec3 aSwayWeight;
        uniform float uTime;
        uniform float uWindStrength;
        uniform float uWindWaveFreq;
        uniform float uWindWaveSpeed;
        uniform float uHeadLag;
        uniform float uBurstBoost;
        varying vec3 vBotanicalWorldPos;
        varying float vFlutterMask;`
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        // Derive deterministic per-flower world anchor (works for both Hero meshes & InstancedMesh!)
        vec4 anchorWorld = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #ifdef USE_INSTANCING
          anchorWorld = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        #endif

        float flowerSeed = fract(sin(dot(anchorWorld.xz, vec2(12.9898, 78.233))) * 43758.5453);
        float freqVar = 0.84 + flowerSeed * 0.34;
        float ampVar = 0.78 + fract(flowerSeed * 7.13) * 0.44;
        float personalPhase = flowerSeed * 6.2831853;

        // Traveling gentle meadow wind wave across the field
        float waveCoord = dot(anchorWorld.xz, vec2(0.76, 0.65)) * uWindWaveFreq;
        float windWave = sin(uTime * uWindWaveSpeed - waveCoord) * 0.5 + 0.5;
        float gust = 1.0 + windWave * 0.55 + uBurstBoost * 0.85;

        float basePhase = uTime * (1.05 * freqVar) + personalPhase - waveCoord * 0.65;
        float swayX = (sin(basePhase) * 0.68 + sin(basePhase * 0.53 + 1.4) * 0.32) * uWindStrength * ampVar * gust;
        float swayZ = (cos(basePhase * 0.82 + 0.9) * 0.45 + sin(basePhase * 0.41) * 0.25) * uWindStrength * ampVar * gust;

        // Delayed softer head follow-through
        float headPhase = basePhase - uHeadLag;
        float headLagX = sin(headPhase) * uWindStrength * 0.28 * ampVar * gust;
        float headLagZ = cos(headPhase * 0.88) * uWindStrength * 0.22 * ampVar * gust;

        // Subtle organic petal/leaf tip flutter
        float flutterPhase = uTime * (2.6 + flowerSeed * 1.1) + position.x * 9.0 + position.y * 7.0 + personalPhase;
        float flutter = sin(flutterPhase) * (0.011 + uBurstBoost * 0.018) * aSwayWeight.z * gust;

        float stemW = aSwayWeight.x;
        float headW = aSwayWeight.y;

        transformed.x += swayX * stemW + headLagX * headW + flutter * 0.6;
        transformed.z += swayZ * stemW + headLagZ * headW + flutter;
        // Slight arc length conservation so stems curve naturally rather than stretching
        float totalHoriz = (swayX * swayX + swayZ * swayZ) * stemW;
        transformed.y -= totalHoriz * 0.16;

        vFlutterMask = aSwayWeight.z;
        vec4 wPosCalc = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wPosCalc = instanceMatrix * wPosCalc;
        #endif
        wPosCalc = modelMatrix * wPosCalc;
        vBotanicalWorldPos = wPosCalc.xyz;`
      );

    if (transFactor > 0.001) {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform vec3 uSunDir;
          uniform vec3 uSunColor;
          uniform float uTranslucency;
          uniform vec3 uTransColor;
          uniform float uTransFactor;
          varying vec3 vBotanicalWorldPos;
          varying float vFlutterMask;`
        )
        .replace(
          "#include <dithering_fragment>",
          `// Subtle backlit botanical subsurface glow (strongest at dawn, golden hour, sunset)
          vec3 viewDirW = normalize(cameraPosition - vBotanicalWorldPos);
          vec3 lightDirW = normalize(uSunDir);
          float backLight = pow(clamp(dot(viewDirW, -lightDirW), 0.0, 1.0), 2.4);
          float rimGlow = pow(clamp(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 1.8) * 0.35;
          float sunAboveHorizon = smoothstep(-0.08, 0.22, lightDirW.y);
          float thinness = 0.45 + 0.55 * vFlutterMask;
          vec3 sss = uTransColor * uSunColor * (backLight * 0.85 + rimGlow) * uTranslucency * uTransFactor * sunAboveHorizon * thinness;
          gl_FragColor.rgb += sss;
          #include <dithering_fragment>`
        );
    }
  };

  material.needsUpdate = true;
  return material;
}
