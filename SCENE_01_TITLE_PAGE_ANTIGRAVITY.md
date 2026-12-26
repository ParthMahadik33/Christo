# ONE LAST MULAQAT — SCENE 01: THE TITLE PAGE

**Document type:** Scene-specific creative direction + implementation brief + Antigravity execution prompt  
**Priority:** Highest visual quality; mobile-first  
**Status:** Build this scene only. Do not build the can scene yet.

---

## 1. Product intent

Create the opening screen for **One Last Mulaqat**. It should feel like the viewer has quietly stepped into a beautiful, living sunflower field at dawn.

The scene is a full-screen cinematic environment, not a conventional landing page and not a static photograph with a few decorative CSS animations.

The field is alive: individual sunflowers sway naturally in a gentle breeze, distant foliage moves at a different rhythm, light and atmosphere evolve over time, and the sky transitions continuously from day to night. This day-to-night cycle loops seamlessly. The title and one clear **NEXT** button sit elegantly over the scene.

The visitor should understand the screen immediately. There are only two pieces of UI:

1. The title: **One Last Mulaqat**
2. One button: **NEXT →**

Do not add intro paragraphs, menus, music controls, sound toggles, navigation dots, social links, loading percentages, extra calls to action or decorative cards.

**Story sequence:** Scene 01 is the title page. The can-opening experience is Scene 02 and must only begin after the visitor presses NEXT.

## 2. Visual direction

### Overall mood

- Romantic, serene, intimate, cinematic and quietly magical.
- Premium live-action film / high-end nature-commercial quality.
- Warm, soft and natural rather than fantasy-game-like.
- The palette begins in pale peach, warm ivory, soft pink and fresh sunflower gold; it evolves naturally into daylight blue, honeyed golden hour, rose dusk, deep indigo and a restrained starry night.
- The scene should feel emotionally inviting, never gloomy or horror-like.

### Composition

Design for a portrait mobile viewport first (9:16 visual composition), while adapting elegantly to landscape and desktop.

Build the landscape in distinct depth layers:

1. **Foreground:** a few large, detailed sunflower heads and leaves near the lower corners and side edges. They frame the scene, but never cover the title or NEXT button. Very subtle depth-of-field is acceptable; do not blur the whole foreground into an artificial smear.
2. **Midground:** a dense, visually rich field of sunflowers with varied heights, head directions and natural spacing. This is the main visual subject.
3. **Background:** smaller, increasingly dense flowers receding naturally towards a low horizon; distant rolling land or tree silhouettes; a large open sky.
4. **Sky:** enough uncluttered negative space behind the title to preserve legibility throughout the full lighting cycle.

Avoid a flat ground plane, repeated obvious rows, cloned flower placement, perfectly identical flower heads, or an artificial wallpaper appearance. Use natural variation in scale, rotation, colour temperature, height, maturity and spacing.

### Camera

- Start with a gentle, human-scale camera position looking into the field, not a high aerial view.
- Keep the horizon around the middle-to-lower half of the portrait composition so the sky provides title space.
- Use a subtle, nearly imperceptible camera drift / parallax only. No fast orbit, aggressive zoom, handheld shake or forced camera movement.
- The field should feel spacious and extend beyond the visible frame.
- The camera remains calm and mostly fixed during Scene 01. The transition to Scene 02 happens only after NEXT is pressed.

## 3. Title and button design

### Title

Exact text and spelling: **One Last Mulaqat**.

- Use an elegant editorial/script treatment with excellent legibility. Suggested direction: a refined high-contrast serif italic or restrained calligraphic face, not a novelty wedding font.
- Keep the title as real HTML text for crisp rendering and accessibility; do not bake the title into a background image.
- On narrow screens, use a graceful two-line composition if needed: “One Last” / “Mulaqat”. On wider screens it may sit on one line if the visual balance remains strong.
- Centre it horizontally. Position it in the upper-middle / open-sky region, not over dense flower heads.
- Use responsive type sizing with `clamp()` and safe-area-aware spacing.
- The title colour must retain contrast across the day/night cycle. It may softly interpolate between deep warm plum during brighter sky states and warm ivory at night. Use a very restrained shadow or subtle translucent gradient behind the type only if needed; do not place it inside a card.
- A tiny sunflower line-art flourish can accompany the title only if it remains subtle and does not become a third UI element.

