export type MemoryMediaStatus = "placeholder" | "ready";
export type MemoryMediaType = "photo" | "video";

/**
 * Canonical base type for every personal memory in the central manifest.
 * Swap personal media later by adding files under `public/media/` and updating `src`,
 * `poster`, `title`, `caption`, `montage`, and `status: "ready"` here only.
 */
export type MemoryAsset = {
  id: string;
  type: MemoryMediaType;
  /** Visitor-facing title (developer preview adds explicit placeholder cues automatically) */
  title: string;
  /** Short personal caption shown beneath the frame or Polaroid */
  caption: string;
  /** Local media path (e.g. "/media/videos/memory-01.mp4" or "/media/photos/photo-01.webp"), or null while placeholder */
  src: string | null;
  /** Optional poster thumbnail path (e.g. "/media/posters/memory-01.webp"); null uses designed placeholder artwork */
  poster?: string | null;
  /** Stable station anchor identifier in the 3D sunflower field */
  stationId: string;
  /** Discovery & playback ordering */
  sortOrder: number;
  /** Keep "placeholder" until real personal media is supplied; flip to "ready" once installed */
  status: MemoryMediaStatus;
  /** Controls whether this memory is included in the Memory Montage (defaults to true) */
  montage?: boolean;
};

export interface StationCameraPose {
  /** Camera position [x, heightAboveTerrain, z] */
  position: readonly [number, number, number];
  /** Look-at target [x, heightAboveTerrain, z] */
  lookAt: readonly [number, number, number];
  fov: number;
}

export interface VideoMemoryEntry extends MemoryAsset {
  type: "video";
  /** Optional WebM progressive variant alongside primary H.264 MP4 `src` */
  srcWebm?: string | null;
  /** World-space anchor [x, elevationAboveTerrain, z] */
  position: readonly [number, number, number];
  /** World-space Euler rotation [x, y, z] in radians */
  rotation: readonly [number, number, number];
  /** Uniform station frame scale */
  scale: number;
  /** Approximate organic clearing radius around this station (world units) */
  clearingRadius: number;
  /** Optional duration hint (seconds) used for placeholder preview scrubbers */
  placeholderDurationSec: number;
  /** Camera vantage when standing in this station's clearing (discovery view) */
  clearingView: {
    portrait: StationCameraPose;
    landscape: StationCameraPose;
  };
  /** Closer camera pose when the visitor taps to open this memory window */
  focusView: {
    portrait: StationCameraPose;
    landscape: StationCameraPose;
  };
}

export interface PhotoMemoryEntry extends MemoryAsset {
  type: "photo";
  /** Optional responsive WebP/AVIF srcset (e.g. "/media/photos/p1-800.webp 800w, /media/photos/p1-1400.webp 1400w") */
  responsiveSrcSet?: string | null;
  /** Built-in designed cream-Polaroid botanical placeholder artwork shown when `src` is null */
  placeholderArtwork?: string;
  /** World-space anchor [x, elevationAboveTerrain, z] */
  position: readonly [number, number, number];
  /** Clearing index (0..VIDEO_MEMORIES.length-1) where this Polaroid is discovered */
  clearingIndex: number;
  /** World-space Euler rotation [x, y, z] in radians */
  rotation: readonly [number, number, number];
  /** Uniform Polaroid keepsake scale */
  scale: number;
  /** Gentle camera focus pose when the visitor taps this Polaroid */
  focusView: {
    portrait: StationCameraPose;
    landscape: StationCameraPose;
  };
}

export type MemoryEntry = VideoMemoryEntry | PhotoMemoryEntry;

/**
 * Configurable soundtrack paths (user supplies licensed local audio files).
 * Place licensed files in `public/audio/mulaqat.mp3` and `public/audio/maahi-ve.mp3`,
 * then replace `null` below with "/audio/mulaqat.mp3" and "/audio/maahi-ve.mp3".
 * Never downloads or scrapes external audio; gracefully falls back to subtle ambient synth.
 */
