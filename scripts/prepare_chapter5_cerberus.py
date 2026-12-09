"""
Prepare Chapter 5 assets cleanly with Pillow + NumPy:
1. Remove the bottom-right Gemini 4-point star watermark 100% seamlessly on:
   - assets/maps/seoul_cafe_meeting.png
   - assets/maps/demon_castle_entrance.png
   Uses smooth cosine-feathered local texture cloning from adjacent matching bush / lava rock
   within the bottom-right 15%x15% ROI and downscales cleanly to 1360x765.
2. Extract crisp transparent pixel-art sprites & items reusing extract_clean_sprite:
   - cafe_barista_raw.png       -> cafe_barista.png       (116px)
   - cafe_customer_1_raw.png    -> cafe_customer_1.png    (116px)
   - cafe_customer_2_raw.png    -> cafe_customer_2.png    (109px)
   - cerberus_boss_raw.png      -> cerberus_boss.png      (240px, ~2.1x Jin-Woo)
   - demon_castle_key_raw.png   -> demon_castle_key.png   (128px)
   - gatekeeper_necklace_raw.png -> gatekeeper_necklace.png (128px)
"""
from pathlib import Path
import numpy as np
from PIL import Image
from prepare_ch1_ch5_cast import extract_clean_sprite

ROOT = Path(__file__).resolve().parent.parent

SPRITE_SPECS = [
    ("cafe_barista_raw.png", "cafe_barista.png", 116),
    ("cafe_customer_1_raw.png", "cafe_customer_1.png", 116),
    ("cafe_customer_2_raw.png", "cafe_customer_2.png", 109),
    ("cerberus_boss_raw.png", "cerberus_boss.png", 240),
    ("demon_castle_key_raw.png", "demon_castle_key.png", 128),
    ("gatekeeper_necklace_raw.png", "gatekeeper_necklace.png", 128),
]


def clean_map_corner_and_resize(
    map_path: Path,
    patch_box: tuple[int, int, int, int],
    src_offset: tuple[int, int],
    target_size: tuple[int, int] = (1360, 765),
) -> None:
    """
    Seamlessly clone an adjacent natural texture patch over the bottom-right star ROI
    using cosine-feathered elliptical blending, then resize cleanly to target_size.
    """
    img = Image.open(map_path).convert("RGB")
    arr = np.array(img, dtype=np.float32)
    h, w = arr.shape[:2]

    # Only run corner removal if image is still at high source resolution (2720x1530)
    if w >= 2000:
        x0, y0, x1, y1 = patch_box
        dx, dy = src_offset
        pw = x1 - x0
        ph = y1 - y0
        src = arr[y0 + dy : y1 + dy, x0 + dx : x1 + dx]
        dst = arr[y0:y1, x0:x1]

        # Elliptical cosine feather mask: 1.0 over center star core, fading smoothly to 0 at edges
        yy, xx = np.mgrid[0:ph, 0:pw]
        nx = (xx - (pw - 1) * 0.5) / (pw * 0.5)
        ny = (yy - (ph - 1) * 0.5) / (ph * 0.5)
        dist = np.sqrt(nx * nx + ny * ny)
        alpha = np.clip((1.0 - dist) / 0.45, 0.0, 1.0)
        alpha = 0.5 - 0.5 * np.cos(alpha * np.pi)
        alpha = alpha[:, :, None]

        arr[y0:y1, x0:x1] = dst * (1.0 - alpha) + src * alpha
        cleaned = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB")
        resized = cleaned.resize(target_size, Image.LANCZOS)
        resized.save(map_path, optimize=True)
        print(f"[MAP] Cleaned corner & resized {map_path.name} -> {resized.size}")
    else:
        print(f"[MAP] {map_path.name} already sized {img.size}")


def main() -> None:
    maps_dir = ROOT / "assets" / "maps"
    clean_map_corner_and_resize(
        maps_dir / "seoul_cafe_meeting.png",
        patch_box=(2560, 1390, 2705, 1518),
        src_offset=(-120, -18),
    )
    clean_map_corner_and_resize(
        maps_dir / "demon_castle_entrance.png",
        patch_box=(2565, 1395, 2708, 1520),
        src_offset=(-115, -36),
    )

    sprites_dir = ROOT / "assets" / "sprites"
    for raw_name, out_name, tgt_h in SPRITE_SPECS:
        extract_clean_sprite(sprites_dir / raw_name, sprites_dir / out_name, tgt_h)


if __name__ == "__main__":
    main()
