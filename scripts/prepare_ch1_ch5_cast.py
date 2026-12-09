"""
Prepare 4 Chapter 1 & Chapter 5 pixel-art character sprites from *_raw.png:
  - song_chiyul_raw.png     -> song_chiyul.png     (height synced to jinwoo.png 116px)
  - lee_joohee_raw.png      -> lee_joohee.png      (height ~0.92x jinwoo = 107px)
  - kim_sangshik_raw.png    -> kim_sangshik.png    (height synced to jinwoo.png 116px)
  - prisoner_hunter_raw.png -> prisoner_hunter.png (height synced to jinwoo.png 116px)

Steps per sprite:
  1. Wipe bottom-right 15% x 15% corner to pure white (255, 255, 255, 255) to remove any star watermark.
  2. 4-corner BFS flood-fill removes white/near-white exterior background (alpha = 0),
     preserving crisp dark outlines and bright internal details (hairpin, cream cardigan, white chest tag).
  3. Trim tight bounding box and resize with Image.NEAREST to keep crisp pixel edges, +2px padding.
"""
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent

CAST_SPECS = [
    ("song_chiyul_raw.png", "song_chiyul.png", 116),
    ("lee_joohee_raw.png", "lee_joohee.png", 107),
    ("kim_sangshik_raw.png", "kim_sangshik.png", 116),
    ("prisoner_hunter_raw.png", "prisoner_hunter.png", 116),
]


def extract_clean_sprite(raw_path: Path, out_path: Path, target_height: int) -> None:
    if not raw_path.exists():
        raise FileNotFoundError(raw_path)

    img = Image.open(raw_path).convert("RGBA")
    arr = np.array(img)
    h, w = arr.shape[:2]

    # Step 1: Wipe bottom-right 15% x 15% corner clean white
    arr[int(h * 0.85) :, int(w * 0.85) :, :3] = 255
    arr[int(h * 0.85) :, int(w * 0.85) :, 3] = 255

    # Step 2: 4-corner BFS flood-fill on neutral white/near-white background
    r = arr[:, :, 0].astype(np.int32)
    g = arr[:, :, 1].astype(np.int32)
    b = arr[:, :, 2].astype(np.int32)
    min_c = np.minimum(np.minimum(r, g), b)
    max_c = np.maximum(np.maximum(r, g), b)
    sat = max_c - min_c
    is_bg_candidate = (r >= 224) & (g >= 224) & (b >= 224) & (sat <= 26)

    visited = np.zeros((h, w), dtype=bool)
    bg_mask = np.zeros((h, w), dtype=bool)
    q = deque()

    for sx, sy in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
        if is_bg_candidate[sy, sx]:
            visited[sy, sx] = True
            q.append((sy, sx))

    while q:
        y, x = q.popleft()
        bg_mask[y, x] = True
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_candidate[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    arr[bg_mask, 3] = 0

    # Gentle anti-halo on 1px neutral light fringe directly touching transparent bg
    padded_bg = np.pad(bg_mask, 1, mode="constant", constant_values=True)
    adj_bg = (
        padded_bg[:-2, 1:-1]
        | padded_bg[2:, 1:-1]
        | padded_bg[1:-1, :-2]
        | padded_bg[1:-1, 2:]
    )
    light_fringe = (~bg_mask) & adj_bg & (min_c >= 198) & (sat <= 24)
    arr[light_fringe, 3] = 0

    cleaned = Image.fromarray(arr, "RGBA")
    bbox = cleaned.getbbox()
    if bbox:
        cleaned = cleaned.crop(bbox)

    cw, ch = cleaned.size
    inner_h = max(16, target_height - 4)
    inner_w = max(8, int(round(cw * (inner_h / ch))))
    resized = cleaned.resize((inner_w, inner_h), Image.NEAREST)

    final_img = Image.new("RGBA", (inner_w + 4, inner_h + 4), (0, 0, 0, 0))
    final_img.paste(resized, (2, 2))
    final_img.save(out_path, optimize=True)
    print(f"[CAST] {out_path.name} -> {final_img.size}")


def main() -> None:
    sprites_dir = ROOT / "assets" / "sprites"
    for raw_name, out_name, tgt_h in CAST_SPECS:
        extract_clean_sprite(sprites_dir / raw_name, sprites_dir / out_name, tgt_h)


if __name__ == "__main__":
    main()
