"""
Extract individual transparent PNG sprites from assets/sprites_raw.jpg
into assets/sprites/ using Pillow.
"""

from collections import deque
from pathlib import Path
from PIL import Image

INPUT_PATH = Path("assets/sprites_raw.jpg")
OUTPUT_DIR = Path("assets/sprites")

MIDDLE_ROW_NAMES = ["bellion", "jima", "tank", "iron", "beru", "jinwoo"]
BOTTOM_ROW_NAMES = ["igris", "greed", "tusk", "kaisel"]


def is_bg_gray(r: int, g: int, b: int, strict: bool = False) -> bool:
    """Return True if pixel matches the neutral gray background (with JPEG tolerance)."""
    avg = (r + g + b) / 3.0
    chroma = max(r, g, b) - min(r, g, b)
    if strict:
        return chroma <= 16 and 76 <= avg <= 114
    return chroma <= 24 and 66 <= avg <= 126


def remove_gray_background(img: Image.Image) -> Image.Image:
    """
    Convert the gray background to transparent using border flood-fill
    plus strict interior-pocket cleanup (e.g., gaps between legs/wings).
    """
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    visited = [[False] * w for _ in range(h)]
    queue = deque()

    for x in range(w):
        for y in (0, h - 1):
            r, g, b, _ = px[x, y]
            if is_bg_gray(r, g, b):
                visited[y][x] = True
                queue.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y][x]:
                r, g, b, _ = px[x, y]
                if is_bg_gray(r, g, b):
                    visited[y][x] = True
                    queue.append((x, y))

    while queue:
        cx, cy = queue.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, _ = px[nx, ny]
                if is_bg_gray(r, g, b):
                    visited[ny][nx] = True
                    queue.append((nx, ny))

    # Clean only enclosed gray background pockets of meaningful size (e.g. between legs/wings),
    # preserving small 1-pixel / few-pixel gray highlights inside hair or armor.
    pocket_visited = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0 or pocket_visited[y][x] or not is_bg_gray(r, g, b, strict=True):
                continue
            comp = []
            q = deque([(x, y)])
            pocket_visited[y][x] = True
            while q:
                cx, cy = q.popleft()
                comp.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not pocket_visited[ny][nx]:
                        nr, ng, nb, na = px[nx, ny]
                        if na > 0 and is_bg_gray(nr, ng, nb, strict=True):
                            pocket_visited[ny][nx] = True
                            q.append((nx, ny))
            if len(comp) >= 20:
                for cx, cy in comp:
                    px[cx, cy] = (0, 0, 0, 0)

    return rgba


def find_sprite_bboxes(row_img: Image.Image, min_pixels: int = 120):
    """Find bounding boxes of separated sprites in a horizontal band."""
    w, h = row_img.size
    px = row_img.load()
    visited = [[False] * w for _ in range(h)]
    boxes = []

    for y in range(h):
        for x in range(w):
            if visited[y][x] or px[x, y][3] == 0:
                continue
            queue = deque([(x, y)])
            visited[y][x] = True
            min_x = max_x = x
            min_y = max_y = y
            count = 0

            while queue:
                cx, cy = queue.popleft()
                count += 1
                if cx < min_x:
                    min_x = cx
                if cx > max_x:
                    max_x = cx
                if cy < min_y:
                    min_y = cy
                if cy > max_y:
                    max_y = cy

                # 2px neighborhood bridges slight anti-aliased/JPEG gaps
                for dy in range(-2, 3):
                    for dx in range(-2, 3):
                        nx, ny = cx + dx, cy + dy
                        if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                            if px[nx, ny][3] > 0:
                                visited[ny][nx] = True
                                queue.append((nx, ny))

            if count >= min_pixels:
                boxes.append((min_x, min_y, max_x + 1, max_y + 1))

    boxes.sort(key=lambda b: b[0])
    return boxes


def main():
    if not INPUT_PATH.exists():
        raise FileNotFoundError(f"Missing input image: {INPUT_PATH}")

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    src = Image.open(INPUT_PATH).convert("RGB")
    w, _ = src.size

    bands = [
        ("middle", src.crop((0, 160, w, 357)), MIDDLE_ROW_NAMES),
        ("bottom", src.crop((0, 365, w, 727)), BOTTOM_ROW_NAMES),
    ]

    saved = []
    for band_name, band_img, names in bands:
        clean_band = remove_gray_background(band_img)
        boxes = find_sprite_bboxes(clean_band)
        print(f"[{band_name}] Found {len(boxes)} sprites (expected {len(names)})")

        for idx, bbox in enumerate(boxes):
            name = names[idx] if idx < len(names) else f"{band_name}_{idx}"
            sprite = clean_band.crop(bbox)
            out_path = OUTPUT_DIR / f"{name}.png"
            sprite.save(out_path, "PNG")
            saved.append((out_path, sprite.size))
            print(f"  Saved {out_path} ({sprite.size[0]}x{sprite.size[1]})")

    print(f"Done! Extracted {len(saved)} sprites.")


if __name__ == "__main__":
    main()
