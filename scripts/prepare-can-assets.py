"""
Generates high-resolution (2048x2048) PBR packaging maps for the 250ml Red Bull
slim aluminium can (personal visual tribute) and 1024x1024 brushed aluminium maps
for the lid, seam rim, and pull-tab.
"""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "assets" / "can"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def load_font(candidates: list[str], size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    font_dirs = [Path("C:/Windows/Fonts")]
    for name in candidates:
        for d in font_dirs:
            p = d / name
            if p.exists():
                return ImageFont.truetype(str(p), size=size)
    return ImageFont.load_default()


def catmull_rom_closed(pts: list[tuple[float, float]], samples_per_seg: int = 12) -> list[tuple[float, float]]:
    """Smooth closed Catmull-Rom spline for crisp organic bull silhouettes."""
    n = len(pts)
    out: list[tuple[float, float]] = []
    for i in range(n):
        p0 = pts[(i - 1) % n]
        p1 = pts[i]
        p2 = pts[(i + 1) % n]
        p3 = pts[(i + 2) % n]
        for s in range(samples_per_seg):
            t = s / samples_per_seg
            t2 = t * t
            t3 = t2 * t
            x = 0.5 * (
                (2 * p1[0])
                + (-p0[0] + p2[0]) * t
                + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
                + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3
            )
            y = 0.5 * (
                (2 * p1[1])
                + (-p0[1] + p2[1]) * t
                + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
                + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3
            )
            out.append((x, y))
    return out


def draw_charging_bull(
    draw: ImageDraw.ImageDraw,
    cx: float,
    cy: float,
    scale_x: float,
    scale_y: float,
    facing: int,
    fill: tuple[int, int, int, int],
) -> None:
    """
    Draws a dynamic, muscular charging Red Bull silhouette facing right (+1) or left (-1)
    relative to anchor (cx, cy). Pre-compensated with (scale_x, scale_y) for exact 1:1
    proportions on the 250ml slim cylindrical can!
    """
    body_pts = [
        # Lowered charging snout & brow
        (-0.07, -0.01),
        (-0.17, -0.15),
        (-0.27, -0.22),
        # Muscular humped neck & shoulder crest
        (-0.46, -0.37),
        (-0.72, -0.38),
        (-0.98, -0.27),
        # Taut arched mid-back to hindquarters
        (-1.26, -0.21),
        (-1.50, -0.24),
        (-1.68, -0.15),
        # Rear thigh & powerful kicking hind leg
        (-1.77, -0.01),
        (-1.94, 0.15),
        (-2.10, 0.27),
        (-2.00, 0.32),
        (-1.76, 0.19),
        (-1.55, 0.08),
        # Second hind leg braced underneath
        (-1.60, 0.27),
        (-1.68, 0.40),
        (-1.56, 0.41),
        (-1.41, 0.20),
        # Taut underbelly curving to deep muscular chest
        (-1.12, 0.14),
        (-0.84, 0.19),
        # Tucked charging front leg
        (-0.64, 0.29),
        (-0.49, 0.40),
        (-0.39, 0.36),
        (-0.54, 0.22),
        (-0.47, 0.14),
        # Extended striking front leg
        (-0.31, 0.25),
        (-0.18, 0.32),
        (-0.14, 0.25),
        (-0.33, 0.10),
        # Deep brisket & jawline back to snout
        (-0.23, 0.07),
    ]

    smooth_body = catmull_rom_closed(body_pts, samples_per_seg=8)
    poly = [(cx + facing * x * scale_x, cy + y * scale_y) for (x, y) in smooth_body]
    draw.polygon(poly, fill=fill)

    # Raised whip-like S-curved tail above hindquarters
    tail_pts = [
        (-1.60, -0.17),
        (-1.78, -0.28),
        (-1.95, -0.43),
        (-1.83, -0.53),
        (-2.02, -0.47),
        (-1.99, -0.31),
        (-1.80, -0.19),
        (-1.64, -0.11),
    ]
    smooth_tail = catmull_rom_closed(tail_pts, samples_per_seg=6)
    tail_poly = [(cx + facing * x * scale_x, cy + y * scale_y) for (x, y) in smooth_tail]
    draw.polygon(tail_poly, fill=fill)

    # Crisp forward-sweeping horn accent
    horn_pts = [
        (-0.20, -0.17),
        (-0.07, -0.30),
        (0.03, -0.37),
        (-0.01, -0.25),
        (-0.13, -0.13),
    ]
    smooth_horn = catmull_rom_closed(horn_pts, samples_per_seg=5)
    horn_poly = [(cx + facing * x * scale_x, cy + y * scale_y) for (x, y) in smooth_horn]
    draw.polygon(horn_poly, fill=fill)


def height_to_normal(height: np.ndarray, strength: float = 2.0) -> Image.Image:
    h = height.astype(np.float32)
    dx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * 0.5 * strength
    dy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * 0.5 * strength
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


def generate_redbull_label_maps() -> None:
    print("Generating 2048x2048 Red Bull metallic PBR label textures...")
    W, H = 2048, 2048
    rng = np.random.default_rng(2026)

    # 1. Base brushed aluminium grain & subtle metallic blue flake base
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    u = xx / W  # 0..1 around circumference (front hero center is at u=0.50!)
    v = yy / H  # 0 at top of printed label, 1 at bottom of printed label

    # Horizontal brushed aluminium micro-streaks (tileable in U)
    row_noise = rng.normal(0.0, 1.0, (H, 1)).astype(np.float32)
    col_wave = np.sin(u * math.pi * 2.0 * 18.0) * 0.25 + np.sin(u * math.pi * 2.0 * 47.0 + 0.8) * 0.15
    fine_grain = rng.normal(0.0, 0.35, (H, W)).astype(np.float32)
    brushed = np.clip(0.5 + row_noise * 0.18 + col_wave * 0.08 + fine_grain * 0.1, 0.0, 1.0)

    # Authentic Red Bull 4-quadrant checkerboard wrap:
    # Front face spans u in [0.22..0.78] centered at u=0.50
    # Back/side wrap spans u in [0.0..0.22] and [0.78..1.0]
    # Horizontal split at v = 0.455 with crisp diagonal/trapezoid Red Bull slant across vertical seams
    # Real Red Bull can has alternating Royal Metallic Blue & Brushed Silver blocks!
    # Vertical splits at u = 0.0, 0.25, 0.50, 0.75 (front center u=0.50 has Blue top-left, Silver top-right, Silver bottom-left, Blue bottom-right!)
    split_v = 0.455
    # Subtle authentic slight diagonal bevel at the quadrant meeting lines
    is_top = v < split_v
    # 4 vertical columns around the cylinder: [0..0.25), [0.25..0.50), [0.50..0.75), [0.75..1.0)
    # Column 1 ([0.25..0.50)) is Front-Left -> Top = Blue, Bottom = Silver
    # Column 2 ([0.50..0.75)) is Front-Right -> Top = Silver, Bottom = Blue
    col_idx = np.floor((u * 4.0) % 4.0).astype(np.int32)
    is_blue = np.where(is_top, (col_idx % 2) == 1, (col_idx % 2) == 0)

    # Signature Red Bull Royal Metallic Blue & Bright Brushed Metallic Silver colors
    blue_base = np.array([22.0, 52.0, 146.0], dtype=np.float32)
    silver_base = np.array([218.0, 224.0, 234.0], dtype=np.float32)

    albedo = np.zeros((H, W, 3), dtype=np.float32)
    for c in range(3):
        b_col = blue_base[c] * (0.88 + 0.24 * brushed)
        s_col = silver_base[c] * (0.91 + 0.16 * brushed)
        albedo[..., c] = np.where(is_blue, b_col, s_col)

    # Subtle glossy metallic vertical tone band near quadrant seams for crisp print fidelity
    seam_dist = np.minimum(np.abs(((u * 4.0) % 1.0)), np.abs(1.0 - ((u * 4.0) % 1.0)))
    h_seam_dist = np.abs(v - split_v)
    albedo *= (0.97 + 0.03 * np.clip(seam_dist * 40.0, 0.0, 1.0))[..., None]
    albedo *= (0.97 + 0.03 * np.clip(h_seam_dist * 80.0, 0.0, 1.0))[..., None]

    # Top and bottom clean silver lacquer band border right at shoulder/base print transitions
    top_border = v < 0.018
    bot_border = v > 0.978
    for c in range(3):
        albedo[..., c] = np.where(top_border | bot_border, silver_base[c] * (0.94 + 0.1 * brushed), albedo[..., c])

    # PBR base Metalness & Roughness maps (updated where silkscreen ink is drawn)
    metalness = np.where(is_blue, 0.84, 0.92).astype(np.float32)
    roughness = np.where(is_blue, 0.25 + (brushed - 0.5) * 0.09, 0.20 + (brushed - 0.5) * 0.08).astype(np.float32)

    # Subtle realistic surface micro-imperfections (tiny soft handling sheen variation)
    low_freq = (
        np.sin(u * math.pi * 6.0 + 0.4) * np.cos(v * math.pi * 5.0 - 0.3) * 0.025
        + np.sin(u * math.pi * 14.0 - v * math.pi * 11.0) * 0.015
    )
    roughness = np.clip(roughness + low_freq, 0.12, 0.48)

    # Heightfield for normal map (brushed aluminium grooves + raised ink mask later)
    height = brushed * 0.45

    # 2. Render crisp supersampled 2x vector artwork overlay (Red Bull sun, twin bulls, typography, back info)
    S = 2  # 4096x4096 supersample for razor-sharp edges
    art = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
    ink_mask = Image.new("L", (W * S, H * S), 0)
    draw = ImageDraw.Draw(art)
    m_draw = ImageDraw.Draw(ink_mask)

    # Fonts
    f_brand = load_font(["arialbd.ttf", "segoeuib.ttf", "calibrib.ttf"], 124 * S)
    f_energy = load_font(["arialbd.ttf", "segoeuib.ttf", "calibrib.ttf"], 34 * S)
    f_sub = load_font(["ariali.ttf", "segoeuii.ttf", "arial.ttf"], 25 * S)
    f_small = load_font(["arialbd.ttf", "segoeuib.ttf"], 24 * S)
    f_tiny = load_font(["arial.ttf", "segoeui.ttf"], 16 * S)
    f_nutr_h = load_font(["arialbd.ttf", "segoeuib.ttf"], 20 * S)

    crimson = (218, 22, 42, 255)
    crimson_outline = (242, 245, 250, 220)
    sun_gold = (252, 204, 24, 255)
    sun_inner = (255, 220, 62, 255)
    deep_navy = (18, 42, 118, 255)
    silver_ink = (232, 238, 246, 255)

    # Cylinder circumference = 2*pi*0.525 = 3.2987, cylinder label height = 2.16 -> aspect ratio 1.527
    # Pre-compress horizontal UV artwork by 1/1.527 (~0.655) so sun circle & typography render 1:1 on the 3D can!
    CYL_X = 2.16 / (2.0 * math.pi * 0.525)  # ~0.6548

    # Draw primary hero artwork at front center (u = 0.50 -> x = 1024*S)
    cx = int(W * 0.50 * S)
    sun_cy = int(H * split_v * S)

    # Golden Sun Disc (pre-compensated horizontally so it appears perfectly circular on the 3D can!)
    sun_ry = int(152 * S)
    sun_rx = int(sun_ry * CYL_X)
    draw.ellipse(
        [cx - sun_rx, sun_cy - sun_ry, cx + sun_rx, sun_cy + sun_ry],
        fill=sun_gold,
    )
    inner_ry = int(128 * S)
    inner_rx = int(inner_ry * CYL_X)
    draw.ellipse(
        [cx - inner_rx, sun_cy - inner_ry, cx + inner_rx, sun_cy + inner_ry],
        fill=sun_inner,
    )
    m_draw.ellipse([cx - sun_rx, sun_cy - sun_ry, cx + sun_rx, sun_cy + sun_ry], fill=215)

    # Twin Charging Crimson Red Bulls head-to-head across the golden sun
    bull_sy = 198 * S
    bull_sx = bull_sy * CYL_X
    gap = int(10 * S * CYL_X)
    bull_y = sun_cy + 14 * S
    draw_charging_bull(draw, cx - gap, bull_y, bull_sx, bull_sy, +1, crimson)
    draw_charging_bull(m_draw, cx - gap, bull_y, bull_sx, bull_sy, +1, 255)
    draw_charging_bull(draw, cx + gap, bull_y, bull_sx, bull_sy, -1, crimson)
    draw_charging_bull(m_draw, cx + gap, bull_y, bull_sx, bull_sy, -1, 255)

    # Helper to render crisp aspect-compensated text centered at (center_x, top_y)
    def paste_compensated_text(
        text: str,
        font: ImageFont.FreeTypeFont | ImageFont.ImageFont,
        center_x: int,
        top_y: int,
        fill_color: tuple[int, int, int, int],
        outline_color: tuple[int, int, int, int] | None = None,
        outline_px: int = 0,
        mask_val: int = 235,
    ) -> None:
        pad = 24 * S
        tmp_draw = ImageDraw.Draw(Image.new("RGBA", (10, 10)))
        tb = tmp_draw.textbbox((0, 0), text, font=font)
        tw = tb[2] - tb[0] + pad * 2
        th = tb[3] - tb[1] + pad * 2
        txt_img = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
        msk_img = Image.new("L", (tw, th), 0)
        td = ImageDraw.Draw(txt_img)
        md = ImageDraw.Draw(msk_img)
        ox0 = pad - tb[0]
        oy0 = pad - tb[1]
        if outline_color and outline_px > 0:
            for ox, oy in [
                (-outline_px, 0),
                (outline_px, 0),
                (0, -outline_px),
                (0, outline_px),
                (-outline_px, -outline_px),
                (outline_px, outline_px),
                (-outline_px, outline_px),
                (outline_px, -outline_px),
            ]:
                td.text((ox0 + ox, oy0 + oy), text, font=font, fill=outline_color)
        td.text((ox0, oy0), text, font=font, fill=fill_color)
        md.text((ox0, oy0), text, font=font, fill=mask_val)

        comp_w = max(1, int(tw * CYL_X))
        txt_comp = txt_img.resize((comp_w, th), Image.Resampling.LANCZOS)
        msk_comp = msk_img.resize((comp_w, th), Image.Resampling.LANCZOS)
        px = center_x - comp_w // 2
        py = top_y - pad
        art.paste(txt_comp, (px, py), txt_comp)
        ink_mask.paste(msk_comp, (px, py), msk_comp)

    # Iconic bold "Red Bull" centered cleanly above the bulls & golden sun
    paste_compensated_text(
        "Red Bull",
        f_brand,
        cx,
        int(H * 0.185 * S),
        crimson,
        outline_color=crimson_outline,
        outline_px=2 * S,
        mask_val=248,
    )

    # Crisp split "ENERGY" (deep navy on silver left) and "DRINK" (bright silver on royal blue right)
    paste_compensated_text(
        "E N E R G Y",
        f_energy,
        cx - int(112 * S * CYL_X),
        int(H * 0.655 * S),
        deep_navy,
        mask_val=225,
    )
    paste_compensated_text(
        "D R I N K",
        f_energy,
        cx + int(102 * S * CYL_X),
        int(H * 0.655 * S),
        silver_ink,
        mask_val=225,
    )

    # Subtle italic tribute line split cleanly across the quadrant seam
    paste_compensated_text(
        "Vitalizes",
        f_sub,
        cx - int(84 * S * CYL_X),
        int(H * 0.742 * S),
        deep_navy,
        mask_val=190,
    )
    paste_compensated_text(
        "body & mind.",
        f_sub,
        cx + int(98 * S * CYL_X),
        int(H * 0.742 * S),
        silver_ink,
        mask_val=190,
    )

    # Bottom volume mark "250 ml" on lower-left silver panel
    paste_compensated_text(
        "250 ml",
        f_small,
        cx - int(185 * S * CYL_X),
        int(H * 0.878 * S),
        deep_navy,
        mask_val=200,
    )

    # Subtle realistic back-of-can typography & barcode panel near u = 0.0 / 1.0 (back seam)
    # Left back side (u ~ 0.11 -> x = 225*S)
    bx_left = int(W * 0.08 * S)
    draw.text((bx_left, int(H * 0.14 * S)), "ENERGY DRINK", font=f_nutr_h, fill=deep_navy)
    back_lines = [
        "High caffeine content. Serve chilled.",
        "Carbonated water, sucrose, glucose,",
        "citric acid, taurine (0.4%), sodium",
        "bicarbonate, magnesium carbonate,",
        "caffeine (0.03%), niacin, vitamin B6,",
        "vitamin B12, natural & artificial flavors.",
    ]
    for idx, line in enumerate(back_lines):
        draw.text((bx_left, int((0.18 + idx * 0.024) * H * S)), line, font=f_tiny, fill=(32, 46, 84, 220))

    # Crisp barcode block on lower back-right silver panel (u ~ 0.88)
    bc_x0 = int(W * 0.82 * S)
    bc_y0 = int(H * 0.62 * S)
    bc_w = int(170 * S)
    bc_h = int(240 * S)
    draw.rectangle([bc_x0, bc_y0, bc_x0 + bc_w, bc_y0 + bc_h], fill=(242, 245, 250, 240))
    # Horizontal barcode stripes (authentic vertical-wrapped can barcode)
    bar_y = bc_y0 + 18 * S
    rng_bc = np.random.default_rng(77)
    while bar_y < bc_y0 + bc_h - 18 * S:
        thick = int(rng_bc.integers(2, 6)) * S
        gap_b = int(rng_bc.integers(2, 6)) * S
        draw.rectangle([bc_x0 + 18 * S, bar_y, bc_x0 + bc_w - 18 * S, min(bc_y0 + bc_h - 14 * S, bar_y + thick)], fill=(18, 28, 56, 255))
        bar_y += thick + gap_b

    # Downsample 2x -> 1x with Lanczos antialiasing for razor-sharp print quality
    art_1x = art.resize((W, H), Image.Resampling.LANCZOS)
    ink_1x = ink_mask.resize((W, H), Image.Resampling.LANCZOS)

    art_np = np.asarray(art_1x, dtype=np.float32)
    alpha = (art_np[..., 3:4] / 255.0)
    rgb_art = art_np[..., :3]

    # Blend printed silkscreen ink onto brushed metallic substrate (preserving subtle sheen!)
    final_albedo = albedo * (1.0 - alpha) + (rgb_art * (0.94 + 0.08 * brushed[..., None])) * alpha
    final_albedo = np.clip(final_albedo, 0, 255).astype(np.uint8)

    ink_f = np.asarray(ink_1x, dtype=np.float32) / 255.0
    # Printed ink has lower metalness (lacquer ink over aluminium) and sleek glossy finish
    final_metalness = np.clip(metalness * (1.0 - ink_f * 0.52), 0.25, 0.95)
    final_roughness = np.clip(roughness * (1.0 - ink_f * 0.28) + ink_f * 0.04, 0.14, 0.55)
    final_height = height + ink_f * 0.28

    Image.fromarray(final_albedo, mode="RGB").save(OUT_DIR / "redbull_label_albedo.png", optimize=True)
    Image.fromarray(np.clip(final_metalness * 255.0, 0, 255).astype(np.uint8), mode="L").save(
        OUT_DIR / "redbull_label_metalness.png", optimize=True
    )
    Image.fromarray(np.clip(final_roughness * 255.0, 0, 255).astype(np.uint8), mode="L").save(
        OUT_DIR / "redbull_label_roughness.png", optimize=True
    )
    height_to_normal(final_height, strength=1.6).save(OUT_DIR / "redbull_label_normal.png", optimize=True)


def generate_brushed_aluminium_maps() -> None:
    """1024x1024 concentric spun/brushed bare aluminium maps for the lid, rim, neck, and pull-tab."""
    print("Generating 1024x1024 brushed aluminium PBR maps...")
    size = 1024
    rng = np.random.default_rng(909)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    ux = (xx / (size - 1)) * 2.0 - 1.0
    uy = (yy / (size - 1)) * 2.0 - 1.0
    rad = np.sqrt(ux * ux + uy * uy)

    # Radial spun-metal rings (authentic stamped aluminium beverage can lid finish!)
    ring_bins = np.clip((rad * 420.0).astype(np.int32), 0, 600)
    ring_vals = rng.normal(0.0, 1.0, 601).astype(np.float32)
    spun = ring_vals[ring_bins]
    micro = rng.normal(0.0, 0.35, (size, size)).astype(np.float32)

    h = np.clip(0.5 + spun * 0.16 + micro * 0.08, 0.0, 1.0)
    # Slight blur so spun grain feels silky metallic rather than noisy
    h_img = Image.fromarray(np.clip(h * 255.0, 0, 255).astype(np.uint8), mode="L").filter(
        ImageFilter.GaussianBlur(radius=0.6)
    )
    h_smooth = np.asarray(h_img, dtype=np.float32) / 255.0

    rough = np.clip(0.22 + (h_smooth - 0.5) * 0.16, 0.14, 0.38)
    Image.fromarray(np.clip(rough * 255.0, 0, 255).astype(np.uint8), mode="L").save(
        OUT_DIR / "alu_brushed_roughness.png", optimize=True
    )
    height_to_normal(h_smooth, strength=1.8).save(OUT_DIR / "alu_brushed_normal.png", optimize=True)


def main() -> None:
    generate_redbull_label_maps()
    generate_brushed_aluminium_maps()
    print("Can PBR assets generated successfully.")


if __name__ == "__main__":
    main()