### NEXT button

- One button only, positioned below the title with a generous but balanced gap.
- Label: **NEXT** with a small right arrow.
- Refined pill or softly rounded rectangle; warm ivory / translucent cream surface, dark warm-plum text, thin border and a subtle shadow.
- Press state: slight scale-down and a brief soft glow / ripple. No bouncing, pulsing or constant attention-grabbing animation.
- Ensure a minimum 44px touch target, preferably around 48–52px high.
- Keep the button clear of the bottom browser controls and iPhone home indicator; use `env(safe-area-inset-*)`.
- Do not add hover-dependent information. Touch is the primary interaction.

## 4. Day-to-night cycle — key feature

Implement a continuous, deterministic and seamless environmental loop.

**Default cycle duration:** 120 seconds, configurable from one central scene configuration value. Do not restart the cycle on component re-render. It should continue smoothly while the user remains on the title page.

Suggested phase progression:

| Approx. cycle time | Environment | Visual treatment |
|---|---|---|
| 0–15 sec | Dawn / early morning | Pale peach and blush horizon, soft warm sunlight, long gentle shadows, fresh atmosphere |
| 15–38 sec | Morning into daylight | Sky brightens towards soft blue, sun rises, field becomes naturally brighter, shadows shorten |
| 38–57 sec | Afternoon | Clear warm daylight, natural greens and sunflower yellows, softer shorter shadows |
| 57–78 sec | Golden hour | Sun lowers, rich honey-gold rim light, warm highlights across flower heads |
| 78–94 sec | Sunset | Peach, rose and amber horizon, sun approaches the horizon and disappears naturally |
| 94–110 sec | Blue hour into night | Sky transitions into lavender and deep indigo, first stars appear gradually, field becomes softly moonlit |
| 110–120 sec | Late night into pre-dawn | Gentle moonlight and sparse stars blend back into the initial dawn palette without a visible jump |

Important: tune the keyframes so the final state and first state match in colour, lighting, sun/moon state and cloud position. No visible hard cut, flash, sudden colour reset or lighting pop at the loop boundary.

### Environmental elements to animate

- Sky gradient / atmospheric scattering changes smoothly over the cycle.
- Sun moves along a believable arc and changes apparent brightness, warmth and elevation.
- Directional sunlight, ambient illumination and shadow softness evolve consistently with the sky.
- Clouds drift very slowly and smoothly. Their pattern must also loop or be generated in a way that does not visibly jump at reset.
- At night, introduce a restrained moon and a small number of subtle stars. Do not turn the sky into a dense galaxy.
- Optional fireflies may appear only at night, very subtly and mainly in the field; they should not compete with the title.
- Optional tiny pollen / dust motes in warm light; keep particle density low.
- No random one-off events that make the loop impossible to repeat cleanly.

## 5. Sunflower quality and motion

The sunflower field is the hero of the scene. It must not look like low-poly game foliage or a repeated asset grid.

### Flower model quality

Use detailed, naturalistic sunflower geometry or a carefully selected high-quality 3D asset with a verified licence.

Each visible close / mid-range flower should have:
- A believable central seed disk with fine radial / seed detail.
- Individually shaped petals with slight curvature, taper and natural variation.
- Subtle variation in petal length, angle, overlap and hue.
- A stem and leaves with natural shape and thickness.
- PBR materials with believable roughness, subtle subsurface-style warmth where practical, and realistic response to changing light.

Do not use a flat circular texture with yellow triangles as the primary visible flower. Do not use a single billboard image for close foreground flowers.

### Natural motion

- Flowers sway gently in a shared breeze, but never in perfect synchrony.
- Each flower has a stable per-instance phase offset, amplitude and frequency variation.
- The stem bends subtly; the head follows with a delayed, softer rotation. Leaves respond with slightly different timing.
- A very light wind-wave can travel across the field, creating depth and continuity.
- Keep the movement calm: roughly a few degrees of head movement, with smaller stem/leaf movement. Avoid exaggerated oscillation.
- Avoid random jitter. The motion should feel organic, continuous and soothing.

### Density and level of detail

Use a tiered strategy:
- **Foreground flowers:** individually modelled, highest detail, a small carefully composed set.
- **Midground flowers:** shared geometry/materials with instancing where possible; sufficient detail to read as real flowers.
- **Far field:** dense instanced clusters / simplified models that read well at distance.