export const AUDIO_TRACK_CONFIG = {
  /** Sunflower field & journey soundtrack (plays smoothly upon entering the sunflower field) */
  mulaqat: "/audio/mulaqat.mp3" as string | null,
  /** Optional separate Memory Montage soundtrack (null keeps `mulaqat` playing seamlessly) */
  maahiVe: null as string | null,
} as const;

export interface MontageConfig {
  /** Target total montage duration range (seconds), adapting automatically to real memory count */
  targetMinDurationSec: number;
  targetMaxDurationSec: number;
  /** Default focus duration per featured memory (seconds) */
  defaultItemDurationSec: number;
  /** Maximum muted video excerpt duration during montage (seconds) */
  maxVideoExcerptSec: number;
  /** Gentle camera rise/pullback intro duration (seconds) */
  introDurationSec: number;
  /** Calm golden settle & petal outro duration (seconds) */
  outroDurationSec: number;
}

export const MONTAGE_CONFIG: MontageConfig = {
  targetMinDurationSec: 25,
  targetMaxDurationSec: 40,
  defaultItemDurationSec: 4.2,
  maxVideoExcerptSec: 4.5,
  introDurationSec: 3.0,
  outroDurationSec: 3.6,
};

export interface MontageItem {
  entry: MemoryEntry;
  /** True when entry is still a placeholder (used so dev preview shows neutral placeholder cue without faking memories) */
  isPlaceholder: boolean;
  /** Focus duration in seconds for this montage beat */
  durationSec: number;
  /** Subtle composition lane (-1 left, 0 center, +1 right) for calm choreographed parallax */
  lane: -1 | 0 | 1;
  /** Subtle resting tilt in degrees (gentle keepsake feel, never chaotic) */
  tiltDeg: number;
}

/**
 * Central typed manifest for Video Memories living inside the Sunflower Universe.
 *
 * HOW TO ADD YOUR REAL VIDEOS LATER:
 * 1. Place your .mp4 / .webm files in `public/assets/memories/` (and optional .jpg posters).
 * 2. Update `src`, `poster`, `title`, and `caption` below.
 * 3. Change `status` from `"placeholder"` to `"ready"`.
 * No 3D scene or UI component files need to be edited.
 */
