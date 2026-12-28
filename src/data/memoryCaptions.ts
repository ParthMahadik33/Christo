/**
 * Editable ordered manifest of personal subtitles for the "Reliving these moments"
 * memory sequence.
 *
 * Each entry maps one-to-one to an existing media item in `src/data/memories.ts`
 * in its exact intended display order (1 through 20), preserving exact spelling,
 * Hinglish, nicknames, and emojis verbatim.
 */

export interface MemorySubtitleMapping {
  /** 1-based sequence number in "Reliving these moments" */
  order: number;
  /** Exact ID in `VIDEO_MEMORIES` or `PHOTO_MEMORIES` */
  memoryId: string;
  /** Media treatment type */
  type: "photo" | "video";
  /** Exact runtime asset path under `public/` */
  mediaPath: string;
  /** Exact personal caption supplied by the owner (verbatim) */
  caption: string;
}

export const RELIVING_MOMENTS_CAPTIONS: readonly MemorySubtitleMapping[] = [
  {
    order: 1,
    memoryId: "photo-memory-01",
    type: "photo",
    mediaPath: "/media/photos/photo-01.webp",
    caption: "Moment when Diwali felt a little More special to me",
  },
  {
    order: 2,
    memoryId: "video-memory-01",
    type: "video",
    mediaPath: "/media/videos/memory-01.mp4",
    caption: "Humari Car ki bakchodiya and you filling my phone's storage",
  },
  {
    order: 3,
    memoryId: "photo-memory-02",
    type: "photo",
    mediaPath: "/media/photos/photo-02.webp",
    caption:
      "The day I never gave up when everyone was laughing at me to get you Dingli 🥺",
  },
  {
    order: 4,
    memoryId: "photo-memory-03",
    type: "photo",
    mediaPath: "/media/photos/photo-03.webp",
    caption: "Imagica toh bahana tha, bas aapke saath waqt bitana tha",
  },
  {
    order: 5,
    memoryId: "video-memory-02",
    type: "video",
    mediaPath: "/media/videos/memory-02.mp4",
    caption: "Random day in Quad and Seking Dhoop",
  },
  {
    order: 6,
    memoryId: "photo-memory-04",
    type: "photo",
    mediaPath: "/media/photos/photo-04.webp",
    caption: "Ganu day 5, and sorry we didnt go mount mary yet 🙏🥺",
  },
  {
    order: 7,
    memoryId: "photo-memory-05",
    type: "photo",
    mediaPath: "/media/photos/photo-05.webp",
    caption: "Baddie and Badda",
  },
  {
    order: 8,
    memoryId: "video-memory-03",
    type: "video",
    mediaPath: "/media/videos/memory-03.mp4",
    caption:
      "Were fighting tho but wudnt stop looking at you or try to know what ur doing",
  },
  {
    order: 9,
    memoryId: "photo-memory-06",
    type: "photo",
    mediaPath: "/media/photos/photo-06.webp",
    caption: "I wud rate this as my Best Cl Meet lyk yk 😭",
  },
  {
    order: 10,
    memoryId: "photo-memory-07",
    type: "photo",
    mediaPath: "/media/photos/photo-07.webp",
    caption: "Just Gorgeous and flabbergasting you know 🤣",
  },
  {
    order: 11,
    memoryId: "video-memory-04",
    type: "video",
    mediaPath: "/media/videos/memory-04.mp4",
    caption: "Ahhh Hope was the time man 🥺",
  },
  {
    order: 12,
    memoryId: "photo-memory-08",
    type: "photo",
    mediaPath: "/media/photos/photo-08.webp",
    caption: "Wud do anything to take you out there again 🥺",
  },
  {
    order: 13,
    memoryId: "photo-memory-09",
    type: "photo",
    mediaPath: "/media/photos/photo-09.webp",
    caption: "Height check kar re the (I m still an inch taller)",
  },
  {
    order: 14,
    memoryId: "video-memory-05",
    type: "video",
    mediaPath: "/media/videos/memory-05.mp4",
    caption: "Kissy back?",
  },
  {
    order: 15,
    memoryId: "photo-memory-11",
    type: "photo",
    mediaPath: "/media/photos/photo-11.webp",
    caption: "My Ek Kudi ❤️",
  },
  {
    order: 16,
    memoryId: "photo-memory-13",
    type: "photo",
    mediaPath: "/media/photos/photo-13.webp",
    caption: "Waiting for maggie pose? 🤣",
  },
  {
    order: 17,
    memoryId: "photo-memory-15",
    type: "photo",
    mediaPath: "/media/photos/photo-15.webp",
    caption: "I had your make up on if u remember 😚",
  },
  {
    order: 18,
    memoryId: "photo-memory-16",
    type: "photo",
    mediaPath: "/media/photos/photo-16.webp",
    caption: "I wish if secrets were a thing then 🤣",
  },
  {
    order: 19,
    memoryId: "video-memory-07",
    type: "video",
    mediaPath: "/media/videos/memory-07.mp4",
    caption: "Love you laish ❤️",
  },
  {
    order: 20,
    memoryId: "video-memory-09",
    type: "video",
    mediaPath: "/media/videos/memory-09.mp4",
    caption: "Sorry mishti but your sister ate it",
  },
];

export const MEMORY_CAPTION_BY_ID: Readonly<Record<string, string>> =
  Object.fromEntries(
    RELIVING_MOMENTS_CAPTIONS.map((item) => [item.memoryId, item.caption])
  );
