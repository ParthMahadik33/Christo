export type QualityTier = "high" | "balanced" | "fallback";

export interface EnvironmentKeyframe {
  /** Normalized position in [0, 1); keyframe at 0 is wrapped to 1 for exact seamless looping */
  t: number;
  label: string;
  /** Sky palette */
  skyZenith: string;
  skyMid: string;
  skyHorizon: string;
  skyGlow: string;
  /** Atmospheric aerial perspective fog */
  fogColor: string;
  fogNear: number;
  fogFar: number;
  /** Sun parameters */
  sunElevationDeg: number;
  sunAzimuthDeg: number;
  sunColor: string;
  sunIntensity: number;
  sunDiscOpacity: number;
  /** Moon parameters */
  moonElevationDeg: number;
  moonAzimuthDeg: number;
  moonColor: string;
  moonIntensity: number;
  moonVisibility: number;
  /** Ambient / hemisphere fill */
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  /** Soft front bounce fill so backlit petals & seed disks stay luminous */
  fillColor: string;
  fillIntensity: number;
  /** Subsurface petal translucency strength */
  translucencyStrength: number;
  /** Clouds */
  cloudColor: string;
  cloudShadowColor: string;
  cloudRimColor: string;
  cloudOpacity: number;
  /** Night & atmosphere accents */
  starVisibility: number;
  fireflyVisibility: number;
  pollenVisibility: number;
  /** Tone mapping exposure */
  exposure: number;
  /** Live HTML overlay contrast tokens (interpolated smoothly without React re-renders) */
  titleColor: string;
  titleGlowColor: string;
  titleGlowAlpha: number;
  buttonBg: string;
  buttonBgAlpha: number;
  buttonText: string;
  buttonBorder: string;
  buttonBorderAlpha: number;
}

export interface QualityTierConfig {
  maxDpr: number;
  midgroundCount: number;
  farFieldCount: number;
  grassCount: number;
  pollenCount: number;
  fireflyCount: number;
  shadowMapSize: number;
  castShadows: boolean;
}