export const VIDEO_MEMORIES: readonly VideoMemoryEntry[] = [
  {
    id: "video-memory-01",
    type: "video",
    title: "Memory 01",
    caption: "A little moment I still smile about.",
    src: "/media/videos/memory-01.mp4",
    srcWebm: null,
    poster: "/media/posters/memory-01.webp",
    stationId: "clearing-station-01",
    position: [1.55, 1.56, -10.5],
    rotation: [0, -0.34, 0],
    scale: 0.88,
    sortOrder: 1,
    status: "ready",
    montage: true,
    clearingRadius: 2.55,
    placeholderDurationSec: 10,
    clearingView: {
      portrait: {
        position: [0.32, 1.58, -5.85],
        lookAt: [1.46, 1.54, -10.5],
        fov: 48,
      },
      landscape: {
        position: [-0.15, 1.54, -6.55],
        lookAt: [0.95, 1.54, -10.5],
        fov: 41,
      },
    },
    focusView: {
      portrait: {
        position: [0.58, 1.56, -7.85],
        lookAt: [1.55, 1.56, -10.5],
        fov: 45,
      },
      landscape: {
        position: [0.68, 1.55, -8.15],
        lookAt: [1.55, 1.56, -10.5],
        fov: 39,
      },
    },
  },
  {
    id: "video-memory-02",
    type: "video",
    title: "Memory 02",
    caption: "One of those moments worth keeping.",
    src: "/media/videos/memory-02.mp4",
    srcWebm: null,
    poster: "/media/posters/memory-02.webp",
    stationId: "clearing-station-02",
    position: [-2.15, 1.58, -15.3],
    rotation: [0, 0.36, 0],
    scale: 0.88,
    sortOrder: 2,
    status: "ready",
    montage: true,
    clearingRadius: 2.65,
    placeholderDurationSec: 8,
    clearingView: {
      portrait: {
        position: [-0.62, 1.58, -10.65],
        lookAt: [-2.05, 1.56, -15.3],
        fov: 48,
      },
      landscape: {
        position: [-0.3, 1.54, -11.35],
        lookAt: [-1.5, 1.55, -15.3],
        fov: 41,
      },
    },
    focusView: {
      portrait: {
        position: [-1.15, 1.58, -12.65],
        lookAt: [-2.15, 1.58, -15.3],
        fov: 45,
      },
      landscape: {
        position: [-1.22, 1.56, -12.95],
        lookAt: [-2.15, 1.58, -15.3],
        fov: 39,
      },
    },
  },
  {
    id: "video-memory-03",
    type: "video",
    title: "Memory 03",
    caption: "Warm light lingering where the path bends.",
    src: "/media/videos/memory-03.mp4",
    srcWebm: null,
    poster: "/media/posters/memory-03.webp",
    stationId: "clearing-station-03",
    position: [2.25, 1.58, -20.1],
    rotation: [0, -0.35, 0],
    scale: 0.88,
    sortOrder: 3,
    status: "ready",
    montage: true,
    clearingRadius: 2.65,
    placeholderDurationSec: 6,
    clearingView: {
      portrait: {
        position: [0.72, 1.58, -15.4],
        lookAt: [2.15, 1.56, -20.1],
        fov: 48,
      },
      landscape: {
        position: [0.4, 1.54, -16.1],
        lookAt: [1.6, 1.56, -20.1],
        fov: 41,
      },
    },
    focusView: {
      portrait: {
        position: [1.26, 1.58, -17.45],
        lookAt: [2.25, 1.58, -20.1],
        fov: 45,
      },
      landscape: {
        position: [1.34, 1.56, -17.75],
        lookAt: [2.25, 1.58, -20.1],
        fov: 39,
      },
    },
  },
  {
    id: "video-memory-04",
    type: "video",
    title: "Memory 04",
    caption: "Ordinary afternoons that somehow stayed.",
    src: "/media/videos/memory-04.mp4",
    srcWebm: null,
    poster: "/media/posters/memory-04.webp",
    stationId: "clearing-station-04",
    position: [-1.55, 1.58, -24.7],
    rotation: [0, 0.28, 0],
    scale: 0.88,
    sortOrder: 4,
    status: "ready",
    montage: true,
    clearingRadius: 2.75,
    placeholderDurationSec: 3,
    clearingView: {
      portrait: {
        position: [-0.35, 1.58, -20.0],
        lookAt: [-1.48, 1.56, -24.7],
        fov: 48,
      },
      landscape: {
        position: [-0.1, 1.54, -20.7],
        lookAt: [-1.1, 1.56, -24.7],
        fov: 41,
      },
    },
    focusView: {
      portrait: {
        position: [-0.72, 1.58, -22.05],
        lookAt: [-1.55, 1.58, -24.7],
        fov: 45,
      },
      landscape: {
        position: [-0.78, 1.56, -22.35],
        lookAt: [-1.55, 1.58, -24.7],
        fov: 39,
      },
    },
  },
  {
    id: "video-memory-05",
    type: "video",
    title: "Memory 05",
    caption: "Laughter carried softly through the field.",
    src: "/media/videos/memory-05.mp4",
    srcWebm: null,
    poster: "/media/posters/memory-05.webp",
    stationId: "clearing-station-05",
    position: [0.24, 1.58, -23.85],
    rotation: [0, -0.38, 0],
    scale: 0.88,
    sortOrder: 5,
    status: "ready",
    montage: true,
    clearingRadius: 2.65,
    placeholderDurationSec: 4,
    clearingView: {
      portrait: {
        position: [0.24, 1.58, -20.0],
        lookAt: [0.24, 1.56, -23.85],
        fov: 48,
      },
      landscape: {
        position: [0.24, 1.54, -20.6],
        lookAt: [0.24, 1.56, -23.85],
        fov: 41,
      },
    },
    focusView: {
      portrait: {
        position: [0.24, 1.58, -21.5],
        lookAt: [0.24, 1.58, -23.85],
        fov: 45,
      },
      landscape: {
        position: [0.24, 1.56, -21.8],
        lookAt: [0.24, 1.58, -23.85],
        fov: 39,
      },
    },
  },
  {
    id: "video-memory-06",
    type: "video",
    title: "Memory 06",
    caption: "Still glowing softly at the edge of the field.",
    src: "/media/videos/memory-06.mp4",
    srcWebm: null,
    poster: "/media/posters/memory-06.webp",
    stationId: "clearing-station-06",
    position: [-1.58, 1.58, -26.35],
    rotation: [0, 0.36, 0],
    scale: 0.88,
    sortOrder: 6,
    status: "ready",
    montage: true,
    clearingRadius: 2.65,
    placeholderDurationSec: 15,
    clearingView: {
      portrait: {
        position: [-0.4, 1.58, -22.2],
        lookAt: [-1.58, 1.56, -26.35],
        fov: 48,
      },
      landscape: {
        position: [-0.2, 1.54, -22.8],
        lookAt: [-1.58, 1.56, -26.35],
        fov: 41,
      },
    },
    focusView: {
      portrait: {
        position: [-0.78, 1.58, -23.8],
        lookAt: [-1.58, 1.58, -26.35],
        fov: 45,
      },
      landscape: {
        position: [-0.82, 1.56, -24.1],
        lookAt: [-1.58, 1.58, -26.35],
        fov: 39,
      },
    },
  },
  {
    id: "video-memory-07",
    type: "video",
    title: "Memory 07",
    caption: "A fleeting second worth replaying.",
    src: "/media/videos/memory-07.mp4",
    srcWebm: null,
    poster: "/media/posters/memory-07.webp",
    stationId: "clearing-station-07",
    position: [1.1, 1.58, -28.1],
    rotation: [0, -0.34, 0],
    scale: 0.88,
    sortOrder: 7,
    status: "ready",
    montage: true,
    clearingRadius: 2.65,
    placeholderDurationSec: 6,
    clearingView: {
      portrait: { position: [0.3, 1.58, -24.0], lookAt: [1.1, 1.56, -28.1], fov: 48 },
      landscape: { position: [0.2, 1.54, -24.6], lookAt: [1.1, 1.56, -28.1], fov: 41 },
    },
    focusView: {
      portrait: { position: [0.6, 1.58, -25.6], lookAt: [1.1, 1.58, -28.1], fov: 45 },
      landscape: { position: [0.6, 1.56, -25.9], lookAt: [1.1, 1.58, -28.1], fov: 39 },
    },
  },
  {
    id: "video-memory-08",
    type: "video",
    title: "Memory 08",
    caption: "Moving softly with the afternoon wind.",
    src: "/media/videos/memory-08.mp4",
    srcWebm: null,
    poster: "/media/posters/memory-08.webp",
    stationId: "clearing-station-08",
    position: [-1.2, 1.58, -31.8],
    rotation: [0, 0.34, 0],
    scale: 0.88,
    sortOrder: 8,
    status: "ready",
    montage: false,
    clearingRadius: 2.65,
    placeholderDurationSec: 5,
    clearingView: {
      portrait: { position: [-0.3, 1.58, -27.8], lookAt: [-1.2, 1.56, -31.8], fov: 48 },
      landscape: { position: [-0.2, 1.54, -28.4], lookAt: [-1.2, 1.56, -31.8], fov: 41 },
    },
    focusView: {
      portrait: { position: [-0.6, 1.58, -29.4], lookAt: [-1.2, 1.58, -31.8], fov: 45 },
      landscape: { position: [-0.6, 1.56, -29.7], lookAt: [-1.2, 1.58, -31.8], fov: 39 },
    },
  },
  {
    id: "video-memory-09",
    type: "video",
    title: "Memory 09",
    caption: "Brighter than the whole sunlit meadow.",
    src: "/media/videos/memory-09.mp4",
    srcWebm: null,
    poster: "/media/posters/memory-09.webp",
    stationId: "clearing-station-09",
    position: [1.2, 1.58, -35.4],
    rotation: [0, -0.34, 0],
    scale: 0.88,
    sortOrder: 9,
    status: "ready",
    montage: true,
    clearingRadius: 2.65,
    placeholderDurationSec: 7,
    clearingView: {
      portrait: { position: [0.3, 1.58, -31.4], lookAt: [1.2, 1.56, -35.4], fov: 48 },
      landscape: { position: [0.2, 1.54, -32.0], lookAt: [1.2, 1.56, -35.4], fov: 41 },
    },
    focusView: {
      portrait: { position: [0.6, 1.58, -33.0], lookAt: [1.2, 1.58, -35.4], fov: 45 },
      landscape: { position: [0.6, 1.56, -33.3], lookAt: [1.2, 1.58, -35.4], fov: 39 },
    },
  },
] as const;

