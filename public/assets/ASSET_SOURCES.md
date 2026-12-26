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
