/**
 * Central typed manifest for Memory Sunflowers growing naturally inside the
 * existing Sunflower Universe.
 *
 * All 6 personal videos and featured personal photos are wired directly here
 * (using mobile-optimized +faststart MP4s, auto-extracted WebP posters, and
 * EXIF-oriented WebP photos). Edit captions or focalPoint here without touching scene code.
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
  /** Scale relative to normal sunflowers (slightly larger for memory blooms, still same species) */
  scale?: number;
  /** Cover-crop focal point in [0..1] UV space so faces/key subjects stay centered in the circular disk */
  focalPoint?: { x: number; y: number };
  /** Toggle individual memory flowers on/off without touching scene code */
  enabled: boolean;
  /** False once real personal media is wired */
  isPlaceholder?: boolean;
};

/**
 * 8 Memory Sunflowers (all 6 personal looping videos + 2 personal photos) staggered
 * organically at varied depths, sides, heights, and angles along the curved walking
 * route through the existing sunflower field (`z` from `-8.6` to `-26.4`).
 */
export const memories: MemoryItem[] = [
  {
    id: "memory-video-01",
    type: "video",
    src: "/media/videos/memory-01.mp4",
    poster: "/media/posters/memory-01.webp",
    caption: "A little moment I still smile about.",
    position: [1.94, 0, -8.65],
    rotation: [0.02, -0.38, -0.02],
    scale: 1.28,
    focalPoint: { x: 0.5, y: 0.53 },
    enabled: true,
    isPlaceholder: false,
  },
  {
    id: "memory-video-02",
    type: "video",
    src: "/media/videos/memory-02.mp4",
    poster: "/media/posters/memory-02.webp",
    caption: "One of those moments worth keeping.",
    position: [-0.26, 0, -11.2],
    rotation: [0.03, 0.42, 0.02],
    scale: 1.32,
    focalPoint: { x: 0.5, y: 0.54 },
    enabled: true,
    isPlaceholder: false,
  },
  {
    id: "memory-photo-01",
    type: "photo",
    src: "/media/photos/photo-01.webp",
    poster: "/media/photos/photo-01.webp",
    caption: "A quiet frame tucked among the tall petals.",
    position: [1.82, 0, -13.75],
    rotation: [0.02, -0.4, -0.02],
    scale: 1.24,
    focalPoint: { x: 0.5, y: 0.54 },
    enabled: true,
    isPlaceholder: false,
  },
  {
    id: "memory-video-03",
    type: "video",
    src: "/media/videos/memory-03.mp4",
    poster: "/media/posters/memory-03.webp",
    caption: "Warm light lingering where the path bends.",
    position: [-1.42, 0, -16.3],
    rotation: [0.02, 0.42, 0.02],
    scale: 1.28,
    focalPoint: { x: 0.5, y: 0.53 },
    enabled: true,
    isPlaceholder: false,
  },
  {
    id: "memory-video-04",
    type: "video",
    src: "/media/videos/memory-04.mp4",
    poster: "/media/posters/memory-04.webp",
    caption: "Ordinary afternoons that somehow stayed.",
    position: [0.58, 0, -18.85],
    rotation: [0.03, -0.4, -0.02],
    scale: 1.3,
    focalPoint: { x: 0.5, y: 0.54 },
    enabled: true,
    isPlaceholder: false,
  },
  {
    id: "memory-photo-02",
    type: "photo",
    src: "/media/photos/photo-02.webp",
    poster: "/media/photos/photo-02.webp",
    caption: "A little stillness held in golden light.",
    position: [-2.05, 0, -21.35],
    rotation: [0.02, 0.42, 0.02],
    scale: 1.26,
    focalPoint: { x: 0.5, y: 0.58 },
    enabled: true,
    isPlaceholder: false,
  },
  {
    id: "memory-video-05",
    type: "video",
    src: "/media/videos/memory-05.mp4",
    poster: "/media/posters/memory-05.webp",
    caption: "Laughter carried softly through the field.",
    position: [0.24, 0, -23.85],
    rotation: [0.02, -0.38, -0.02],
    scale: 1.3,
    focalPoint: { x: 0.5, y: 0.54 },
    enabled: true,
    isPlaceholder: false,
  },
  {
    id: "memory-video-06",
    type: "video",
    src: "/media/videos/memory-06.mp4",
    poster: "/media/posters/memory-06.webp",
    caption: "Still glowing softly at the edge of the field.",
    position: [-1.58, 0, -26.35],
    rotation: [0.02, 0.36, 0.02],
    scale: 1.34,
    focalPoint: { x: 0.5, y: 0.56 },
    enabled: true,
    isPlaceholder: false,
  },
];

export function getEnabledMemoryFlowers(): MemoryItem[] {
  return memories.filter((item) => item.enabled);
}

export function getMemoryFlowerById(id: string | null): MemoryItem | null {
  if (!id) return null;
  return memories.find((item) => item.enabled && item.id === id) ?? null;
}

/**
 * Shared winding walking path through the memory sunflower field (`u` in [0, 1]).
 * Starts seamlessly at the exact entry-clearing settle point `(0, -5.85)` and winds
 * gracefully past every Memory Sunflower out to `z = -27.2`.
 */
export const MEMORY_WALK_PATH = {
  startZ: -5.85,
  endZ: -27.2,
  curveAmplitudeX: 1.05,
  /** Slow, calm human strolling speed (~30s full walk if uninterrupted; pauses on flower tap) */
  walkDurationSec: 30.0,
  /** Max simultaneously decoding HTML5 videos to protect mobile GPU/RAM */
  maxActiveVideosHigh: 4,
  maxActiveVideosBalanced: 2,
  /** Activation distance threshold in world units */
  lazyLoadDistance: 15.5,
} as const;

export function getMemoryWalkX(z: number): number {
  const span = MEMORY_WALK_PATH.startZ - MEMORY_WALK_PATH.endZ;
  const u = Math.max(0, Math.min(1, (MEMORY_WALK_PATH.startZ - z) / span));
  // Smooth C1 start at u = 0 (x = 0) curving gracefully through the memory flowers
  return Math.sin(u * Math.PI * 2.0) * MEMORY_WALK_PATH.curveAmplitudeX;
}
