/**
 * Central typed manifest for Memory Sunflowers growing naturally inside the
 * existing Sunflower Universe.
 *
 * All 25 unique personal memories (9 looping videos + 16 photos) are placed
 * directly inside living sunflowers along the meandering walking path —
 * no close-up popups or gallery views; memories live and play solely inside
 * the flowers as you stroll peacefully past them.
 */

export type MemoryItem = {
  id: string;
  type: "video" | "photo";
  src: string;
  /** Optional WebM progressive source alongside primary H.264 MP4 `src` */
  srcWebm?: string;
  poster?: string;
  caption: string;
  /** World [x, yOffsetAboveTerrain, z] inside the existing sunflower field */
  position: [number, number, number];
  /** Optional Euler rotation [x, y, z] in radians */
  rotation?: [number, number, number];
  /** Scale relative to normal sunflowers (generous bloom so media reads clearly while walking) */
  scale?: number;
  /** Cover-crop focal point in [0..1] UV space so faces/key subjects stay centered in the circular disk */
  focalPoint?: { x: number; y: number };
  /** Toggle individual memory flowers on/off without touching scene code */
  enabled: boolean;
  /** False once real personal media is wired */
  isPlaceholder?: boolean;
};

/**
 * Shared winding walking path through the memory sunflower field (`u` in [0, 1]).
 * Starts seamlessly at the exact entry-clearing settle point `(0, -5.85)` and winds
 * peacefully past all 25 living Memory Sunflowers out to `z = -38.4`.
 */
export const MEMORY_WALK_PATH = {
  startZ: -5.85,
  endZ: -38.4,
  curveAmplitudeX: 1.12,
  /** Slow, unhurried human strolling speed (~48s full walk) so every flower is easy to savor */
  walkDurationSec: 48.0,
  /** Max simultaneously decoding HTML5 videos to protect mobile GPU/RAM */
  maxActiveVideosHigh: 4,
  maxActiveVideosBalanced: 3,
  /** Activation distance threshold in world units */
  lazyLoadDistance: 16.5,
} as const;

export function getMemoryWalkX(z: number): number {
  const span = MEMORY_WALK_PATH.startZ - MEMORY_WALK_PATH.endZ;
  const u = Math.max(0, Math.min(1, (MEMORY_WALK_PATH.startZ - z) / span));
  // Smooth C1 start at u = 0 (x = 0) curving gracefully through the field
  return Math.sin(u * Math.PI * 3.0) * MEMORY_WALK_PATH.curveAmplitudeX;
}

interface FlowerSeedSpec {
  id: string;
  type: "video" | "photo";
  src: string;
  poster: string;
  caption: string;
  z: number;
  side: -1 | 1;
  lateralOffset: number;
  scale: number;
  focalY: number;
}

/**
 * 25 unique Memory Sunflowers (9 looping personal videos + 16 personal photos)
 * naturally interwoven along left and right edges of the curved walking path,
 * framed close and generously scaled so every photo & video is vivid right inside its bloom.
 */