/**
 * All 7 personal photo keepsakes wired into the Memory Montage & central manifest.
 */
export const PHOTO_MEMORIES: readonly PhotoMemoryEntry[] = [
  {
    id: "photo-memory-01",
    type: "photo",
    title: "Keepsake 01",
    caption: "Warm light lingering along the meadow edge.",
    src: "/media/photos/photo-01.webp",
    responsiveSrcSet: null,
    placeholderArtwork: "/assets/memories/photo-placeholder-01.svg",
    position: [0.42, 1.04, -8.75],
    stationId: "polaroid-anchor-01",
    clearingIndex: 0,
    rotation: [0.02, -0.14, 0.055],
    scale: 0.9,
    sortOrder: 1,
    status: "ready",
    montage: true,
    focusView: {
      portrait: {
        position: [0.46, 1.32, -6.95],
        lookAt: [0.64, 1.16, -8.85],
        fov: 45,
      },
      landscape: {
        position: [0.42, 1.32, -7.1],
        lookAt: [0.64, 1.16, -8.85],
        fov: 39,
      },
    },
  },
  {
    id: "photo-memory-02",
    type: "photo",
    title: "Keepsake 02",
    caption: "A quiet moment tucked beside the tall blooms.",
    src: "/media/photos/photo-02.webp",
    responsiveSrcSet: null,
    placeholderArtwork: "/assets/memories/photo-placeholder-02.svg",
    position: [2.22, 1.02, -9.35],
    stationId: "polaroid-anchor-02",
    clearingIndex: 0,
    rotation: [0.01, -0.44, -0.05],
    scale: 0.88,
    sortOrder: 2,
    status: "ready",
    montage: true,
    focusView: {
      portrait: {
        position: [1.18, 1.3, -7.35],
        lookAt: [1.94, 1.14, -9.25],
        fov: 45,
      },
      landscape: {
        position: [1.2, 1.3, -7.5],
        lookAt: [1.94, 1.14, -9.25],
        fov: 39,
      },
    },
  },
  {
    id: "photo-memory-03",
    type: "photo",
    title: "Keepsake 03",
    caption: "Soft afternoon breeze turning the petals gold.",
    src: "/media/photos/photo-03.webp",
    responsiveSrcSet: null,
    placeholderArtwork: "/assets/memories/photo-placeholder-03.svg",
    position: [-0.94, 1.04, -13.55],
    stationId: "polaroid-anchor-03",
    clearingIndex: 1,
    rotation: [0.02, 0.2, -0.055],
    scale: 0.9,
    sortOrder: 3,
    status: "ready",
    montage: true,
    focusView: {
      portrait: {
        position: [-0.88, 1.32, -11.75],
        lookAt: [-1.18, 1.16, -13.65],
        fov: 45,
      },
      landscape: {
        position: [-0.86, 1.32, -11.9],
        lookAt: [-1.18, 1.16, -13.65],
        fov: 39,
      },
    },
  },
  {
    id: "photo-memory-04",
    type: "photo",
    title: "Keepsake 04",
    caption: "Stillness held gently along the sunlit bend.",
    src: "/media/photos/photo-04.webp",
    responsiveSrcSet: null,
    placeholderArtwork: "/assets/memories/photo-placeholder-04.svg",
    position: [-2.68, 1.02, -14.15],
    stationId: "polaroid-anchor-04",
    clearingIndex: 1,
    rotation: [0.01, 0.44, 0.05],
    scale: 0.88,
    sortOrder: 4,
    status: "ready",
    montage: true,
    focusView: {
      portrait: {
        position: [-1.62, 1.3, -12.15],
        lookAt: [-2.42, 1.14, -14.05],
        fov: 45,
      },
      landscape: {
        position: [-1.65, 1.3, -12.3],
        lookAt: [-2.42, 1.14, -14.05],
        fov: 39,
      },
    },
  },
  {
    id: "photo-memory-05",
    type: "photo",
    title: "Keepsake 05",
    caption: "Golden hour settling across the inner field.",
    src: "/media/photos/photo-05.webp",
    responsiveSrcSet: null,
    placeholderArtwork: "/assets/memories/photo-placeholder-05.svg",
    position: [1.22, 1.12, -18.4],
    stationId: "polaroid-anchor-05",
    clearingIndex: 2,
    rotation: [0.02, -0.22, 0.05],
    scale: 0.96,
    sortOrder: 5,
    status: "ready",
    montage: true,
    focusView: {
      portrait: {
        position: [0.96, 1.32, -16.5],
        lookAt: [1.22, 1.16, -18.4],
        fov: 45,
      },
      landscape: {
        position: [0.94, 1.32, -16.65],
        lookAt: [1.22, 1.16, -18.4],
        fov: 39,
      },
    },
  },
  {
    id: "photo-memory-06",
    type: "photo",
    title: "Keepsake 06",
    caption: "Where the meadow opens toward the warm sky.",
    src: "/media/photos/photo-06.webp",
    responsiveSrcSet: null,
    placeholderArtwork: "/assets/memories/photo-placeholder-06.svg",
    position: [-0.72, 1.12, -23.0],
    stationId: "polaroid-anchor-06",
    clearingIndex: 3,
    rotation: [0.02, 0.18, -0.05],
    scale: 0.96,
    sortOrder: 6,
    status: "ready",
    montage: true,
    focusView: {
      portrait: {
        position: [-0.54, 1.32, -21.1],
        lookAt: [-0.72, 1.16, -23.0],
        fov: 45,
      },
      landscape: {
        position: [-0.52, 1.32, -21.25],
        lookAt: [-0.72, 1.16, -23.0],
        fov: 39,
      },
    },
  },
  {
    id: "photo-memory-07",
    type: "photo",
    title: "Keepsake 07",
    caption: "A favorite memory carried all the way here.",
    src: "/media/photos/photo-07.webp",
    responsiveSrcSet: null,
    placeholderArtwork: "/assets/memories/photo-placeholder-01.svg",
    position: [1.02, 1.12, -24.8],
    stationId: "polaroid-anchor-07",
    clearingIndex: 3,
    rotation: [0.02, -0.2, 0.04],
    scale: 0.94,
    sortOrder: 7,
    status: "ready",
    montage: true,
    focusView: {
      portrait: {
        position: [0.76, 1.32, -22.8],
        lookAt: [1.02, 1.16, -24.8],
        fov: 45,
      },
      landscape: {
        position: [0.74, 1.32, -23.0],
        lookAt: [1.02, 1.16, -24.8],
        fov: 39,
      },
    },
  },
  ...[
    { n: 8, caption: "Sunlight caught in a familiar smile.", montage: true },
    { n: 9, caption: "A quiet keepsake blooming in the breeze.", montage: true },
    { n: 10, caption: "Easy laughter on an ordinary day.", montage: false },
    { n: 11, caption: "Warm colors held gently in memory.", montage: true },
    { n: 12, caption: "Little details I never want to forget.", montage: false },
    { n: 13, caption: "Shared warmth along the winding path.", montage: true },
    { n: 14, caption: "A moment that still feels like golden hour.", montage: false },
    { n: 15, caption: "Quiet joy tucked near the horizon.", montage: true },
    { n: 16, caption: "One last bloom before the clearing.", montage: true },
  ].map(({ n, caption, montage }) => {
    const pad = String(n).padStart(2, "0");
    return {
      id: `photo-memory-${pad}`,
      type: "photo" as const,
      title: `Keepsake ${pad}`,
      caption,
      src: `/media/photos/photo-${pad}.webp`,
      responsiveSrcSet: null,
      placeholderArtwork: "/assets/memories/photo-placeholder-01.svg",
      position: [n % 2 === 0 ? 1.1 : -1.1, 1.12, -25.0 - (n - 7) * 1.2] as const,
      stationId: `polaroid-anchor-${pad}`,
      clearingIndex: 3,
      rotation: [0.02, n % 2 === 0 ? -0.22 : 0.22, n % 2 === 0 ? 0.04 : -0.04] as const,
      scale: 0.94,
      sortOrder: n,
      status: "ready" as const,
      montage,
      focusView: {
        portrait: {
          position: [0.0, 1.32, -23.0 - (n - 7) * 1.2] as const,
          lookAt: [n % 2 === 0 ? 1.1 : -1.1, 1.16, -25.0 - (n - 7) * 1.2] as const,
          fov: 45,
        },
        landscape: {
          position: [0.0, 1.32, -23.2 - (n - 7) * 1.2] as const,
          lookAt: [n % 2 === 0 ? 1.1 : -1.1, 1.16, -25.0 - (n - 7) * 1.2] as const,
          fov: 39,
        },
      },
    };
  }),
] as const;

