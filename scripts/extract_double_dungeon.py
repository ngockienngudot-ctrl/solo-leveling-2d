"""
Extract transparent PNG sprites for Double Dungeon:
1. assets/sprites/temple_door_open_raw.png -> assets/sprites/temple_door_open.png
2. assets/sprites/statue_of_god_calm_raw.png -> assets/sprites/statue_of_god_calm.png
3. assets/sprites/statue_of_god_smile_raw.png -> assets/sprites/statue_of_god_smile.png

Uses 4-border flood-fill and clears enclosed white pockets inside the upper halo
of both Statue of God sprites, then crops both Boss sprites to their shared union
bounding box so transitioning Phase 1 -> Phase 2 causes zero alignment jump.
"""

from collections import deque
from pathlib import Path
from PIL import Image


def is_outer_bg(r: int, g: int, b: int) -> bool:
    return min(r, g, b) >= 225 and (max(r, g, b) - min(r, g, b)) <= 24


def flood_clear_background(img: Image.Image, clear_upper_pockets: bool = False) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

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

    if clear_upper_pockets:
        max_y = int(h * 0.26)
        p_vis = [[False] * w for _ in range(max_y)]
        for y in range(max_y):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a == 0 or p_vis[y][x] or not is_outer_bg(r, g, b):
                    continue
                comp = []
                pq = deque([(x, y)])
                p_vis[y][x] = True
                while pq:
                    cx, cy = pq.popleft()
                    comp.append((cx, cy))
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < w and 0 <= ny < max_y and not p_vis[ny][nx]:
                            nr, ng, nb, na = px[nx, ny]
                            if na > 0 and is_outer_bg(nr, ng, nb):
                                p_vis[ny][nx] = True
                                pq.append((nx, ny))
                # Clear enclosed halo pockets without touching tiny specular highlights
                if 30 <= len(comp) <= int(w * h * 0.08):
                    for cx, cy in comp:
                        px[cx, cy] = (0, 0, 0, 0)

    return rgba


def main():
    door_raw = Path("assets/sprites/temple_door_open_raw.png")
    calm_raw = Path("assets/sprites/statue_of_god_calm_raw.png")
    smile_raw = Path("assets/sprites/statue_of_god_smile_raw.png")

    for p in (door_raw, calm_raw, smile_raw):
        if not p.exists():
            raise FileNotFoundError(f"Missing {p}")

    door_img = flood_clear_background(Image.open(door_raw), clear_upper_pockets=False)
    door_bbox = door_img.getbbox()
    if door_bbox:
        door_img = door_img.crop(door_bbox)
    door_out = Path("assets/sprites/temple_door_open.png")
    door_img.save(door_out, "PNG")
    print(f"Saved {door_out} ({door_img.size[0]}x{door_img.size[1]})")

    calm_img = flood_clear_background(Image.open(calm_raw), clear_upper_pockets=True)
    smile_img = flood_clear_background(Image.open(smile_raw), clear_upper_pockets=True)

    # Ensure identical canvas size and shared union bounding box
    if calm_img.size != smile_img.size:
        w = max(calm_img.size[0], smile_img.size[0])
        h = max(calm_img.size[1], smile_img.size[1])
        c_pad = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        s_pad = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        c_pad.paste(calm_img, (0, 0))
        s_pad.paste(smile_img, (0, 0))
        calm_img, smile_img = c_pad, s_pad

    cb = calm_img.getbbox()
    sb = smile_img.getbbox()
    if cb and sb:
        union_bbox = (min(cb[0], sb[0]), min(cb[1], sb[1]), max(cb[2], sb[2]), max(cb[3], sb[3]))
        calm_img = calm_img.crop(union_bbox)
        smile_img = smile_img.crop(union_bbox)

    calm_out = Path("assets/sprites/statue_of_god_calm.png")
    smile_out = Path("assets/sprites/statue_of_god_smile.png")
    calm_img.save(calm_out, "PNG")
    smile_img.save(smile_out, "PNG")
    print(f"Saved {calm_out} ({calm_img.size[0]}x{calm_img.size[1]})")
    print(f"Saved {smile_out} ({smile_img.size[0]}x{smile_img.size[1]})")


if __name__ == "__main__":
    main()
