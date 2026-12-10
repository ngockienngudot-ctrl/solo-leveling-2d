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
from collections import deque
import math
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
]


def extract_clean_necklace(raw_path: Path, out_path: Path, target_height: int = 128) -> None:
    """
    Global neutral-white background keyer for closed-loop chain links & interior voids
    in gatekeeper_necklace_raw.png (preserves dark chains & fiery red-orange-gold gem),
    plus 1-pass bright-halo fringe cleanup around transparent pixels.
    """
    if not raw_path.exists():
        raise FileNotFoundError(raw_path)

    img = Image.open(raw_path).convert("RGBA")
    arr = np.array(img)
    h, w = arr.shape[:2]

    # Wipe bottom-right 15% x 15% corner clean white (255, 255, 255, 255)
    arr[int(h * 0.85) :, int(w * 0.85) :, :3] = 255
    arr[int(h * 0.85) :, int(w * 0.85) :, 3] = 255

    r = arr[:, :, 0].astype(np.int32)
    g = arr[:, :, 1].astype(np.int32)
    b = arr[:, :, 2].astype(np.int32)
    min_c = np.minimum(np.minimum(r, g), b)
    max_c = np.maximum(np.maximum(r, g), b)
    sat = max_c - min_c

    # Global neutral white transparency (clears outside + inside chain loop + chain link holes)
    bg_mask = (r > 225) & (g > 225) & (b > 225) & (sat < 25)
    arr[bg_mask, 3] = 0

    # 1-pass anti-fringe: neutral bright pixels (>200, low saturation) 4-connected to transparent bg
    padded_bg = np.pad(bg_mask, 1, mode="constant", constant_values=True)
    adj_bg = (
        padded_bg[:-2, 1:-1]
        | padded_bg[2:, 1:-1]
        | padded_bg[1:-1, :-2]
        | padded_bg[1:-1, 2:]
    )
    fringe_mask = (~bg_mask) & adj_bg & (min_c > 200) & (sat < 25)
    arr[fringe_mask, 3] = 0

    cleaned = Image.fromarray(arr, "RGBA")
    bbox = cleaned.getbbox()
    if bbox:
        cleaned = cleaned.crop(bbox)

    cw, ch = cleaned.size
    inner_h = max(16, target_height - 4)
    inner_w = max(8, int(round(cw * (inner_h / ch))))
    resized = cleaned.resize((inner_w, inner_h), Image.NEAREST)

    canvas = Image.new("RGBA", (inner_w + 4, inner_h + 4), (0, 0, 0, 0))
    canvas.paste(resized, (2, 2))
    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, optimize=True)
    print(f"[NECKLACE] Extracted {out_path.name}: {canvas.size}")