Use `InstancedMesh` or an equivalent instancing strategy for repeated geometry. Share geometries and materials. Do not create hundreds of separate React components or unique materials for every distant flower.

## 6. Implementation stack and architecture

First inspect the existing repository and preserve its current working setup where possible. Do not blindly replace dependencies or rewrite unrelated pages.

Preferred implementation if the existing project supports it:

- Next.js App Router + React + TypeScript.
- React Three Fiber with the stable version compatible with the installed React major version. Do not install an alpha / beta major version just to access a new feature.
- Three.js for the 3D scene, camera, lighting, materials and instancing.
- Drei only for helpers that genuinely reduce complexity.
- GSAP for the title entrance, button press / transition timeline and DOM-level choreography. The day/night environment should be driven by one shared cycle clock / progress value, not multiple independent timers.
- Tailwind or the existing styling system for HTML overlay layout.

### Suggested component boundaries

- `TitlePageScene` — page-level composition, HTML overlay and NEXT action.
- `SunflowerWorldCanvas` — client-only 3D canvas boundary.
- `EnvironmentCycle` — central 120-second cycle progress and interpolated environment values.
- `SkyDome` — sky, sun, moon and stars.
- `SunflowerField` — field layout and instanced flower groups.
- `SunflowerHero` — close-up foreground flowers and natural sway.
- `Atmosphere` — clouds, restrained pollen and optional night fireflies.
- `TitleOverlay` — accessible HTML title and the one NEXT button.
- `SceneTransition` — fades from Scene 01 to the next scene through a callback / route contract.

Do not put all logic into one huge component. Keep values such as `cycleDurationSeconds`, flower density, wind strength, camera position, and quality tier in a central typed config file.

### Animation implementation

- Use React Three Fiber's render loop (`useFrame`) for per-frame 3D updates.
- Do not call React `setState` every frame.
- Mutate object transforms / shader uniforms in the render loop.
- Use a single elapsed-time source so the sky, sun, lighting, clouds and flower motion remain synchronised.
- Use smooth interpolation / easing between environmental keyframes.
- Respect document visibility: pause or reduce expensive rendering while the page is hidden, then resume without a visual time jump.
- Respect `prefers-reduced-motion` by providing a calm low-motion state, not a broken scene.

## 7. Asset strategy and quality controls

Do not hotlink random assets from unrelated websites at runtime. Download / import selected assets into the project and serve them locally. Record asset names, source URLs, author and licence in `public/assets/ASSET_SOURCES.md`.

