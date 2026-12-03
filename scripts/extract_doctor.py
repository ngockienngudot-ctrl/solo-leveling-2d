"""
Extract transparent PNG sprite for Doctor NPC from assets/sprites/doctor_raw.png
into assets/sprites/doctor.png using 4-border flood-fill.
"""

from collections import deque
from pathlib import Path
from PIL import Image

INPUT_PATH = Path("assets/sprites/doctor_raw.png")
OUTPUT_PATH = Path("assets/sprites/doctor.png")


def is_outer_bg(r: int, g: int, b: int) -> bool:
    # White/light-gray checkerboard outside the closed dark outline
    if min(r, g, b) >= 205 and (max(r, g, b) - min(r, g, b)) <= 24:
        return True
    return False


def main():
    if not INPUT_PATH.exists():
        raise FileNotFoundError(f"Missing {INPUT_PATH}")

    img = Image.open(INPUT_PATH).convert("RGBA")
    w, h = img.size

    # Crop slightly above the bottom teal ground shadow
    img = img.crop((0, 0, w, int(h * 0.935)))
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

    # Clear enclosed checkerboard pocket between legs if any
    pocket_vis = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0 or pocket_vis[y][x] or not is_outer_bg(r, g, b):
                continue
            comp = []
            pq = deque([(x, y)])
            pocket_vis[y][x] = True
            while pq:
                cx, cy = pq.popleft()
                comp.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not pocket_vis[ny][nx]:
                        nr, ng, nb, na = px[nx, ny]
                        if na > 0 and is_outer_bg(nr, ng, nb):
                            pocket_vis[ny][nx] = True
                            pq.append((nx, ny))
            # Only small inner pockets (leg gap), not the large white lab coat
            if 20 <= len(comp) <= 6000 and y > h * 0.72:
                for cx, cy in comp:
                    px[cx, cy] = (0, 0, 0, 0)

    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUTPUT_PATH, "PNG")
    print(f"Saved {OUTPUT_PATH} ({img.size[0]}x{img.size[1]})")


if __name__ == "__main__":
    main()