const MEMORY_FLOWER_SPECS: readonly FlowerSeedSpec[] = [
  { id: "memory-video-01", type: "video", src: "/media/videos/memory-01.mp4", poster: "/media/posters/memory-01.webp", caption: "A little moment I still smile about.", z: -8.3, side: 1, lateralOffset: 1.14, scale: 1.38, focalY: 0.53 },
  { id: "memory-photo-01", type: "photo", src: "/media/photos/photo-01.webp", poster: "/media/photos/photo-01.webp", caption: "Warm light lingering along the meadow edge.", z: -9.55, side: -1, lateralOffset: 1.12, scale: 1.36, focalY: 0.54 },
  { id: "memory-video-02", type: "video", src: "/media/videos/memory-02.mp4", poster: "/media/posters/memory-02.webp", caption: "One of those moments worth keeping.", z: -10.8, side: 1, lateralOffset: 1.16, scale: 1.42, focalY: 0.54 },
  { id: "memory-photo-02", type: "photo", src: "/media/photos/photo-02.webp", poster: "/media/photos/photo-02.webp", caption: "A quiet moment tucked beside the tall blooms.", z: -12.0, side: -1, lateralOffset: 1.1, scale: 1.38, focalY: 0.58 },
  { id: "memory-photo-03", type: "photo", src: "/media/photos/photo-03.webp", poster: "/media/photos/photo-03.webp", caption: "Soft afternoon breeze turning the petals gold.", z: -13.25, side: 1, lateralOffset: 1.18, scale: 1.36, focalY: 0.57 },
  { id: "memory-video-03", type: "video", src: "/media/videos/memory-03.mp4", poster: "/media/posters/memory-03.webp", caption: "Warm light lingering where the path bends.", z: -14.5, side: -1, lateralOffset: 1.14, scale: 1.42, focalY: 0.53 },
  { id: "memory-photo-04", type: "photo", src: "/media/photos/photo-04.webp", poster: "/media/photos/photo-04.webp", caption: "Stillness held gently along the sunlit bend.", z: -15.75, side: 1, lateralOffset: 1.12, scale: 1.36, focalY: 0.57 },
  { id: "memory-video-04", type: "video", src: "/media/videos/memory-04.mp4", poster: "/media/posters/memory-04.webp", caption: "Ordinary afternoons that somehow stayed.", z: -17.0, side: -1, lateralOffset: 1.16, scale: 1.4, focalY: 0.54 },
  { id: "memory-photo-05", type: "photo", src: "/media/photos/photo-05.webp", poster: "/media/photos/photo-05.webp", caption: "Golden hour settling across the inner field.", z: -18.2, side: 1, lateralOffset: 1.14, scale: 1.38, focalY: 0.57 },
  { id: "memory-photo-06", type: "photo", src: "/media/photos/photo-06.webp", poster: "/media/photos/photo-06.webp", caption: "Where the meadow opens toward the warm sky.", z: -19.45, side: -1, lateralOffset: 1.12, scale: 1.36, focalY: 0.57 },
  { id: "memory-video-05", type: "video", src: "/media/videos/memory-05.mp4", poster: "/media/posters/memory-05.webp", caption: "Laughter carried softly through the field.", z: -20.7, side: 1, lateralOffset: 1.15, scale: 1.42, focalY: 0.54 },
  { id: "memory-photo-07", type: "photo", src: "/media/photos/photo-07.webp", poster: "/media/photos/photo-07.webp", caption: "A favorite memory carried all the way here.", z: -21.95, side: -1, lateralOffset: 1.12, scale: 1.38, focalY: 0.56 },
  { id: "memory-photo-08", type: "photo", src: "/media/photos/photo-08.webp", poster: "/media/photos/photo-08.webp", caption: "Sunlight caught in a familiar smile.", z: -23.15, side: 1, lateralOffset: 1.18, scale: 1.36, focalY: 0.54 },
  { id: "memory-video-06", type: "video", src: "/media/videos/memory-06.mp4", poster: "/media/posters/memory-06.webp", caption: "Still glowing softly at the heart of the field.", z: -24.4, side: -1, lateralOffset: 1.14, scale: 1.44, focalY: 0.56 },
  { id: "memory-photo-09", type: "photo", src: "/media/photos/photo-09.webp", poster: "/media/photos/photo-09.webp", caption: "A quiet keepsake blooming in the breeze.", z: -25.65, side: 1, lateralOffset: 1.12, scale: 1.38, focalY: 0.56 },
  { id: "memory-photo-10", type: "photo", src: "/media/photos/photo-10.webp", poster: "/media/photos/photo-10.webp", caption: "Easy laughter on an ordinary day.", z: -26.85, side: -1, lateralOffset: 1.16, scale: 1.36, focalY: 0.54 },
  { id: "memory-video-07", type: "video", src: "/media/videos/memory-07.mp4", poster: "/media/posters/memory-07.webp", caption: "A fleeting second worth replaying.", z: -28.1, side: 1, lateralOffset: 1.14, scale: 1.42, focalY: 0.56 },
  { id: "memory-photo-11", type: "photo", src: "/media/photos/photo-11.webp", poster: "/media/photos/photo-11.webp", caption: "Warm colors held gently in memory.", z: -29.35, side: -1, lateralOffset: 1.12, scale: 1.38, focalY: 0.56 },
  { id: "memory-photo-12", type: "photo", src: "/media/photos/photo-12.webp", poster: "/media/photos/photo-12.webp", caption: "Little details I never want to forget.", z: -30.55, side: 1, lateralOffset: 1.16, scale: 1.36, focalY: 0.56 },
  { id: "memory-video-08", type: "video", src: "/media/videos/memory-08.mp4", poster: "/media/posters/memory-08.webp", caption: "Moving softly with the afternoon wind.", z: -31.8, side: -1, lateralOffset: 1.14, scale: 1.42, focalY: 0.56 },
  { id: "memory-photo-13", type: "photo", src: "/media/photos/photo-13.webp", poster: "/media/photos/photo-13.webp", caption: "Shared warmth along the winding path.", z: -33.0, side: 1, lateralOffset: 1.12, scale: 1.38, focalY: 0.54 },
  { id: "memory-photo-14", type: "photo", src: "/media/photos/photo-14.webp", poster: "/media/photos/photo-14.webp", caption: "A moment that still feels like golden hour.", z: -34.2, side: -1, lateralOffset: 1.16, scale: 1.36, focalY: 0.54 },
  { id: "memory-video-09", type: "video", src: "/media/videos/memory-09.mp4", poster: "/media/posters/memory-09.webp", caption: "Brighter than the whole sunlit meadow.", z: -35.4, side: 1, lateralOffset: 1.14, scale: 1.44, focalY: 0.56 },
  { id: "memory-photo-15", type: "photo", src: "/media/photos/photo-15.webp", poster: "/media/photos/photo-15.webp", caption: "Quiet joy tucked near the horizon.", z: -36.55, side: -1, lateralOffset: 1.12, scale: 1.38, focalY: 0.54 },
  { id: "memory-photo-16", type: "photo", src: "/media/photos/photo-16.webp", poster: "/media/photos/photo-16.webp", caption: "One last bloom before the clearing.", z: -37.65, side: 1, lateralOffset: 1.14, scale: 1.4, focalY: 0.54 },
];

export const memories: MemoryItem[] = MEMORY_FLOWER_SPECS.map((spec, idx) => {
  const pathX = getMemoryWalkX(spec.z);
  const worldX = Number((pathX + spec.side * spec.lateralOffset).toFixed(3));
  // Face gently inward toward the strolling visitor along the path
  const yaw = spec.side === 1 ? -0.34 - (idx % 3) * 0.03 : 0.34 + (idx % 3) * 0.03;
  const tiltZ = spec.side === 1 ? -0.015 : 0.015;
  return {
    id: spec.id,
    type: spec.type,
    src: spec.src,
    poster: spec.poster,
    caption: spec.caption,
    position: [worldX, 0, spec.z],
    rotation: [0.02, Number(yaw.toFixed(3)), tiltZ],
    scale: spec.scale,
    focalPoint: { x: 0.5, y: spec.focalY },
    enabled: true,
    isPlaceholder: false,
  };
});

export function getEnabledMemoryFlowers(): MemoryItem[] {
  return memories.filter((item) => item.enabled);
}

export function getMemoryFlowerById(id: string | null): MemoryItem | null {
  if (!id) return null;
  return memories.find((item) => item.enabled && item.id === id) ?? null;
}
