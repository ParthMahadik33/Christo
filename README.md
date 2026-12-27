# One Last Mulaqat — Media & Personalization Guide

Everything personal in **One Last Mulaqat** (photos, videos, posters, captions, montage selection, music tracks, personal letter, and final question copy) is separated from the 3D scene and UI code. You can swap in your own media without editing a single component or shader file.

---

## 1. Where to Place Your Personal Files

Drop your files into the prepared folders under `public/`:

```text
public/
  media/
    photos/       # Personal photos (WebP or AVIF recommended)
    videos/       # Personal videos (MP4 / H.264 primary; optional WebM variant)
    posters/      # Video thumbnail posters (WebP or JPEG, one per video)
  audio/
    mulaqat.mp3   # Optional user-supplied licensed soundtrack (journey & field)
    maahi-ve.mp3  # Optional user-supplied licensed soundtrack (memory montage)
```

> **Placeholder safety:** Until you add your real files, leave `src: null` and `status: "placeholder"` in `src/data/memories.ts`. The app automatically renders designed golden-hour placeholders with zero broken icons or `404` requests. In developer mode (`npm run dev` or `?devPreview=1`), placeholder banners are clearly labeled; in production (`npm run build && npm run start`), visitors see calm neutral presentation.

---

## 2. How to Update the Central Media Manifest

Open **[`src/data/memories.ts`](src/data/memories.ts)** — this single typed manifest controls all in-world video stations, Polaroid keepsakes, captions, 3D positions, montage inclusion, and soundtrack paths.

### Adding or Swapping a Video Memory

Edit an entry in `VIDEO_MEMORIES` (or add a new one with a unique `id` and `stationId`):

```ts
{
  id: "video-memory-01",
  type: "video",
  title: "Rainy Coffee Evening",
  caption: "Your short personal sentence for this moment.",
  src: "/media/videos/memory-01.mp4",          // H.264 MP4 (universal iOS/Android)
  srcWebm: "/media/videos/memory-01.webm",     // Optional WebM variant (or null)
  poster: "/media/posters/memory-01.webp",     // Thumbnail shown before playback
  stationId: "clearing-station-01",
  position: [1.55, 1.56, -10.5],               // [x, heightAboveTerrain, z]
  rotation: [0, -0.34, 0],
  scale: 0.88,
  sortOrder: 1,
  status: "ready",                             // Flip from "placeholder" -> "ready"
  montage: true,                               // true = include in montage, false = omit
  // ...clearingView & focusView camera poses
}
```

### Adding or Swapping a Polaroid Photo Memory

Edit an entry in `PHOTO_MEMORIES`:

```ts
{
  id: "photo-memory-01",
  type: "photo",
  title: "Sunlit Walk",
  caption: "Short caption printed in the Polaroid border.",
  src: "/media/photos/photo-01.webp",
  responsiveSrcSet: "/media/photos/photo-01-800.webp 800w, /media/photos/photo-01-1400.webp 1400w", // Optional
  stationId: "polaroid-anchor-01",
  clearingIndex: 0,                            // Which clearing (0..3) this Polaroid hangs in
  position: [0.42, 1.04, -8.75],
  rotation: [0.02, -0.14, 0.055],
  scale: 0.9,
  sortOrder: 1,
  status: "ready",                             // Flip from "placeholder" -> "ready"
  montage: true,                               // Control montage inclusion per photo
  // ...focusView
}
```

### Adding Licensed Background Music

Place your licensed `.mp3` files in `public/audio/` and update `AUDIO_TRACK_CONFIG` in `src/data/memories.ts`:

```ts
export const AUDIO_TRACK_CONFIG = {
  mulaqat: "/audio/mulaqat.mp3",
  maahiVe: "/audio/maahi-ve.mp3",
} as const;
```

Leave either value `null` if you prefer the built-in gentle ambient synth fallback.

---

## 3. Personalizing the Letter & Final Question

- **Personal Letter:** Edit **[`src/data/letter.ts`](src/data/letter.ts)** (`greeting`, `paragraphs`, `signature`, `envelopeLabel`).
- **Final Question & Optional Contact Link:** Edit **[`src/data/finalQuestion.ts`](src/data/finalQuestion.ts)**. On the `"talk"` response, you may optionally set `optionalLink.href` to your own `mailto:` or messaging URL; leave it `null` to keep the response link-free.

---

## 4. Media Optimization Guidelines (Mobile-First)

To keep mobile loading fast and WebGL smooth on iPhone Safari and Android Chrome:

- **Photos:** Export as **WebP** or **AVIF** (`quality ~80–85`), max dimension `1200–1600px` (`< 250 KB` per photo). Optionally provide an `800w` + `1400w` `responsiveSrcSet`.
- **Videos:** Encode as **MP4 (H.264 / AVC, `yuv420p`, AAC audio, `+faststart` moov atom)** at `720p` (`1280×720` or `1280×800`, `2.5–4 Mbps`, ideally `10–30s` clips). Add a WebM (VP9/AV1) file in `srcWebm` only as an optional progressive enhancement.
- **Posters:** Export a crisp **WebP** or **JPEG** frame (`~960×600`, `< 80 KB`) for every video in `public/media/posters/`.
- **Runtime behavior already built in:**
  - Only the active clearing's Polaroids and video station load media near the camera.
  - Only one video can play at a time; decoded video buffers are explicitly paused and released (`removeAttribute("src"); load()`) when closed, hidden, or out of view.

---

## 5. Privacy, Repository & Hosting Visibility Before Deploying

Before uploading real personal photos, videos, or letters:

1. **Search-Engine Protection (Enabled by Default):** Both [`public/robots.txt`](public/robots.txt) (`Disallow: /`) and `<meta name="robots" content="noindex, nofollow, noimageindex">` in [`src/app/layout.tsx`](src/app/layout.tsx) are configured by default so search engines do not index the site or its media.
2. **Git Repository Visibility:** Do **not** commit personal photos, videos, or private letter copy to a **public** GitHub repository — switch the repository to **Private** first (or keep personal media out of git via `.gitignore` and upload via private deployment storage).
3. **Deployment Access Control:** Any file in `public/` is directly accessible to anyone who knows its URL. When deploying (e.g., Netlify or Vercel), consider enabling **Site Password Protection** or using a private/unlisted custom link so only your intended recipient can view it.
4. **Local-Only Responses:** Choices on the Final Question screen are stored strictly in ephemeral browser memory — no answers are ever sent to a server, stored in cookies/localStorage, or tracked with analytics.

---

## 6. Local Development & Verification

```bash
npm install
npm run dev      # Developer preview (shows explicit placeholder labels)
npm run build
npm run start    # Production build (calm visitor-facing presentation)
```
