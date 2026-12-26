"""
Downloads verified CC0 Poly Haven assets locally and generates high-resolution
deterministic botanical PBR texture maps for One Last Mulaqat (Scene 01).
"""
import json
import math
import os
import urllib.request
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "public" / "assets"


def download_file(url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 1000:
        print(f"  [cached] {dest.relative_to(ROOT)}")
        return
    print(f"  [download] {url} -> {dest.relative_to(ROOT)}")
    req = urllib.request.Request(url, headers={"User-Agent": "OneLastMulaqat-Scene01/1.0"})
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = resp.read()
    dest.write_bytes(data)


def download_polyhaven_assets() -> None:
    print("Downloading verified CC0 Poly Haven assets...")

    # 1. Leafy Grass PBR ground textures (Charlotte Baglioni, CC0)
    ground_dir = ASSETS / "textures" / "ground"
    download_file(
        "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_diff_1k.jpg",
        ground_dir / "leafy_grass_diff_1k.jpg",
    )
    download_file(
        "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_nor_gl_1k.jpg",
        ground_dir / "leafy_grass_nor_gl_1k.jpg",
    )
    download_file(
        "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/leafy_grass/leafy_grass_arm_1k.jpg",
        ground_dir / "leafy_grass_arm_1k.jpg",
    )

    # 2. Grass Medium 01 3D model (Rob Tuytel & Rico Cilliers, CC0)
    grass_dir = ASSETS / "models" / "grass_medium_01"
    meta_req = urllib.request.Request(
        "https://api.polyhaven.com/files/grass_medium_01",
        headers={"User-Agent": "OneLastMulaqat-Scene01/1.0"},
    )
    with urllib.request.urlopen(meta_req, timeout=20) as resp:
        files_meta = json.loads(resp.read().decode())

    g1k = files_meta["gltf"]["1k"]["gltf"]
    download_file(g1k["url"], grass_dir / "grass_medium_01_1k.gltf")
    for rel_path, info in g1k.get("include", {}).items():
        download_file(info["url"], grass_dir / rel_path)


def height_to_normal(height: np.ndarray, strength: float = 3.0) -> Image.Image:
    """Converts a [0, 1] heightfield into an OpenGL tangent-space RGB normal map."""
    h = height.astype(np.float32)
    dx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * 0.5 * strength
    dy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * 0.5 * strength
    # OpenGL convention: +X right, +Y up (so dy inverted relative to image rows)
    nx = -dx
    ny = dy
    nz = np.ones_like(h)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    rgb = np.stack(
        [
            (nx * inv_len * 0.5 + 0.5) * 255.0,
            (ny * inv_len * 0.5 + 0.5) * 255.0,
            (nz * inv_len * 0.5 + 0.5) * 255.0,
        ],
        axis=-1,
    )
    return Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), mode="RGB")