Candidate sources:
- [Poly Haven](https://polyhaven.com/) for CC0 HDRIs, textures and any suitable models. Its published assets are CC0; still record the chosen asset and source. See [Poly Haven licence](https://polyhaven.com/license).
- [ambientCG](https://ambientcg.com/) for CC0 ground / soil / surface materials. Confirm the licence for every downloaded item. See [ambientCG licence](https://docs.ambientcg.com/license/).
- For sunflower models, search high-quality model libraries such as Sketchfab / Fab / BlenderKit only when the individual asset licence clearly permits this use. Do not assume all assets on a marketplace share one licence. If no suitable model meets the quality bar, create a custom Blender sunflower asset.

### Asset rules

- Never use a random low-poly flower asset just to fill space.
- Never use copyrighted commercial artwork, stock photos or models without the required licence.
- No runtime scraping or direct embedding of remote websites.
- Prefer `.glb` / `.gltf` for optimised 3D assets, with compressed textures where supported.
- Keep a source / licence record for each external asset.
- If a high-quality asset cannot be sourced, make that explicit rather than silently substituting a poor asset.

## 8. Mobile-first performance and responsive behaviour

Primary target: modern iPhones and Android phones in portrait orientation. Desktop is a secondary enhancement.

Test at minimum:
- 390 × 844 CSS pixels.
- 430 × 932 CSS pixels.
- A smaller 360px-wide viewport.
- One desktop landscape viewport.

Requirements:
- Full-screen layout using `100svh` / `100dvh` with safe-area insets; avoid relying only on `100vh` on mobile Safari.
- Prevent horizontal scrolling and browser-chrome layout jumps.
- Keep title and NEXT button within the safe visual area.
- The visual environment must fill the screen edge-to-edge.
- Cap renderer pixel ratio on mobile (start around 1.5; adapt based on performance).
- Use instancing, shared materials, frustum culling, texture compression and sensible geometry budgets.
- Avoid heavy full-screen post-processing. Bloom, if used, must be restrained and quality-tier-aware.
- Avoid large numbers of dynamic shadow-casting lights. Use one primary sun light and carefully chosen ambient / fill lighting.
- Load the hero scene progressively. Show a beautifully art-directed static poster while the 3D scene and assets initialise.
- Do not expose a generic percentage loader. If loading feedback is needed, use a very restrained, scene-consistent visual cue.
- Aim for smooth 30fps or better on supported mid-range phones, with 60fps on capable devices; profile rather than assume.

### Quality tiers

1. **High:** full flower density, detailed foreground flowers, dynamic sky/light cycle, clouds and subtle particles.
2. **Balanced:** fewer distant instances, simpler shadows, reduced pixel ratio, same composition and same core day/night cycle.
3. **Fallback:** high-quality pre-rendered seamless background loop (muted WebM/MP4) or layered 2D scene with gentle sway, with the exact same title and NEXT UI. Use a static poster if video playback is unavailable.

The fallback must still look intentional and beautiful. Never show a blank canvas, broken WebGL error, debug overlay or low-quality wireframe.

## 9. Accessibility and interaction rules

- The NEXT button must be a real semantic `<button>` with an accessible name.
- Keyboard focus must be visible on desktop.
- Respect `prefers-reduced-motion`.
- Maintain text contrast as the sky changes.
- The button must remain comfortably tappable and must not sit under browser / device controls.
- No other interactive controls on this scene.

## 10. NEXT behaviour and scene boundary

When NEXT is pressed:
1. Lock the button against double taps.
2. Play a short, elegant transition: title and button fade, the field subtly brightens / petals move, then the environment fades / pushes forward into the next-scene boundary.
3. Call a clearly defined `onNext` callback or navigate to the agreed Scene 02 route.
4. Do not build the can interaction here. If Scene 02 is not implemented yet, use a temporary development-only destination with a clear back-to-title action; keep it separate from Scene 01's visible UI.

Scene 01 must not automatically advance. The day/night loop continues until she taps NEXT.

## 11. Acceptance criteria — do not mark complete until all pass

### Visual quality
- The result reads as a premium cinematic sunflower landscape, not a generic AI landing page.
- Close flowers have believable 3D form, detailed petals, seed centres, stems and leaves.
- Midground / far field has convincing depth and natural variation.
- Flower movement is subtle, layered and not synchronised.
- Sky, sunlight, shadows and colour temperature evolve coherently across the full loop.
- Night feels magical but restrained; dawn returns seamlessly.
- The title is elegant, readable and never clashes with the environment.
- The only visible UI action is NEXT.

### Functional quality
- The 120-second cycle runs continuously and loops without a visible jump.
- It does not restart when React components re-render.
- NEXT works on touch and desktop.
- NEXT cannot be triggered twice during the transition.
- No console errors, missing assets, failed network requests or hydration warnings.
- The scene handles orientation changes and browser viewport changes.
- Fallback works when WebGL is unavailable or performance is insufficient.

### Required review output

After implementation, provide:
1. A short summary of the exact assets used, with source and licence.
2. A list of changed / created files.
3. Screenshots at 390 × 844 and 430 × 932.
4. A 20–30 second screen recording showing the field, flower sway and at least one visible lighting transition.
5. A note explaining how the 120-second cycle loops seamlessly.
6. A report of measured mobile frame rate / quality tier, if device testing is available.
7. Any compromises or missing assets. Do not claim a feature is realistic or complete if it has not been visually verified.

---

# ANTIGRAVITY MASTER EXECUTION PROMPT

You are implementing **Scene 01 only** for the existing project **One Last Mulaqat**. Read this entire document before changing files.

The requested screen is a mobile-first, high-quality, cinematic sunflower field title page. It is NOT the Red Bull can scene. The visitor sees a living sunflower field with realistic flowers gently swaying while the sky progresses from dawn through day, golden hour, sunset and night, then blends seamlessly back to dawn. The exact title is **One Last Mulaqat**. There is exactly one visible CTA: **NEXT →**.

## Mandatory working process

1. Inspect the repository, package versions, existing routes, components, rendering setup and current visual output. Do not guess what is already implemented.
2. Identify reusable working code and preserve it. Do not wipe or regenerate the repository.
3. Write a concise plan naming the components, assets, dependencies and testing steps before editing.
4. Implement only Scene 01. Do not build the can, portal, memory gallery, letter or final question.
5. Run the project, inspect the actual rendered result at mobile dimensions, and correct issues before reporting completion.

## Critical visual requirements

Create a full-bleed, immersive natural sunflower meadow with foreground / midground / distant layers and a large open sky. The scene must look like a professionally art-directed film frame: realistic detailed flowers, natural organic variation, beautiful atmospheric perspective, coherent lighting and gentle wind. Do not use a static photo as the main implementation. Do not use low-poly flowers, identical cloned assets, flat yellow discs, a flat ground plane or generic gradient-only visuals.

The field should be visually dense but not cluttered. A few detailed near flowers frame the lower corners; midground flowers form the main field; distant flowers shrink and blend naturally into the horizon. Leave enough open sky for the title.

The mood begins warm and romantic: pale peach / blush dawn, ivory light, fresh greens and golden petals. During the loop, evolve into clear daylight, honey-coloured golden hour, rose / amber sunset, lavender dusk and deep indigo night. The night must remain beautiful and softly illuminated, with sparse stars and a subtle moon, not a black empty screen.

## Exact UI

- Title text: **One Last Mulaqat**.
- One button: **NEXT →**.
- No subtitle, paragraph, menu, sound toggle, scroll cue, carousel, cards or other buttons.
- Title remains legible as the environment changes. Use an elegant editorial serif italic or restrained script font; keep it as live HTML text.
- Button is understated, premium, touch-friendly and safe-area-aware.

## Day/night animation

Use one shared elapsed-time clock and a configurable `cycleDurationSeconds = 120`. Interpolate sky colours, sun position, light intensity / warmth, shadow character, ambient illumination and night elements together. The cycle must progress through dawn → morning → afternoon → golden hour → sunset → blue hour → night → pre-dawn → dawn. Ensure the final state matches the first state so there is no visible reset. Do not create independent timers that drift out of sync.

## Sunflower animation

Use quality 3D flowers or a custom Blender model. Petals must have shape, curvature, overlap and subtle material variation. The centre should contain fine seed detail. Stems and leaves need natural form. Animate gentle wind-driven bending with per-flower phase variation. The head follows the stem with slight delayed motion. Far-field flowers should use instancing / shared geometry for performance. The field must not sway in perfect unison.

## Technical implementation

Respect the existing project versions. If new setup is needed, prefer Next.js App Router, TypeScript, React 19 with a stable React Three Fiber version compatible with it (R3F v9, not a v10 alpha), Three.js, Drei only where useful, and GSAP for the title reveal and NEXT transition. Load browser-only 3D code client-side. Keep the scene modular and values in a typed config. Use the R3F render loop for per-frame transforms; do not use React state updates each frame.

Use InstancedMesh / equivalent instancing, shared materials, compressed assets, frustum culling and adaptive pixel ratio. Keep post-processing very restrained. Test mobile Safari and Android Chrome where possible. Respect reduced motion and provide a visually polished fallback using a pre-rendered seamless loop or layered scene plus a static poster if WebGL fails.

For external assets, use local project assets, not hotlinked remote images. Poly Haven and ambientCG publish CC0 asset libraries; verify the specific asset source and record it. For sunflower models from other marketplaces, verify the individual licence. If no model meets the quality bar, create a custom flower in Blender. Add `public/assets/ASSET_SOURCES.md` with filename, source, author and licence for every external asset.

## Do not fake completion

Run the actual app. Check the rendered output. Capture screenshots at 390 × 844 and 430 × 932. Record a 20–30 second preview showing flower movement and at least one lighting transition. If a realistic asset is unavailable, say so and propose the next best path; do not silently substitute a low-quality model. Do not claim the day/night loop is seamless without reviewing the loop boundary.

## Definition of done

A polished, mobile-first title page with a believable living sunflower field, subtle independent flower sway, a coherent seamless day-to-night cycle, elegant live title text, exactly one NEXT button, safe-area handling, measured performance and a working fallback. Stop after Scene 01 and wait for visual review.
