/**
 * Deterministic rolling meadow terrain elevation.
 * Shared across MeadowTerrain, GrassUndergrowth, SunflowerHero, and SunflowerField
 * so every stem and grass tuft is grounded naturally with zero floating bases.
 */
export function getTerrainHeight(x: number, z: number): number {
  // Gentle valley near camera (z > 0), softly rising rolling hills in the mid/far distance
  const distBack = Math.max(0, 4.5 - z);

  // Broad organic hills (avoiding repetitive grid-like sine stripes)
  const hillA = Math.sin(x * 0.085 + 0.4) * Math.cos(z * 0.065 - 0.3) * 0.62;
  const hillB = Math.sin(x * 0.19 - z * 0.11 + 1.2) * 0.26;
  const microUndulation = Math.sin(x * 0.48 + z * 0.42) * 0.07;

  // Soft valley dip in center foreground so hero flowers frame the edges nicely
  const centerValley = Math.exp(-((x * 0.16) ** 2)) * Math.exp(-(((z - 1.5) * 0.14) ** 2)) * -0.28;

  // Gentle rise toward the distant horizon so the meadow sweeps up romantically
  const distantRise = Math.min(2.6, Math.pow(distBack * 0.036, 1.55) * 1.45);

  // Subtle flank rise on left/right in the distance to cradle the horizon softly
  const flankRise = Math.min(1.5, Math.abs(x) * 0.025 * Math.min(1, distBack / 28));

  return hillA * Math.min(1, distBack / 10) + hillB + microUndulation + centerValley + distantRise + flankRise;
}

/** Deterministic PRNG (Mulberry32) so flower layouts never jitter or jump across reloads */
export function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return function next(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