def generate_seed_disk_maps(out_dir: Path) -> None:
    """1024x1024 Fibonacci-spiral phyllotactic sunflower seed disk PBR set."""
    print("Generating sunflower seed disk PBR maps (1024x1024)...")
    size = 1024
    rng = np.random.default_rng(42)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    ux = (xx / (size - 1)) * 2.0 - 1.0
    uy = (yy / (size - 1)) * 2.0 - 1.0
    rad = np.sqrt(ux * ux + uy * uy)

    height = np.zeros((size, size), dtype=np.float32)
    # Dark velvety receptacle base
    albedo = np.zeros((size, size, 3), dtype=np.float32)
    albedo[..., 0] = 38.0
    albedo[..., 1] = 22.0
    albedo[..., 2] = 12.0

    rough = np.full((size, size), 0.84, dtype=np.float32)

    # Vogel's phyllotaxis: 1,250 individual seeds / disc florets
    golden_angle = math.pi * (3.0 - math.sqrt(5.0))
    num_seeds = 1250
    max_r = 0.96

    for n in range(1, num_seeds + 1):
        frac = math.sqrt(n / num_seeds)
        r = frac * max_r
        theta = n * golden_angle
        cx = (r * math.cos(theta) * 0.5 + 0.5) * (size - 1)
        cy = (r * math.sin(theta) * 0.5 + 0.5) * (size - 1)

        # Seed size scales slightly larger toward outer rim
        sr = 8.5 + 8.5 * (frac ** 0.85)
        pad = int(math.ceil(sr * 1.45))
        x0 = max(0, int(cx) - pad)
        x1 = min(size, int(cx) + pad + 1)
        y0 = max(0, int(cy) - pad)
        y1 = min(size, int(cy) + pad + 1)
        if x1 <= x0 or y1 <= y0:
            continue

        lx = xx[y0:y1, x0:x1] - cx
        ly = yy[y0:y1, x0:x1] - cy

        # Rotate local seed coordinates radially outward
        ct = math.cos(theta)
        st = math.sin(theta)
        rx = (lx * ct + ly * st) / (sr * 1.12)
        ry = (-lx * st + ly * ct) / (sr * 0.86)
        d2 = rx * rx + ry * ry
        mask = d2 < 1.0
        if not np.any(mask):
            continue

        dome = np.sqrt(np.maximum(0.0, 1.0 - d2))
        # Subtle floret star crown on outer active pollen ring
        if frac > 0.62:
            ang_local = np.arctan2(ry, rx)
            floret_tex = 0.82 + 0.18 * np.cos(5.0 * ang_local)
            local_h = dome * (0.78 + 0.35 * floret_tex)
        else:
            local_h = dome * (0.72 + 0.15 * (1.0 - frac))

        jitter = float(rng.uniform(-1.0, 1.0))

        # Botanical radial color progression:
        # Inner closed dark espresso seeds -> warm bronze -> golden yellow blooming pollen ring
        if frac < 0.54:
            # Deep dark umber-espresso with subtle warm tip
            base_c = np.array([56.0 + jitter * 8, 34.0 + jitter * 5, 19.0 + jitter * 4], dtype=np.float32)
            tip_c = np.array([92.0 + jitter * 10, 58.0 + jitter * 7, 30.0 + jitter * 5], dtype=np.float32)
            seed_rough = 0.54
        elif frac < 0.72:
            t_ring = (frac - 0.54) / 0.18
            base_c = np.array([72.0 + 75 * t_ring, 42.0 + 44 * t_ring, 18.0 + 8 * t_ring], dtype=np.float32)
            tip_c = np.array([150.0 + 68 * t_ring, 96.0 + 62 * t_ring, 26.0 + 14 * t_ring], dtype=np.float32)
            seed_rough = 0.72
        elif frac < 0.90:
            # Bright golden-amber blooming pollen florets
            t_pol = (frac - 0.72) / 0.18
            base_c = np.array([145.0 + 30 * t_pol, 84.0 + 25 * t_pol, 18.0], dtype=np.float32)
            tip_c = np.array([232.0 + jitter * 12, 174.0 + jitter * 12, 34.0 + jitter * 8], dtype=np.float32)
            seed_rough = 0.86
        else:
            # Outer involucre-adjacent warm brown-gold rim
            base_c = np.array([112.0, 68.0, 22.0], dtype=np.float32)
            tip_c = np.array([186.0 + jitter * 10, 126.0 + jitter * 10, 32.0], dtype=np.float32)
            seed_rough = 0.80

        cur_h = height[y0:y1, x0:x1]
        upd = mask & (local_h > cur_h)
        if not np.any(upd):
            continue

        cur_h[upd] = local_h[upd]
        height[y0:y1, x0:x1] = cur_h

        shade = (0.48 + 0.52 * dome[upd])[..., None]
        col = base_c * (1.0 - dome[upd][..., None]) + tip_c * (dome[upd][..., None])
        albedo_slice = albedo[y0:y1, x0:x1]
        albedo_slice[upd] = col * (0.65 + 0.35 * shade)
        albedo[y0:y1, x0:x1] = albedo_slice

        r_slice = rough[y0:y1, x0:x1]
        r_slice[upd] = seed_rough - 0.12 * dome[upd]
        rough[y0:y1, x0:x1] = r_slice

    # Subtle micro-grain for organic realism
    grain = rng.normal(0.0, 4.5, (size, size, 1)).astype(np.float32)
    albedo = np.clip(albedo + grain, 0, 255)
    # Darken outer edge subtly for ambient occlusion where petals meet disk
    edge_ao = 1.0 - 0.25 * np.clip((rad - 0.88) / 0.14, 0.0, 1.0)
    albedo *= edge_ao[..., None]

    Image.fromarray(albedo.astype(np.uint8), mode="RGB").save(out_dir / "seed_disk_albedo.png", optimize=True)
    height_to_normal(height, strength=4.2).save(out_dir / "seed_disk_normal.png", optimize=True)
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(
        out_dir / "seed_disk_roughness.png", optimize=True
    )


