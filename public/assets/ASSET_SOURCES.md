# Local Asset Sources & Licences — One Last Mulaqat (Scene 01)

Every external asset used in Scene 01 is downloaded locally into `public/assets/` with verified licensing. No external runtime hotlinking is used.

## 1. External CC0 Assets (Poly Haven)

| Local Path | Asset Name | Source URL | Author(s) | Licence | Usage |
|---|---|---|---|---|---|
| `public/assets/textures/ground/leafy_grass_diff_1k.jpg` | Leafy Grass (1K Diffuse) | https://polyhaven.com/a/leafy_grass | Charlotte Baglioni | CC0 1.0 Public Domain (https://polyhaven.com/license) | Rolling meadow terrain base colour |
| `public/assets/textures/ground/leafy_grass_nor_gl_1k.jpg` | Leafy Grass (1K OpenGL Normal) | https://polyhaven.com/a/leafy_grass | Charlotte Baglioni | CC0 1.0 Public Domain (https://polyhaven.com/license) | Meadow terrain surface micro-relief |
| `public/assets/textures/ground/leafy_grass_arm_1k.jpg` | Leafy Grass (1K ARM: AO/Roughness/Metallic) | https://polyhaven.com/a/leafy_grass | Charlotte Baglioni | CC0 1.0 Public Domain (https://polyhaven.com/license) | Meadow terrain ambient occlusion & roughness |
| `public/assets/models/grass_medium_01/grass_medium_01_1k.gltf` (+ `.bin` & 1K PBR textures) | Grass Medium 01 (1K glTF) | https://polyhaven.com/a/grass_medium_01 | Rob Tuytel (Photography), Rico Cilliers (Modeling) | CC0 1.0 Public Domain (https://polyhaven.com/license) | GPU-instanced meadow grass undergrowth |

## 2. Bespoke Original Botanical Assets (Project-Authored)

Poly Haven does not publish a 3D sunflower model, and Blender was not installed in this environment. To avoid low-poly placeholders or unverified marketplace licences, all sunflower 3D geometry (domed capitulum, 2-tier overlapping green involucre bracts, multi-whorl individually curved & cupped petals, curved nodding stems, arched cordate leaves) and high-resolution PBR texture maps below were authored deterministically for this project via `scripts/prepare-assets.py` and `src/scene01/sunflowerGeometry.ts`.

| Local Path | Description | Generator / Source | Licence |
|---|---|---|---|
| `public/assets/textures/sunflower/seed_disk_albedo.png` | 1024×1024 Fibonacci-spiral phyllotactic seed disk & golden pollen floret ring albedo | Original (`scripts/prepare-assets.py`) | Project original |
| `public/assets/textures/sunflower/seed_disk_normal.png` | 1024×1024 seed disk OpenGL tangent-space normal map | Original (`scripts/prepare-assets.py`) | Project original |
| `public/assets/textures/sunflower/seed_disk_roughness.png` | 1024×1024 seed disk roughness map | Original (`scripts/prepare-assets.py`) | Project original |
| `public/assets/textures/sunflower/petal_albedo.png` | 512×1024 veined ray-floret petal albedo (amber claw to sunlit gold tip) | Original (`scripts/prepare-assets.py`) | Project original |
| `public/assets/textures/sunflower/petal_normal.png` | 512×1024 longitudinal petal venation normal map | Original (`scripts/prepare-assets.py`) | Project original |
| `public/assets/textures/sunflower/petal_roughness.png` | 512×1024 velvety petal roughness map | Original (`scripts/prepare-assets.py`) | Project original |
| `public/assets/textures/sunflower/leaf_albedo.png` | 512×512 cordate serrated sunflower leaf RGBA albedo | Original (`scripts/prepare-assets.py`) | Project original |
| `public/assets/textures/sunflower/leaf_normal.png` | 512×512 pinnate leaf venation normal map | Original (`scripts/prepare-assets.py`) | Project original |
| `public/assets/textures/sunflower/leaf_roughness.png` | 512×512 leaf surface roughness map | Original (`scripts/prepare-assets.py`) | Project original |
| `public/assets/textures/sunflower/stem_albedo.png` | 512×512 tileable fibrous herbaceous stem albedo | Original (`scripts/prepare-assets.py`) | Project original |
| `public/assets/textures/sunflower/stem_normal.png` | 512×512 tileable stem fiber normal map | Original (`scripts/prepare-assets.py`) | Project original |
| `public/assets/poster-dawn.jpg` | Progressive loading poster & non-WebGL fallback keyframe captured directly from Scene 01's dawn render | Captured from Scene 01 WebGL render | Project original |

## 3. Red Bull Can Experience Assets (Loader + Scene 01 — Personal Visual Tribute)

Blender is not installed in this environment, and rather than using an unlicensed third-party ripped model or a generic cylinder placeholder, the multi-part 250ml slim aluminium can (`LatheGeometry` contoured chime/neck/double-seam rim, extruded recessed lid with true teardrop aperture cutout, separately hinged scored opening panel, separately modelled stay-on pull-tab, interior chamber, and instanced chilled condensation droplets) and 2048×2048 PBR label & 1024×1024 spun-aluminium textures were authored cleanly for this project. Red Bull packaging artwork is recreated strictly as a personal visual tribute and implies no official brand affiliation.

| Local Path | Description | Generator / Source | Licence / Note |
|---|---|---|---|
| `src/canExperience/canGeometry.ts` | Precision multi-part 250ml slim aluminium can 3D geometry (body, chime, neck, double-seam rim, aperture lid, hinged scored panel, stay-on pull-tab, interior cavity, condensation droplets) | Original (`src/canExperience/canGeometry.ts`) | Project original |
| `public/assets/can/redbull_label_albedo.png` | 2048×2048 aspect-compensated metallic royal-blue & brushed silver Red Bull packaging tribute albedo | Original (`scripts/prepare-can-assets.py`) | Project original (personal visual tribute; no official brand affiliation) |
| `public/assets/can/redbull_label_metalness.png` | 2048×2048 silkscreen ink vs bare metallic aluminium metalness map | Original (`scripts/prepare-can-assets.py`) | Project original |
| `public/assets/can/redbull_label_roughness.png` | 2048×2048 brushed aluminium micro-grain & subtle surface imperfections roughness map | Original (`scripts/prepare-can-assets.py`) | Project original |
| `public/assets/can/redbull_label_normal.png` | 2048×2048 brushed metal & raised print normal map | Original (`scripts/prepare-can-assets.py`) | Project original |
| `public/assets/can/alu_brushed_roughness.png` | 1024×1024 concentric spun-aluminium lid & pull-tab roughness map | Original (`scripts/prepare-can-assets.py`) | Project original |
| `public/assets/can/alu_brushed_normal.png` | 1024×1024 concentric spun-aluminium lid & pull-tab normal map | Original (`scripts/prepare-can-assets.py`) | Project original |
| `public/assets/can/studio-bg-portrait.jpg` | Custom 9:16 portrait midnight-navy, cobalt & warm champagne commercial studio backdrop (empty stage, glossy floor reflection) | Generated via Nano Banana (`image-generator`) | Project original |
| `public/assets/can/studio-bg-landscape.jpg` | Custom 16:9 landscape midnight-navy, cobalt & warm champagne commercial studio backdrop (empty stage, glossy floor reflection) | Generated via Nano Banana (`image-generator`) | Project original |
| `src/canExperience/canAudio.ts` | Synthesized Web Audio API metallic tab crack, pressurized CO2 hiss, and decaying carbonation fizz | Original procedural Web Audio | Project original (zero unlicensed audio files) |