def extract_cerberus_run_sheet(
    raw_path: Path, out_path: Path, target_cell_h: int = 240
) -> None:
    """
    Process 2x2 Cerberus 4-frame run sheet into a uniform 4-column horizontal sprite strip
    with neutral-white transparency (4-corner BFS + anti-fringe) and bottom-center alignment.
    """
    if not raw_path.exists():
        raise FileNotFoundError(raw_path)

    raw_img = Image.open(raw_path).convert("RGBA")
    arr_full = np.array(raw_img)
    fh, fw = arr_full.shape[:2]

    # Safely wipe only the far bottom-right >=91.5% corner so Frame 3's rear paw stays intact
    arr_full[int(fh * 0.915) :, int(fw * 0.915) :, :3] = 255
    arr_full[int(fh * 0.915) :, int(fw * 0.915) :, 3] = 255

    mid_x = fw // 2
    mid_y = fh // 2
    quad_boxes = [
        (0, 0, mid_x, mid_y),        # Frame 0: top-left (reaching lunge)
        (mid_x, 0, fw, mid_y),       # Frame 1: top-right (tucked sprint)
        (0, mid_y, mid_x, fh),       # Frame 2: bottom-left (grounded stride)
        (mid_x, mid_y, fw, fh),      # Frame 3: bottom-right (crouched windup)
    ]

    trimmed_frames = []
    for idx, (x0, y0, x1, y1) in enumerate(quad_boxes):
        sub = arr_full[y0:y1, x0:x1].copy()
        sh, sw = sub.shape[:2]
        r = sub[:, :, 0].astype(np.int32)
        g = sub[:, :, 1].astype(np.int32)
        b = sub[:, :, 2].astype(np.int32)
        min_c = np.minimum(np.minimum(r, g), b)
        max_c = np.maximum(np.maximum(r, g), b)
        sat = max_c - min_c
        is_bg_cand = (r >= 224) & (g >= 224) & (b >= 224) & (sat <= 26)

        visited = np.zeros((sh, sw), dtype=bool)
        bg_mask = np.zeros((sh, sw), dtype=bool)
        q = deque()
        for sx, sy in [(0, 0), (sw - 1, 0), (0, sh - 1), (sw - 1, sh - 1)]:
            if is_bg_cand[sy, sx]:
                visited[sy, sx] = True
                q.append((sy, sx))
        while q:
            cy, cx = q.popleft()
            bg_mask[cy, cx] = True
            for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                ny, nx = cy + dy, cx + dx
                if 0 <= ny < sh and 0 <= nx < sw and not visited[ny, nx] and is_bg_cand[ny, nx]:
                    visited[ny, nx] = True
                    q.append((ny, nx))

        sub[bg_mask, 3] = 0

        # Also clear enclosed neutral-white pockets trapped between Cerberus's legs/belly/chains
        # (BFS connected components of neutral white with >= 25 raw px; preserves tiny bright tooth glints)
        inner_cand = is_bg_cand & (~bg_mask)
        inner_vis = np.zeros((sh, sw), dtype=bool)
        pocket_mask = np.zeros((sh, sw), dtype=bool)
        ys_in, xs_in = np.where(inner_cand)
        for sy, sx in zip(ys_in, xs_in):
            if inner_vis[sy, sx]:
                continue
            comp = []
            iq = deque([(int(sy), int(sx))])
            inner_vis[sy, sx] = True
            while iq:
                cy, cx = iq.popleft()
                comp.append((cy, cx))
                for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < sh and 0 <= nx < sw and not inner_vis[ny, nx] and inner_cand[ny, nx]:
                        inner_vis[ny, nx] = True
                        iq.append((ny, nx))
            if len(comp) >= 25 or sy >= int(sh * 0.48):
                for cy, cx in comp:
                    pocket_mask[cy, cx] = True
        full_bg = bg_mask | pocket_mask
        sub[full_bg, 3] = 0

        padded_bg = np.pad(full_bg, 1, mode="constant", constant_values=True)
        adj_bg = (
            padded_bg[:-2, 1:-1]
            | padded_bg[2:, 1:-1]
            | padded_bg[1:-1, :-2]
            | padded_bg[1:-1, 2:]
        )
        fringe = (~full_bg) & adj_bg & (min_c >= 198) & (sat <= 24)
        sub[fringe, 3] = 0

        pil_sub = Image.fromarray(sub, "RGBA")
        bbox = pil_sub.getbbox()
        if bbox:
            pil_sub = pil_sub.crop(bbox)
        trimmed_frames.append(pil_sub)
        print(f"[CERBERUS FRAME {idx}] trimmed: {pil_sub.size}")

    max_w = max(f.size[0] for f in trimmed_frames)
    max_h = max(f.size[1] for f in trimmed_frames)
    scale = (target_cell_h - 4) / max_h
    cell_w = int(math.ceil(max_w * scale)) + 4
    cell_h = target_cell_h

    sheet = Image.new("RGBA", (cell_w * 4, cell_h), (0, 0, 0, 0))
    for i, fr in enumerate(trimmed_frames):
        fw_scaled = max(8, int(round(fr.size[0] * scale)))
        fh_scaled = max(8, int(round(fr.size[1] * scale)))
        resized_fr = fr.resize((fw_scaled, fh_scaled), Image.NEAREST)
        px = i * cell_w + (cell_w - fw_scaled) // 2
        py = cell_h - fh_scaled - 2  # strict bottom-aligned inside uniform cell
        sheet.paste(resized_fr, (px, py))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, optimize=True)
    print(f"[CERBERUS SHEET] Saved {out_path.name}: {sheet.size} (cell {cell_w}x{cell_h})")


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
    extract_clean_necklace(
        sprites_dir / "gatekeeper_necklace_raw.png",
        sprites_dir / "gatekeeper_necklace.png",
        128,
    )
    extract_cerberus_run_sheet(
        sprites_dir / "cerberus_run_sheet_raw.png",
        sprites_dir / "cerberus_run_sheet.png",
        240,
    )


if __name__ == "__main__":
    main()