def generate_petal_maps(out_dir: Path) -> None:
    """512x1024 veined botanical sunflower ray-petal PBR set (v=0 base, v=1 tip)."""
    print("Generating sunflower petal PBR maps (512x1024)...")
    w, h = 512, 1024
    rng = np.random.default_rng(77)
    # Note: image row 0 is top (v=1 in WebGL flipY=True), row h-1 is bottom (v=0)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    u = xx / (w - 1)  # 0..1 across width
    v = 1.0 - yy / (h - 1)  # 0 at claw base, 1 at tip
    u_centered = (u - 0.5) * 2.0  # -1..1

    # Longitudinal botanical veins converging slightly toward base and tip
    pinch = 1.0 + 0.55 * (1.0 - np.sin(np.clip(v, 0.02, 0.98) * math.pi))
    vein_u = u_centered * pinch
    primary_veins = np.cos(vein_u * math.pi * 6.0) * 0.5 + 0.5
    fine_striations = np.cos(vein_u * math.pi * 22.0 + 0.4 * np.sin(v * 9.0)) * 0.5 + 0.5
    mid_groove = np.exp(-((u_centered * 3.8) ** 2))

    # Height for velvety ribbed petal normal map
    petal_h = (
        0.52 * (primary_veins ** 1.6)
        + 0.24 * fine_striations
        - 0.22 * mid_groove * (1.0 - v * 0.45)
        + 0.08 * np.sin(v * math.pi)
    )
    petal_h = (petal_h - petal_h.min()) / (petal_h.max() - petal_h.min() + 1e-6)

    # Color palette: deep warm honey-orange base -> luminous sunflower gold -> soft warm butter-yellow tip
    c_base = np.array([204.0, 108.0, 14.0], dtype=np.float32)
    c_mid = np.array([247.0, 184.0, 22.0], dtype=np.float32)
    c_tip = np.array([253.0, 217.0, 62.0], dtype=np.float32)

    t1 = np.clip(v / 0.26, 0.0, 1.0) ** 0.8
    t2 = np.clip((v - 0.26) / 0.74, 0.0, 1.0) ** 1.1

    col = c_base[None, None, :] * (1.0 - t1[..., None]) + c_mid[None, None, :] * t1[..., None]
    col = col * (1.0 - t2[..., None]) + c_tip[None, None, :] * t2[..., None]

    # Subtle warmer tint in the vein valleys, brighter sheen on ridges
    vein_tint = (primary_veins - 0.5) * 14.0 + (fine_striations - 0.5) * 6.0
    col[..., 0] += vein_tint * 0.45
    col[..., 1] += vein_tint * 0.85
    col[..., 2] += vein_tint * 0.22

    # Slight darkening right at the claw attachment
    claw_ao = 0.76 + 0.24 * np.clip(v / 0.12, 0.0, 1.0)
    col *= claw_ao[..., None]
    col += rng.normal(0.0, 1.8, (h, w, 3)).astype(np.float32)

    # Velvety roughness (smooth ridges, softer micro-grooves)
    rough = 0.46 + 0.16 * (1.0 - primary_veins) + 0.05 * (1.0 - v)

    Image.fromarray(np.clip(col, 0, 255).astype(np.uint8), mode="RGB").save(
        out_dir / "petal_albedo.png", optimize=True
    )
    height_to_normal(petal_h, strength=2.4).save(out_dir / "petal_normal.png", optimize=True)
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(
        out_dir / "petal_roughness.png", optimize=True
    )


