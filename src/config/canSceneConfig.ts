export const CAN_SCENE_CONFIG = {
  /** Authentic 250ml slim Red Bull can proportions (1 unit = 50mm -> 135mm tall x 52.5mm dia) */
  can: {
    height: 2.7,
    bodyRadius: 0.525,
    neckTopRadius: 0.455,
    rimRadius: 0.472,
    lidRadius: 0.432,
    lidY: 1.268,
    /** Very subtle idle breathing & sway (never spins continuously) */
    idleYawAmplitude: 0.11,
    idleYawSpeed: 0.42,
    idleFloatAmplitude: 0.028,
    idleFloatSpeed: 0.85,
  },

  /**
   * Refined luxury product-presentation framing:
   * - Mobile portrait (390x844, 430x932): Can occupies ~45% of viewport height (42-48% target),
   *   vertically centered with clear negative space above for title & tap-tab cue, and glossy studio floor below.
   * - Desktop landscape (1366x768, 1920x1080): Can occupies ~57% of viewport height (55-60% target),
   *   dedicated top title region with zero overlap and gleaming visible lid/pull-tab.
   */
  camera: {
    portrait: {
      position: [0, 1.68, 8.75] as const,
      lookAt: [0, 0.22, 0] as const,
      fov: 38,
    },
    landscape: {
      position: [0, 1.58, 7.72] as const,
      lookAt: [0, 0.22, 0] as const,
      fov: 35,
    },
    /** Step 1: Close-up focused on the aluminium lid & pull-tab */
    closeup: {
      position: [0.16, 2.08, 1.48] as const,
      lookAt: [0, 1.26, 0.12] as const,
    },
    /** Step 5: Descending over and into the dark aperture */
    apertureEntry: {
      position: [0, 1.62, 0.34] as const,
      lookAt: [0, 1.12, 0.20] as const,
    },
    apertureFill: {
      position: [0, 1.29, 0.21] as const,
      lookAt: [0, 0.65, 0.21] as const,
    },
  },

  /** Quality budgets for smooth mobile rendering */
  performance: {
    mobileMaxDpr: 1.5,
    desktopMaxDpr: 2.0,
    condensationCountHigh: 480,
    condensationCountBalanced: 240,
    fizzDropletCount: 110,
    mistPuffCount: 28,
  },

  /** Responsive custom studio background images (art-directed 9:16 portrait and 16:9 landscape) */
  backgrounds: {
    portrait: "/assets/can/studio-bg-portrait.jpg",
    landscape: "/assets/can/studio-bg-landscape.jpg",
  },

  /** Essential Scene 01 textures preloaded during Screen 00 */
  preloadTextures: [
    "/assets/can/redbull_label_albedo.png",
    "/assets/can/redbull_label_metalness.png",
    "/assets/can/redbull_label_roughness.png",
    "/assets/can/redbull_label_normal.png",
    "/assets/can/alu_brushed_roughness.png",
    "/assets/can/alu_brushed_normal.png",
  ] as const,
} as const;
