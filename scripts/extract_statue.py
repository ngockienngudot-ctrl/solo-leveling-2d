"""
Extract transparent PNG sprite for Temple Sub-Statue from assets/sprites/temple_statue_raw.png
into assets/sprites/temple_statue.png using 4-border flood-fill.
"""

from collections import deque
from pathlib import Path
from PIL import Image

INPUT_PATH = Path("assets/sprites/temple_statue_raw.png")
OUTPUT_PATH = Path("assets/sprites/temple_statue.png")


def is_outer_bg(r: int, g: int, b: int) -> bool:
    return min(r, g, b) >= 225 and (max(r, g, b) - min(r, g, b)) <= 24


def main():
    if not INPUT_PATH.exists():
        raise FileNotFoundError(f"Missing {INPUT_PATH}")

    img = Image.open(INPUT_PATH).convert("RGBA")
    w, h = img.size
    px = img.load()

    visited = [[False] * w for _ in range(h)]
    queue = deque()

    for x in range(w):
        for y in (0, h - 1):
            r, g, b, _ = px[x, y]
            if is_outer_bg(r, g, b):
                visited[y][x] = True
                queue.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y][x]:
                r, g, b, _ = px[x, y]
                if is_outer_bg(r, g, b):
                    visited[y][x] = True
                    queue.append((x, y))

    while queue:
        cx, cy = queue.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, _ = px[nx, ny]
                if is_outer_bg(r, g, b):
                    visited[ny][nx] = True
                    queue.append((nx, ny))

    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUTPUT_PATH, "PNG")
    print(f"Saved {OUTPUT_PATH} ({img.size[0]}x{img.size[1]})")


if __name__ == "__main__":
    main()
