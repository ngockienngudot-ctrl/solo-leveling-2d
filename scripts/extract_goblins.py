"""
Extract transparent PNG sprites for Goblin (assets/sprites/goblin.png)
and Hobgoblin Chief (assets/sprites/hobgoblin_chief.png).
"""

from collections import deque
from pathlib import Path
from PIL import Image

SPRITE_DIR = Path("assets/sprites")


def extract_goblin():
    src = SPRITE_DIR / "goblin_raw.jpg"
    dst = SPRITE_DIR / "goblin.png"
    img = Image.open(src).convert("RGBA")
    w, h = img.size
    px = img.load()

    # Sample top-left dark gray background
    bg_r, bg_g, bg_b, _ = px[4, 4]

    # Erase bottom-right orange logo area
    for y in range(int(h * 0.83), h):
        for x in range(int(w * 0.83), w):
            px[x, y] = (0, 0, 0, 0)

    def is_bg(r, g, b):
        return (
            abs(r - bg_r) <= 18
            and abs(g - bg_g) <= 18
            and abs(b - bg_b) <= 18
            and (max(r, g, b) - min(r, g, b)) <= 16
        )

    visited = [[False] * w for _ in range(h)]
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            r, g, b, a = px[x, y]
            if a == 0 or is_bg(r, g, b):
                visited[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y][x]:
                r, g, b, a = px[x, y]
                if a == 0 or is_bg(r, g, b):
                    visited[y][x] = True
                    q.append((x, y))

    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, a = px[nx, ny]
                if a == 0 or is_bg(r, g, b):
                    visited[ny][nx] = True
                    q.append((nx, ny))

    # Clear enclosed dark-gray pockets (e.g., between staff and arm)
    pocket_vis = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0 or pocket_vis[y][x] or not is_bg(r, g, b):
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
                        if na > 0 and is_bg(nr, ng, nb):
                            pocket_vis[ny][nx] = True
                            pq.append((nx, ny))
            if len(comp) >= 25:
                for cx, cy in comp:
                    px[cx, cy] = (0, 0, 0, 0)

    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    img.save(dst, "PNG")
    print(f"Saved {dst} ({img.size[0]}x{img.size[1]})")


def extract_hobgoblin_chief():
    src = SPRITE_DIR / "goblin_king_raw.jpg"
    dst = SPRITE_DIR / "hobgoblin_chief.png"
    img = Image.open(src).convert("RGBA")
    w, h = img.size
    px = img.load()

    # Clear bottom-right faint text watermark
    for y in range(int(h * 0.955), h):
        for x in range(int(w * 0.60), w):
            px[x, y] = (0, 0, 0, 0)

    def is_grid_or_shadow(r, g, b):
        return (max(r, g, b) - min(r, g, b)) <= 24 and min(r, g, b) >= 112

    visited = [[False] * w for _ in range(h)]
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            r, g, b, a = px[x, y]
            if a == 0 or is_grid_or_shadow(r, g, b):
                visited[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y][x]:
                r, g, b, a = px[x, y]
                if a == 0 or is_grid_or_shadow(r, g, b):
                    visited[y][x] = True
                    q.append((x, y))

    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, a = px[nx, ny]
                if a == 0 or is_grid_or_shadow(r, g, b):
                    visited[ny][nx] = True
                    q.append((nx, ny))

    # Clear enclosed light-gray grid pockets (e.g., between staff and cape)
    hpocket_vis = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0 or hpocket_vis[y][x] or not ((max(r, g, b) - min(r, g, b)) <= 16 and min(r, g, b) >= 185):
                continue
            comp = []
            pq = deque([(x, y)])
            hpocket_vis[y][x] = True
            while pq:
                cx, cy = pq.popleft()
                comp.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not hpocket_vis[ny][nx]:
                        nr, ng, nb, na = px[nx, ny]
                        if na > 0 and (max(nr, ng, nb) - min(nr, ng, nb)) <= 16 and min(nr, ng, nb) >= 185:
                            hpocket_vis[ny][nx] = True
                            pq.append((nx, ny))
            if len(comp) >= 40:
                for cx, cy in comp:
                    px[cx, cy] = (0, 0, 0, 0)

    # Keep only largest connected component to remove stray edge pixels
    comp_vis = [[False] * w for _ in range(h)]
    best = []
    for y in range(h):
        for x in range(w):
            if comp_vis[y][x] or px[x, y][3] == 0:
                continue
            comp = []
            cq = deque([(x, y)])
            comp_vis[y][x] = True
            while cq:
                cx, cy = cq.popleft()
                comp.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not comp_vis[ny][nx]:
                        if px[nx, ny][3] > 0:
                            comp_vis[ny][nx] = True
                            cq.append((nx, ny))
            if len(comp) > len(best):
                best = comp

    keep = set(best)
    for y in range(h):
        for x in range(w):
            if (x, y) not in keep:
                px[x, y] = (0, 0, 0, 0)

    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    img.save(dst, "PNG")
    print(f"Saved {dst} ({img.size[0]}x{img.size[1]})")


if __name__ == "__main__":
    extract_goblin()
    extract_hobgoblin_chief()
