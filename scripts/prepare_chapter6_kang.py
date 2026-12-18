"""
Prepare Chapter 6 assets cleanly with Pillow:
1. Clean 100% of the bottom-right 4-point Gemini star on all 3 1376x768 maps
   (d_rank_gate_meeting.png, d_rank_dungeon_fork.png, kang_ambush_chamber.png)
   via exact inverse alpha unblending (reused from prepare_chapter4_assets.py).
2. Extract clean transparent PNG sprites:
   - kang_taeshik_raw.png       -> kang_taeshik.png       (116px, synced to jinwoo.png)
   - stealth_rune_stone_raw.png -> stealth_rune_stone.png (128px, obsidian + purple-cyan glow)
3. Clean bottom-right watermark on HUD skill icon:
   - skill_stealth_raw.png      -> skill_stealth.png      (256x256, Image.NEAREST)
"""
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

from prepare_chapter4_assets import _load_star_alpha_grid, clean_map_gemini_star
from prepare_skill_icons import clean_corner_watermark

ROOT = Path(__file__).resolve().parent.parent

CH6_MAPS = [
    "assets/maps/d_rank_gate_meeting.png",
    "assets/maps/d_rank_dungeon_fork.png",
    "assets/maps/kang_ambush_chamber.png",
]


def extract_clean_ch6_sprite(
    raw_path: Path,
    out_path: Path,
    target_height: int,
    preserve_smoke: bool = False,
) -> None:
    if not raw_path.exists():
        raise FileNotFoundError(raw_path)

    img = Image.open(raw_path).convert("RGBA")
    arr = np.array(img)
    h, w = arr.shape[:2]

    # Wipe bottom-right 15% x 15% corner clean white
    arr[int(h * 0.85) :, int(w * 0.85) :, :3] = 255
    arr[int(h * 0.85) :, int(w * 0.85) :, 3] = 255

    r = arr[:, :, 0].astype(np.int32)
    g = arr[:, :, 1].astype(np.int32)
    b = arr[:, :, 2].astype(np.int32)
    min_c = np.minimum(np.minimum(r, g), b)
    max_c = np.maximum(np.maximum(r, g), b)
    sat = max_c - min_c
    is_bg_cand = (r >= 224) & (g >= 224) & (b >= 224) & (sat <= 26)

    visited = np.zeros((h, w), dtype=bool)
    bg_mask = np.zeros((h, w), dtype=bool)
    q = deque()
    for sx, sy in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
        if is_bg_cand[sy, sx]:
            visited[sy, sx] = True
            q.append((sy, sx))

    while q:
        cy, cx = q.popleft()
        bg_mask[cy, cx] = True
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    # Also clear any enclosed neutral-white pockets >= 25px (e.g. between arm/knife/legs)
    inner_cand = is_bg_cand & (~bg_mask)
    inner_vis = np.zeros((h, w), dtype=bool)
    pocket_mask = np.zeros((h, w), dtype=bool)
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
                if 0 <= ny < h and 0 <= nx < w and not inner_vis[ny, nx] and inner_cand[ny, nx]:
                    inner_vis[ny, nx] = True
                    iq.append((ny, nx))
        if len(comp) >= 25:
            for cy, cx in comp:
                pocket_mask[cy, cx] = True

    full_bg = bg_mask | pocket_mask
    arr[full_bg, 3] = 0

    # Soft anti-fringe around transparent background
    padded_bg = np.pad(full_bg, 1, mode="constant", constant_values=True)
    adj_bg = (
        padded_bg[:-2, 1:-1]
        | padded_bg[2:, 1:-1]
        | padded_bg[1:-1, :-2]
        | padded_bg[1:-1, 2:]
    )
    fringe_thresh = 204 if preserve_smoke else 198
    fringe = (~full_bg) & adj_bg & (min_c >= fringe_thresh) & (sat <= 22)
    arr[fringe, 3] = 0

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
    print(f"[SPRITE] {out_path.name} -> {canvas.size}")


def main() -> None:
    alpha_grid = _load_star_alpha_grid()
    for rel_map in CH6_MAPS:
        clean_map_gemini_star(str(ROOT / rel_map), alpha_grid)

    sprites_dir = ROOT / "assets" / "sprites"
    extract_clean_ch6_sprite(
        sprites_dir / "kang_taeshik_raw.png",
        sprites_dir / "kang_taeshik.png",
        116,
    )
    extract_clean_ch6_sprite(
        sprites_dir / "stealth_rune_stone_raw.png",
        sprites_dir / "stealth_rune_stone.png",
        128,
        preserve_smoke=True,
    )

    icons_dir = ROOT / "assets" / "icons"
    with Image.open(icons_dir / "skill_stealth_raw.png") as im:
        patched = clean_corner_watermark(im, frac=0.095)
        if patched.size != (256, 256):
            patched = patched.resize((256, 256), Image.NEAREST)
        patched.save(icons_dir / "skill_stealth.png", format="PNG")
        print(f"[ICON] skill_stealth.png -> {patched.size}")


if __name__ == "__main__":
    main()
