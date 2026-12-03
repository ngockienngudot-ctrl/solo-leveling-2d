"""
Extract transparent PNG sprites for the 3 Hunter allies from *_raw.png
using 4-border flood-fill on white background and tight bounding-box crop.
"""

from collections import deque
from pathlib import Path
from PIL import Image

SPRITE_DIR = Path("assets/sprites")
TARGETS = [
    ("hunter_leader_raw.png", "hunter_leader.png"),
    ("hunter_fighter_raw.png", "hunter_fighter.png"),
    ("hunter_healer_raw.png", "hunter_healer.png"),
]


def is_outer_white(r: int, g: int, b: int) -> bool:
    return min(r, g, b) >= 220 and (max(r, g, b) - min(r, g, b)) <= 24


def extract_sprite(src_path: Path, dst_path: Path):
    if not src_path.exists():
        raise FileNotFoundError(f"Missing {src_path}")

    img = Image.open(src_path).convert("RGBA")
    w, h = img.size
    px = img.load()

    visited = [[False] * w for _ in range(h)]
    queue = deque()

    for x in range(w):
        for y in (0, h - 1):
            r, g, b, _ = px[x, y]
            if is_outer_white(r, g, b):
                visited[y][x] = True
                queue.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y][x]:
                r, g, b, _ = px[x, y]
                if is_outer_white(r, g, b):
                    visited[y][x] = True
                    queue.append((x, y))

    while queue:
        cx, cy = queue.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, _ = px[nx, ny]
                if is_outer_white(r, g, b):
                    visited[ny][nx] = True
                    queue.append((nx, ny))

    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)

    img.save(dst_path, "PNG")
    print(f"Saved {dst_path} ({img.size[0]}x{img.size[1]})")


def main():
    for src_name, dst_name in TARGETS:
        extract_sprite(SPRITE_DIR / src_name, SPRITE_DIR / dst_name)


if __name__ == "__main__":
    main()
