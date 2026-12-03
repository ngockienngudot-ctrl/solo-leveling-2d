"""
Extract transparent PNG sprites for Sung Jin-Ah (sister_raw.png -> sister.png)
and Jin-Woo's Mother on Hospital Bed (mother_bed_raw.png -> mother_bed.png)
using 4-border flood-fill from white/light-gray backgrounds.
"""

from collections import deque
from pathlib import Path
from PIL import Image


def is_outer_bg(r: int, g: int, b: int, a: int, min_gray: int = 228) -> bool:
    if a < 180:
        return True
    return min(r, g, b) >= min_gray and (max(r, g, b) - min(r, g, b)) <= 24


def extract_sprite(input_path: Path, output_path: Path, min_gray: int = 228, strip_low_alpha: bool = False) -> None:
    if not input_path.exists():
        raise FileNotFoundError(f"Missing {input_path}")

    img = Image.open(input_path).convert("RGBA")
    w, h = img.size
    px = img.load()

    if strip_low_alpha:
        for y in range(h):
            for x in range(w):
                if px[x, y][3] < 180:
                    px[x, y] = (0, 0, 0, 0)

    visited = [[False] * w for _ in range(h)]
    queue = deque()

    for x in range(w):
        for y in (0, h - 1):
            r, g, b, a = px[x, y]
            if is_outer_bg(r, g, b, a, min_gray):
                visited[y][x] = True
                queue.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y][x]:
                r, g, b, a = px[x, y]
                if is_outer_bg(r, g, b, a, min_gray):
                    visited[y][x] = True
                    queue.append((x, y))

    while queue:
        cx, cy = queue.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, a = px[nx, ny]
                if is_outer_bg(r, g, b, a, min_gray):
                    visited[ny][nx] = True
                    queue.append((nx, ny))

    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(output_path, "PNG")
    print(f"Saved {output_path} ({img.size[0]}x{img.size[1]})")


def main():
    extract_sprite(
        Path("assets/sprites/sister_raw.png"),
        Path("assets/sprites/sister.png"),
        min_gray=190,
        strip_low_alpha=True,
    )
    extract_sprite(
        Path("assets/sprites/mother_bed_straight_raw.png"),
        Path("assets/sprites/mother_bed.png"),
        min_gray=228,
        strip_low_alpha=False,
    )


if __name__ == "__main__":
    main()