export const ALL_MEMORIES: readonly MemoryEntry[] = [
  ...VIDEO_MEMORIES,
  ...PHOTO_MEMORIES,
];

export function getSortedVideoMemories(): VideoMemoryEntry[] {
  return [...VIDEO_MEMORIES].sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getSortedPhotoMemories(): PhotoMemoryEntry[] {
  return [...PHOTO_MEMORIES].sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getVideoMemoryById(id: string | null): VideoMemoryEntry | null {
  if (!id) return null;
  return VIDEO_MEMORIES.find((m) => m.id === id) ?? null;
}

export function getPhotoMemoryById(id: string | null): PhotoMemoryEntry | null {
  if (!id) return null;
  return PHOTO_MEMORIES.find((m) => m.id === id) ?? null;
}

export function getPhotosForClearing(clearingIndex: number): PhotoMemoryEntry[] {
  return PHOTO_MEMORIES.filter((p) => p.clearingIndex === clearingIndex);
}

const BUILTIN_VIDEO_POSTERS = [
  "/assets/memories/video-placeholder-01.svg",
  "/assets/memories/video-placeholder-02.svg",
  "/assets/memories/video-placeholder-03.svg",
  "/assets/memories/video-placeholder-04.svg",
] as const;

const BUILTIN_PHOTO_PLACEHOLDERS = [
  "/assets/memories/photo-placeholder-01.svg",
  "/assets/memories/photo-placeholder-02.svg",
  "/assets/memories/photo-placeholder-03.svg",
  "/assets/memories/photo-placeholder-04.svg",
  "/assets/memories/photo-placeholder-05.svg",
  "/assets/memories/photo-placeholder-06.svg",
] as const;

/** Safe poster resolver: never returns null or a broken path even if `poster` is omitted */
export function resolveVideoPoster(entry: VideoMemoryEntry): string {
  if (entry.poster) return entry.poster;
  const idx = Math.max(0, entry.sortOrder - 1) % BUILTIN_VIDEO_POSTERS.length;
  return BUILTIN_VIDEO_POSTERS[idx];
}

/** Safe photo placeholder resolver: never returns null even for newly added manifest entries */
export function resolvePhotoPlaceholder(entry: PhotoMemoryEntry): string {
  if (entry.placeholderArtwork) return entry.placeholderArtwork;
  const idx = Math.max(0, entry.sortOrder - 1) % BUILTIN_PHOTO_PLACEHOLDERS.length;
  return BUILTIN_PHOTO_PLACEHOLDERS[idx];
}

/**
 * Selects and choreographs the Memory Montage sequence directly from the central manifest.
 * - Respects each entry's `montage !== false` flag right from the manifest.
 * - Uses ONLY entries marked `status === "ready"` (with non-null `src`) once real media exists.
 * - When no real media is marked ready yet, builds a balanced placeholder sequence from
 *   entries opted into `montage !== false` without fabricating personal memories.
 * - Automatically adapts timing to the number of supplied memories without repetitive padding.
 */
export function getMontageSequence(): {
  items: MontageItem[];
  totalDurationSec: number;
  usesPlaceholders: boolean;
} {
  const montageEligibleVideos = VIDEO_MEMORIES.filter(
    (v) => v.montage !== false
  ).sort((a, b) => a.sortOrder - b.sortOrder);
  const montageEligiblePhotos = PHOTO_MEMORIES.filter(
    (p) => p.montage !== false
  ).sort((a, b) => a.sortOrder - b.sortOrder);

  const readyVideos = montageEligibleVideos.filter(
    (v) => v.status === "ready" && Boolean(v.src)
  );
  const readyPhotos = montageEligiblePhotos.filter(
    (p) => p.status === "ready" && Boolean(p.src)
  );

  const hasRealMedia = readyVideos.length > 0 || readyPhotos.length > 0;
  const usesPlaceholders = !hasRealMedia;

  const sourceVideos: readonly VideoMemoryEntry[] = hasRealMedia
    ? readyVideos
    : montageEligibleVideos;
  const sourcePhotos: readonly PhotoMemoryEntry[] = hasRealMedia
    ? readyPhotos
    : montageEligiblePhotos;

  // Interleave photos and videos harmoniously (e.g. Photo -> Video -> Photo -> Photo -> Video -> ...)
  const ordered: MemoryEntry[] = [];
  let pIdx = 0;
  let vIdx = 0;
  while (pIdx < sourcePhotos.length || vIdx < sourceVideos.length) {
    if (pIdx < sourcePhotos.length) {
      ordered.push(sourcePhotos[pIdx++]);
    }
    if (vIdx < sourceVideos.length) {
      ordered.push(sourceVideos[vIdx++]);
    }
    if (pIdx < sourcePhotos.length && sourcePhotos.length > sourceVideos.length) {
      ordered.push(sourcePhotos[pIdx++]);
    }
  }

  const count = Math.max(1, ordered.length);
  const overhead = MONTAGE_CONFIG.introDurationSec + MONTAGE_CONFIG.outroDurationSec;
  // Adapt per-item pacing cleanly: keep natural 3.4s..5.2s per item without padding short sets
  const idealTotal = overhead + count * MONTAGE_CONFIG.defaultItemDurationSec;
  const clampedTotal = Math.min(MONTAGE_CONFIG.targetMaxDurationSec, idealTotal);
  const perItemSec = Math.max(
    3.0,
    Math.min(5.2, (clampedTotal - overhead) / count)
  );
  const totalDurationSec = Number((overhead + perItemSec * count).toFixed(2));

  const lanes: readonly (-1 | 0 | 1)[] = [0, -1, 1, 0, 1, -1, 0];
  const tilts: readonly number[] = [-1.6, 1.4, -1.2, 1.8, -1.5, 1.2, 0];

  const items: MontageItem[] = ordered.map((entry, i) => ({
    entry,
    isPlaceholder: entry.status !== "ready" || !entry.src,
    durationSec: Number(perItemSec.toFixed(2)),
    lane: lanes[i % lanes.length],
    tiltDeg: entry.type === "photo" ? tilts[i % tilts.length] : 0,
  }));

  return { items, totalDurationSec, usesPlaceholders };
}

/**
 * Returns true only in developer preview (`NODE_ENV !== "production"` or `?devPreview=1`),
 * ensuring developer placeholder labels never leak into the final visitor experience.
 */
export function isDeveloperPreview(): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  if (typeof window !== "undefined") {
    return new URLSearchParams(window.location.search).get("devPreview") === "1";
  }
  return false;
}