export const SCENE_01_CONFIG = {
  /** Single central configurable duration for the full Dawn → Day → Sunset → Night → Dawn loop */
  cycleDurationSeconds: 120,

  /** Camera framing: human-scale eye in the meadow, looking across a sweeping valley with open upper sky */
  camera: {
    portrait: {
      position: [0, 1.98, 6.45] as const,
      lookAt: [0, 2.02, -16] as const,
      fov: 46,
    },
    landscape: {
      position: [0, 1.92, 6.15] as const,
      lookAt: [0, 1.95, -16] as const,
      fov: 40,
    },
    /** Subtle living drift amplitude (world units) */
    driftX: 0.085,
    driftY: 0.042,
    driftSpeed: 0.22,
  },

  /** Natural breeze parameters — calm, layered, non-synchronous */
  wind: {
    baseStrength: 0.16,
    gustStrength: 0.09,
    waveFrequency: 0.24,
    waveSpeed: 0.72,
    headLagRad: 0.55,
    reducedMotionScale: 0.15,
  },

  /** Quality tiers for adaptive mobile performance */
  tiers: {
    high: {
      maxDpr: 1.5,
      midgroundCount: 300,
      farFieldCount: 860,
      grassCount: 520,
      pollenCount: 56,
      fireflyCount: 46,
      shadowMapSize: 1024,
      castShadows: true,
    },
    balanced: {
      maxDpr: 1.15,
      midgroundCount: 165,
      farFieldCount: 460,
      grassCount: 240,
      pollenCount: 28,
      fireflyCount: 26,
      shadowMapSize: 512,
      castShadows: false,
    },
    fallback: {
      maxDpr: 1,
      midgroundCount: 0,
      farFieldCount: 0,
      grassCount: 0,
      pollenCount: 0,
      fireflyCount: 0,
      shadowMapSize: 0,
      castShadows: false,
    },
  } satisfies Record<QualityTier, QualityTierConfig>,

  /**
   * Circular day-to-night keyframes (t in [0, 1)).
   * Keyframe at t=0 is automatically wrapped to t=1.0 during interpolation so
   * every color, sun/moon arc, cloud tint, fog, and overlay token loops with zero jump.
   */
  keyframes: [
    // 0.00 (0s) — Dawn / early morning: pale peach, blush, ivory warmth, fresh atmosphere
    {
      t: 0.0,
      label: "Dawn",
      skyZenith: "#88a4c9",
      skyMid: "#e4b6bc",
      skyHorizon: "#fcd4b6",
      skyGlow: "#ffe2b8",
      fogColor: "#f0c9b2",
      fogNear: 15,
      fogFar: 68,
      sunElevationDeg: 7.5,
      sunAzimuthDeg: -10.5,
      sunColor: "#ffd099",
      sunIntensity: 2.05,
      sunDiscOpacity: 0.85,
      moonElevationDeg: 21,
      moonAzimuthDeg: 8.2,
      moonColor: "#d2e0fa",
      moonIntensity: 0.0,
      moonVisibility: 0.0,
      hemiSkyColor: "#f7d7cf",
      hemiGroundColor: "#4f5c2d",
      hemiIntensity: 1.05,
      fillColor: "#ffe4cc",
      fillIntensity: 0.58,
      translucencyStrength: 0.92,
      cloudColor: "#fff4e8",
      cloudShadowColor: "#c897a6",
      cloudRimColor: "#ffd49e",
      cloudOpacity: 0.84,
      starVisibility: 0.0,
      fireflyVisibility: 0.0,
      pollenVisibility: 0.55,
      exposure: 1.04,
      titleColor: "#3a1e2c",
      titleGlowColor: "#fff4ea",
      titleGlowAlpha: 0.58,
      buttonBg: "#fff8f0",
      buttonBgAlpha: 0.88,
      buttonText: "#381c2a",
      buttonBorder: "#6a4350",
      buttonBorderAlpha: 0.24,
    },
    // 0.125 (15s) — Brightening morning
    {
      t: 0.125,
      label: "Morning",
      skyZenith: "#4c8ccf",
      skyMid: "#8fc0e8",
      skyHorizon: "#f2e2cb",
      skyGlow: "#fff1d0",
      fogColor: "#e3decb",
      fogNear: 17,
      fogFar: 74,
      sunElevationDeg: 22,
      sunAzimuthDeg: -5.5,
      sunColor: "#ffebc2",
      sunIntensity: 2.65,
      sunDiscOpacity: 0.85,
      moonElevationDeg: -10,
      moonAzimuthDeg: 18,
      moonColor: "#b8c8e8",
      moonIntensity: 0.0,
      moonVisibility: 0.0,
      hemiSkyColor: "#cfe4fa",
      hemiGroundColor: "#4f6828",
      hemiIntensity: 1.15,
      fillColor: "#fff6e6",
      fillIntensity: 0.62,
      translucencyStrength: 0.72,
      cloudColor: "#ffffff",
      cloudShadowColor: "#a8bed6",
      cloudRimColor: "#fff7e2",
      cloudOpacity: 0.8,
      starVisibility: 0.0,
      fireflyVisibility: 0.0,
      pollenVisibility: 0.7,
      exposure: 1.06,
      titleColor: "#2d1a26",
      titleGlowColor: "#ffffff",
      titleGlowAlpha: 0.56,
      buttonBg: "#fffaf2",
      buttonBgAlpha: 0.88,
      buttonText: "#311a26",
      buttonBorder: "#5e3d4c",
      buttonBorderAlpha: 0.22,
    },
    // 0.317 (38s) — Clear warm daylight / early afternoon
    {
      t: 0.317,
      label: "Daylight",
      skyZenith: "#3478c4",
      skyMid: "#73afe3",
      skyHorizon: "#dceaf4",
      skyGlow: "#fff8e8",
      fogColor: "#d3e2ec",
      fogNear: 20,
      fogFar: 82,
      sunElevationDeg: 44,
      sunAzimuthDeg: 0,
      sunColor: "#fff6e3",
      sunIntensity: 2.95,
      sunDiscOpacity: 0.72,
      moonElevationDeg: -26,
      moonAzimuthDeg: 22,
      moonColor: "#a8bce0",
      moonIntensity: 0.0,
      moonVisibility: 0.0,
      hemiSkyColor: "#b9dcfa",
      hemiGroundColor: "#4a6624",
      hemiIntensity: 1.22,
      fillColor: "#eef6ff",
      fillIntensity: 0.6,
      translucencyStrength: 0.58,
      cloudColor: "#ffffff",
      cloudShadowColor: "#9eb8d4",
      cloudRimColor: "#ffffff",
      cloudOpacity: 0.78,
      starVisibility: 0.0,
      fireflyVisibility: 0.0,
      pollenVisibility: 0.45,
      exposure: 1.05,
      titleColor: "#241520",
      titleGlowColor: "#f7fbff",
      titleGlowAlpha: 0.62,
      buttonBg: "#fffaf3",
      buttonBgAlpha: 0.9,
      buttonText: "#2c1723",
      buttonBorder: "#4e3342",
      buttonBorderAlpha: 0.22,
    },
    // 0.475 (57s) — Warm late afternoon transitioning to golden hour
    {
      t: 0.475,
      label: "Afternoon",
      skyZenith: "#477bbd",
      skyMid: "#92b3d6",
      skyHorizon: "#f2dbbd",
      skyGlow: "#ffe6b8",
      fogColor: "#e6d1b6",
      fogNear: 17,
      fogFar: 74,
      sunElevationDeg: 29,
      sunAzimuthDeg: 5.5,
      sunColor: "#ffe4b5",
      sunIntensity: 2.75,
      sunDiscOpacity: 0.85,
      moonElevationDeg: -16,
      moonAzimuthDeg: -10,
      moonColor: "#b5c6e4",
      moonIntensity: 0.0,
      moonVisibility: 0.0,
      hemiSkyColor: "#e6d8c9",
      hemiGroundColor: "#536224",
      hemiIntensity: 1.12,
      fillColor: "#ffe8c8",
      fillIntensity: 0.58,
      translucencyStrength: 0.82,
      cloudColor: "#fff8ec",
      cloudShadowColor: "#aeb0c4",
      cloudRimColor: "#ffdfaa",
      cloudOpacity: 0.8,
      starVisibility: 0.0,
      fireflyVisibility: 0.0,
      pollenVisibility: 0.78,
      exposure: 1.05,
      titleColor: "#331b27",
      titleGlowColor: "#fff6e8",
      titleGlowAlpha: 0.56,
      buttonBg: "#fff7ec",
      buttonBgAlpha: 0.88,
      buttonText: "#351b28",
      buttonBorder: "#66404d",
      buttonBorderAlpha: 0.24,
    },
    // 0.60 (72s) — Rich honeyed Golden Hour
    {
      t: 0.6,
      label: "Golden Hour",
      skyZenith: "#566ba8",
      skyMid: "#d49484",
      skyHorizon: "#fabb75",
      skyGlow: "#ffcf72",
      fogColor: "#e6ab76",
      fogNear: 13,
      fogFar: 62,
      sunElevationDeg: 11.5,
      sunAzimuthDeg: 7.5,
      sunColor: "#ffb85c",
      sunIntensity: 2.55,
      sunDiscOpacity: 0.98,
      moonElevationDeg: -4,
      moonAzimuthDeg: -8,
      moonColor: "#c8d6f0",
      moonIntensity: 0.0,
      moonVisibility: 0.0,
      hemiSkyColor: "#f7c294",
      hemiGroundColor: "#574a1c",
      hemiIntensity: 0.95,
      fillColor: "#ffd39c",
      fillIntensity: 0.56,
      translucencyStrength: 1.22,
      cloudColor: "#ffe1b0",
      cloudShadowColor: "#9c6672",
      cloudRimColor: "#ffc469",
      cloudOpacity: 0.86,
      starVisibility: 0.0,
      fireflyVisibility: 0.0,
      pollenVisibility: 1.0,
      exposure: 1.04,
      titleColor: "#3a1b24",
      titleGlowColor: "#ffebd0",
      titleGlowAlpha: 0.58,
      buttonBg: "#fff6e8",
      buttonBgAlpha: 0.88,
      buttonText: "#3d1d26",
      buttonBorder: "#7a4448",
      buttonBorderAlpha: 0.26,
    },
    // 0.71 (85s) — Rose & amber Sunset (sun grazing horizon and disappearing)
    {
      t: 0.71,
      label: "Sunset",
      skyZenith: "#3a4278",
      skyMid: "#ad6580",
      skyHorizon: "#ef8e6e",
      skyGlow: "#ffab66",
      fogColor: "#be7676",
      fogNear: 12,
      fogFar: 58,
      sunElevationDeg: 2.8,
      sunAzimuthDeg: 9.2,
      sunColor: "#ff8c52",
      sunIntensity: 1.5,
      sunDiscOpacity: 0.86,
      moonElevationDeg: 14,
      moonAzimuthDeg: 8.0,
      moonColor: "#d6e3fa",
      moonIntensity: 0.14,
      moonVisibility: 0.25,
      hemiSkyColor: "#d9929c",
      hemiGroundColor: "#3e311f",
      hemiIntensity: 0.78,
      fillColor: "#e8a59b",
      fillIntensity: 0.42,
      translucencyStrength: 0.95,
      cloudColor: "#f9af8c",
      cloudShadowColor: "#634366",
      cloudRimColor: "#ff9b66",
      cloudOpacity: 0.84,
      starVisibility: 0.18,
      fireflyVisibility: 0.14,
      pollenVisibility: 0.35,
      exposure: 1.0,
      titleColor: "#fdf3e7",
      titleGlowColor: "#2d1527",
      titleGlowAlpha: 0.48,
      buttonBg: "#fff6ec",
      buttonBgAlpha: 0.9,
      buttonText: "#3a1b28",
      buttonBorder: "#ffffff",
      buttonBorderAlpha: 0.35,
    },
    // 0.805 (96.6s) — Lavender Blue Hour
    {
      t: 0.805,
      label: "Blue Hour",
      skyZenith: "#19224b",
      skyMid: "#47487c",
      skyHorizon: "#89698e",
      skyGlow: "#b48296",
      fogColor: "#46456e",
      fogNear: 12,
      fogFar: 58,
      sunElevationDeg: -6.5,
      sunAzimuthDeg: 11.5,
      sunColor: "#c97a7e",
      sunIntensity: 0.18,
      sunDiscOpacity: 0.0,
      moonElevationDeg: 20,
      moonAzimuthDeg: 7.8,
      moonColor: "#d4e3ff",
      moonIntensity: 0.52,
      moonVisibility: 0.84,
      hemiSkyColor: "#6d78b8",
      hemiGroundColor: "#141d18",
      hemiIntensity: 0.5,
      fillColor: "#8b98cf",
      fillIntensity: 0.22,
      translucencyStrength: 0.25,
      cloudColor: "#867aa8",
      cloudShadowColor: "#2a2c54",
      cloudRimColor: "#c4a3c4",
      cloudOpacity: 0.66,
      starVisibility: 0.72,
      fireflyVisibility: 0.65,
      pollenVisibility: 0.0,
      exposure: 0.99,
      titleColor: "#fdf4e9",
      titleGlowColor: "#141633",
      titleGlowAlpha: 0.55,
      buttonBg: "#fff7ee",
      buttonBgAlpha: 0.92,
      buttonText: "#2a1728",
      buttonBorder: "#fff8f0",
      buttonBorderAlpha: 0.45,
    },
    // 0.885 (106.2s) — Serene Moonlit Night (magical, softly illuminated, restrained crescent moon + stars)
    {
      t: 0.885,
      label: "Night",
      skyZenith: "#0d1534",
      skyMid: "#1a2752",
      skyHorizon: "#334172",
      skyGlow: "#4b5b92",
      fogColor: "#222e56",
      fogNear: 13,
      fogFar: 60,
      sunElevationDeg: -14,
      sunAzimuthDeg: -14,
      sunColor: "#6c7fa8",
      sunIntensity: 0.0,
      sunDiscOpacity: 0.0,
      moonElevationDeg: 22.5,
      moonAzimuthDeg: 7.6,
      moonColor: "#e2eeff",
      moonIntensity: 0.82,
      moonVisibility: 1.0,
      hemiSkyColor: "#637ec2",
      hemiGroundColor: "#121a14",
      hemiIntensity: 0.48,
      fillColor: "#93aee6",
      fillIntensity: 0.24,
      translucencyStrength: 0.24,
      cloudColor: "#48598a",
      cloudShadowColor: "#162040",
      cloudRimColor: "#b4ccf5",
      cloudOpacity: 0.56,
      starVisibility: 1.0,
      fireflyVisibility: 1.0,
      pollenVisibility: 0.0,
      exposure: 1.0,
      titleColor: "#fff8ee",
      titleGlowColor: "#0c132b",
      titleGlowAlpha: 0.65,
      buttonBg: "#fff7ee",
      buttonBgAlpha: 0.94,
      buttonText: "#251627",
      buttonBorder: "#fff8f0",
      buttonBorderAlpha: 0.5,
    },
    // 0.945 (113.4s) — Pre-dawn twilight blending gently back into Dawn (0.00)
    {
      t: 0.945,
      label: "Pre-Dawn",
      skyZenith: "#425889",
      skyMid: "#9484a3",
      skyHorizon: "#dfb0ab",
      skyGlow: "#f5c4aa",
      fogColor: "#b89ba0",
      fogNear: 13,
      fogFar: 62,
      sunElevationDeg: -1.0,
      sunAzimuthDeg: -11,
      sunColor: "#f7b994",
      sunIntensity: 0.78,
      sunDiscOpacity: 0.28,
      moonElevationDeg: 21.5,
      moonAzimuthDeg: 8.0,
      moonColor: "#d0dff8",
      moonIntensity: 0.28,
      moonVisibility: 0.34,
      hemiSkyColor: "#bda6be",
      hemiGroundColor: "#364028",
      hemiIntensity: 0.78,
      fillColor: "#e6c3ba",
      fillIntensity: 0.44,
      translucencyStrength: 0.5,
      cloudColor: "#e5c8c7",
      cloudShadowColor: "#75688a",
      cloudRimColor: "#f7caa8",
      cloudOpacity: 0.72,
      starVisibility: 0.28,
      fireflyVisibility: 0.22,
      pollenVisibility: 0.16,
      exposure: 1.02,
      titleColor: "#542d3b",
      titleGlowColor: "#fff1e8",
      titleGlowAlpha: 0.58,
      buttonBg: "#fff7ee",
      buttonBgAlpha: 0.9,
      buttonText: "#361c2a",
      buttonBorder: "#7a5360",
      buttonBorderAlpha: 0.28,
    },
  ] satisfies EnvironmentKeyframe[],
} as const;
