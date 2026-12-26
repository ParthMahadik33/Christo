export const JOURNEY_CONFIG = {
  /** Exact shot durations (seconds) for the continuous cosmic galaxy-to-sunflower journey */
  durations: {
    /** Pull-tab mechanical opening completes FIRST before galaxy entry begins */
    canMechanicalOpen: 2.1,
    /** Stage 1: Camera aligns with & crosses through the actual opened teardrop aperture */
    enterAperture: 1.5,
    /** Stage 2: Deep space expansion & flying toward/through the massive spiral galaxy */
    spiralGalaxyFlight: 3.1,
    /** Stage 3: Approaching radiant golden galactic core; cosmic dust turns sunflower-gold */
    goldenCoreApproach: 2.1,
    /** Stage 4: Passing through golden light with sweeping petals into existing Sunflower Universe */
    sunflowerRevealEntry: 2.1,
  },

  /**
   * Spatial layout of the 3D Galaxy Universe aligned along the -Z entry axis
   * leading directly into the existing Sunflower Universe at [0, 1.98, 6.45].
   */
  galaxy: {
    centerY: 1.98,
    entryZ: 118.0,
    galaxyCenterZ: 24.0,
    sunCoreZ: 14.0,
    spiralStarCountHigh: 5200,
    spiralStarCountBalanced: 2400,
    fieldStarCountHigh: 2600,
    fieldStarCountBalanced: 1200,
    dustCountHigh: 540,
    dustCountBalanced: 260,
    nebulaCloudCountHigh: 26,
    nebulaCloudCountBalanced: 14,
    transitionPetalCount: 16,
  },

  /**
   * Optional user-supplied licensed track (e.g. "/assets/audio/mulaqat.mp3").
   * Set to the local path once you place your licensed audio file in public/assets/audio/.
   * When null, a warm original synthesized sunrise ambient chord plays after user interaction.
   */
  destinationTrackUrl: null as string | null,
} as const;
