export const JOURNEY_CONFIG = {
  /** Exact shot durations (seconds) for the continuous 5-shot can-to-sunflower journey */
  durations: {
    /** Pull-tab mechanical opening completes FIRST before Shot 01 triggers */
    canMechanicalOpen: 2.1,
    /** Shot 01: Camera aligns with & enters the actual opened teardrop aperture */
    shot01EnterCan: 1.5,
    /** Shot 02: Surreal silver & cobalt-blue metallic tunnel entry */
    shot02MetallicTunnel: 1.5,
    /** Shot 03: Accelerated universe travel + silver-blue -> sunflower-gold transformation */
    shot03UniverseTravel: 2.0,
    /** Shot 04: Circular golden portal reveal + 3D sunflower-gold particle burst */
    shot04PortalReveal: 1.5,
    /** Shot 05: Physical exit from tunnel decelerating into existing Sunflower Universe */
    shot05EnterSunflowers: 1.5,
  },

  /**
   * Spatial alignment of the procedural metallic tunnel:
   * Terminates directly behind the existing Sunflower Universe entry camera ([0, 1.98, 6.45])
   * along the exact -Z sightline so the camera physically flies out of the tunnel into the field.
   */
  tunnel: {
    centerY: 1.98,
    radius: 4.35,
    zStart: 54.0,
    zExit: 8.35,
    archCount: 22,
    particleCountHigh: 320,
    particleCountBalanced: 180,
    exitBurstCount: 140,
    streakCount: 36,
  },

  /**
   * Optional user-supplied licensed track (e.g. "/assets/audio/mulaqat.mp3").
   * Set to the local path once you place your licensed audio file in public/assets/audio/.
   * When null, a warm original synthesized sunrise ambient chord plays after user interaction.
   */
  destinationTrackUrl: null as string | null,
} as const;
