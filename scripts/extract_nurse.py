"""
Extract the pixel-art Nurse NPC sprite from assets/sprites/nurse_raw.jpg,
remove the white background & light gray watermarks outside the black outline,
and save tightly cropped to assets/sprites/nurse.png.
"""

from collections import deque
from pathlib import Path
from PIL import Image

INPUT_PATH = Path("assets/sprites/nurse_raw.jpg")
OUTPUT_PATH = Path("assets/sprites/nurse.png")


def is_outer_bg(r: int, g: int, b: int) -> bool:
    """Match white background and faint light-gray watermark pixels outside the sprite."""
    return min(r, g, b) >= 205 and (max(r, g, b) - min(r, g, b)) <= 24


def main():
    if not INPUT_PATH.exists():
        raise FileNotFoundError(f"Missing {INPUT_PATH}")

    src = Image.open(INPUT_PATH).convert("RGBA")
    w, h = src.size

    # Crop central region to exclude left-edge vertical watermark text
    cropped = src.crop((int(w * 0.20), int(h * 0.12), int(w * 0.80), int(h * 0.90)))
    cw, ch = cropped.size
    px = cropped.load()

    visited = [[False] * cw for _ in range(ch)]
    queue = deque()

    for x in range(cw):
        for y in (0, ch - 1):
            r, g, b, _ = px[x, y]
            if is_outer_bg(r, g, b):
                visited[y][x] = True
                queue.append((x, y))
    for y in range(ch):
        for x in (0, cw - 1):
            if not visited[y][x]:
                r, g, b, _ = px[x, y]
                if is_outer_bg(r, g, b):
                    visited[y][x] = True
                    queue.append((x, y))

    # Flood-fill stops at the dark outline, preserving white hat & dress inside
    while queue:
        cx, cy = queue.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < cw and 0 <= ny < ch and not visited[ny][nx]:
                r, g, b, _ = px[nx, ny]
                if is_outer_bg(r, g, b):
                    visited[ny][nx] = True
                    queue.append((nx, ny))

    bbox = cropped.getbbox()
    if bbox:
        cropped = cropped.crop(bbox)

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    cropped.save(OUTPUT_PATH, "PNG")
    print(f"Saved {OUTPUT_PATH} ({cropped.size[0]}x{cropped.size[1]})")


if __name__ == "__main__":
    main()
