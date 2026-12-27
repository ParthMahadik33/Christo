/**
 * Central typed manifest for Memory Sunflowers growing naturally inside the
 * existing Sunflower Universe.
 *
 * HOW TO REPLACE PLACEHOLDERS WITH REAL PERSONAL VIDEOS / PHOTOS LATER:
 * 1. Drop your personal H.264 MP4/WebM clips or WebP photos into `public/media/`
 *    (or replace files inside `public/media/placeholders/`).
 * 2. Update `src`, `poster`, `caption`, and optional `focalPoint` (`{ x, y }` in 0..1) below.
 * 3. No 3D shader, geometry, or scene code needs to be edited.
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
  /** True while pointing at generated placeholder loops/posters; set false when real personal media is added */
  isPlaceholder?: boolean;
};

/**
 * 6 Memory Sunflowers (5 looping videos + 1 still photo) scattered organically at
 * varied depths, sides, heights, and angles along the curved walking route through
 * the existing sunflower field (`z` from `-8.85` to `-25.7`).
 */
export const memories: MemoryItem[] = [
  {
    id: "memory-video-01",
    type: "video",
    src: "/media/placeholders/memory-video-01.mp4",
    poster: "/media/placeholders/memory-video-01-poster.webp",
    caption: "A little moment I still smile about.",
    position: [1.96, 0, -8.85],
    rotation: [0.02, -0.38, -0.02],
    scale: 1.28,
    focalPoint: { x: 0.5, y: 0.5 },
    enabled: true,
    isPlaceholder: true,
  },
  {
    id: "memory-video-02",
    type: "video",
    src: "/media/placeholders/memory-video-02.mp4",
    poster: "/media/placeholders/memory-video-02-poster.webp",
    caption: "One of those moments worth keeping.",
    position: [-0.22, 0, -12.25],
    rotation: [0.03, 0.42, 0.02],
    scale: 1.32,
    focalPoint: { x: 0.5, y: 0.48 },
    enabled: true,
    isPlaceholder: true,
  },
  {
    id: "memory-video-03",
    type: "video",
    src: "/media/placeholders/memory-video-03.mp4",
    poster: "/media/placeholders/memory-video-03-poster.webp",
    caption: "Warm light lingering where the path bends.",
    position: [1.44, 0, -15.88],
    rotation: [0.02, -0.4, -0.02],
    scale: 1.26,
    focalPoint: { x: 0.5, y: 0.5 },
    enabled: true,
    isPlaceholder: true,
  },
  {
    id: "memory-photo-01",
    type: "photo",
    src: "/media/placeholders/memory-photo-01.webp",
    poster: "/media/placeholders/memory-photo-01.webp",
    caption: "A quiet frame tucked among the tall petals.",
    position: [-1.98, 0, -19.3],
    rotation: [0.02, 0.44, 0.02],
    scale: 1.24,
    focalPoint: { x: 0.5, y: 0.5 },
    enabled: true,
    isPlaceholder: true,
  },
  {
    id: "memory-video-04",
    type: "video",
    src: "/media/placeholders/memory-video-04.mp4",
    poster: "/media/placeholders/memory-video-04-poster.webp",
    caption: "Ordinary afternoons that somehow stayed.",
    position: [0.22, 0, -22.5],
    rotation: [0.03, -0.42, -0.02],
    scale: 1.3,
    focalPoint: { x: 0.5, y: 0.5 },
    enabled: true,
    isPlaceholder: true,
  },
  {
    id: "memory-video-05",
    type: "video",
    src: "/media/placeholders/memory-video-05.mp4",
    poster: "/media/placeholders/memory-video-05-poster.webp",
    caption: "Still glowing softly at the edge of the field.",
    position: [-1.66, 0, -25.7],
    rotation: [0.02, 0.36, 0.02],
    scale: 1.34,
    focalPoint: { x: 0.5, y: 0.5 },
    enabled: true,
    isPlaceholder: true,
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
  /** Slow, calm human strolling speed (~26s full walk if uninterrupted; pauses on flower tap) */
  walkDurationSec: 26.0,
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