def generate_leaf_maps(out_dir: Path) -> None:
    """512x512 cordate (heart-shaped) serrated sunflower leaf PBR set + alpha mask."""
    print("Generating sunflower leaf PBR maps (512x512)...")
    size = 512
    rng = np.random.default_rng(108)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    u = xx / (size - 1)
    v = 1.0 - yy / (size - 1)  # v=0 petiole base, v=1 acuminate tip
    x = (u - 0.5) * 2.0  # -1..1

    # Cordate sunflower leaf half-width envelope as function of v
    # Heart-shaped basal lobes around v=0.14..0.38, tapering smoothly to pointed tip at v=0.97
    v_clip = np.clip(v, 0.0, 1.0)
    lobe_notch = 0.10 * np.exp(-((x * 5.2) ** 2))
    v_eff = np.clip((v_clip - 0.03 - lobe_notch) / 0.94, 0.0, 1.0)
    half_w = np.sin(np.power(v_eff, 0.62) * math.pi) * (0.90 * (1.0 - 0.25 * v_eff))
    # Subtle serrated margin teeth
    serration = 0.026 * np.sin(v_eff * math.pi * 24.0) * np.sin(v_eff * math.pi)
    max_x = np.maximum(0.0, half_w + serration)

    dist_from_edge = max_x - np.abs(x)
    alpha = np.clip(dist_from_edge * 60.0, 0.0, 1.0) * (v_eff > 0.002).astype(np.float32)

    # Central midrib + pinnate lateral veins curving toward tip
    midrib = np.exp(-((x / (0.045 * (1.0 - 0.65 * v_eff) + 0.01)) ** 2))
    # Lateral veins: parametric arch
    arch_coord = v_eff * 6.5 - np.power(np.abs(x), 0.85) * 2.4
    lat_veins = np.exp(-((np.sin(arch_coord * math.pi) / 0.22) ** 2)) * np.clip(1.0 - np.abs(x) * 0.9, 0.0, 1.0)
    sub_veins = (np.sin(arch_coord * math.pi * 3.0 + np.abs(x) * 18.0) * 0.5 + 0.5) * 0.22

    vein_mask = np.clip(np.maximum(midrib, lat_veins * 0.72), 0.0, 1.0)

    # Natural chlorophyll olive-forest green with warmer sunlit midrib/veins
    leaf_base = np.array([62.0, 96.0, 34.0], dtype=np.float32)
    leaf_tip = np.array([76.0, 114.0, 40.0], dtype=np.float32)
    vein_col = np.array([124.0, 148.0, 62.0], dtype=np.float32)

    col = leaf_base[None, None, :] * (1.0 - v_eff[..., None]) + leaf_tip[None, None, :] * v_eff[..., None]
    col = col * (1.0 - vein_mask[..., None] * 0.65) + vein_col[None, None, :] * (vein_mask[..., None] * 0.65)
    # Subtle mottled organic variation
    mottle = np.sin(u * 14.0) * np.cos(v * 11.0) * 5.0 + rng.normal(0.0, 2.5, (size, size))
    col += mottle[..., None]

    # Height for normal map (veins raised subtly, lamina gently puffed between veins)
    leaf_h = 0.5 + 0.32 * midrib + 0.18 * lat_veins + 0.06 * sub_veins
    rough = 0.68 - 0.14 * vein_mask + 0.05 * (1.0 - v_eff)

    rgba = np.concatenate([np.clip(col, 0, 255), np.clip(alpha * 255.0, 0, 255)[..., None]], axis=-1)
    Image.fromarray(rgba.astype(np.uint8), mode="RGBA").save(out_dir / "leaf_albedo.png", optimize=True)
    height_to_normal(leaf_h, strength=2.6).save(out_dir / "leaf_normal.png", optimize=True)
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(
        out_dir / "leaf_roughness.png", optimize=True
    )


def generate_stem_maps(out_dir: Path) -> None:
    """512x512 tileable fibrous herbaceous sunflower stem PBR set."""
    print("Generating sunflower stem PBR maps (512x512)...")
    size = 512
    rng = np.random.default_rng(314)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    u = xx / size
    v = yy / size

    fibers = (
        0.5 * (np.cos(u * math.pi * 24.0) * 0.5 + 0.5)
        + 0.3 * (np.cos(u * math.pi * 64.0 + np.sin(v * math.pi * 4.0) * 0.4) * 0.5 + 0.5)
        + 0.2 * rng.uniform(0.0, 1.0, (size, size))
    )

    col = np.zeros((size, size, 3), dtype=np.float32)
    col[..., 0] = 72.0 + fibers * 30.0
    col[..., 1] = 104.0 + fibers * 36.0
    col[..., 2] = 40.0 + fibers * 18.0

    Image.fromarray(np.clip(col, 0, 255).astype(np.uint8), mode="RGB").save(
        out_dir / "stem_albedo.png", optimize=True
    )
    height_to_normal(fibers, strength=2.2).save(out_dir / "stem_normal.png", optimize=True)


def main() -> None:
    download_polyhaven_assets()
    sf_dir = ASSETS / "textures" / "sunflower"
    sf_dir.mkdir(parents=True, exist_ok=True)
    generate_seed_disk_maps(sf_dir)
    generate_petal_maps(sf_dir)
    generate_leaf_maps(sf_dir)
    generate_stem_maps(sf_dir)
    print("All local assets prepared successfully.")


if __name__ == "__main__":
    main()
