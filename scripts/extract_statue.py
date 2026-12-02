"""
Extract the Statue of God face/bust from assets/sprites/statue_raw.jpg,
remove the dark background & top/bottom text, and save assets/sprites/statue_of_god.png.
"""

from collections import deque
from pathlib import Path
from PIL import Image

INPUT_PATH = Path("assets/sprites/statue_raw.jpg")
OUTPUT_PATH = Path("assets/sprites/statue_of_god.png")


def is_bg_pixel(r: int, g: int, b: int) -> bool:
    """Detect dark black/purple background pixels outside the blue statue silhouette."""
    brightness = (r + g + b) / 3.0
    # Very dark black/near-black pixels
    if brightness < 24:
        return True
    # Dark purple mist / vignette background (red >= green, low blue-green contrast)
    if brightness < 62 and r >= g and (b - g) < 55 and b < 110:
        return True
    return False


def main():
    if not INPUT_PATH.exists():
        raise FileNotFoundError(f"Missing {INPUT_PATH}")

    src = Image.open(INPUT_PATH).convert("RGBA")
    w, h = src.size

    # Crop out the top "SoloLeveling" logo and bottom silhouette/watermark
    crop_box = (
        int(w * 0.14),
        int(h * 0.22),
        int(w * 0.86),
        int(h * 0.71),
    )
    cropped = src.crop(crop_box)
    cw, ch = cropped.size
    px = cropped.load()

    # Clear detached top-right logo flourish from "SoloLeveling"
    for y in range(int(ch * 0.16)):
        for x in range(int(cw * 0.70), cw):
            px[x, y] = (0, 0, 0, 0)

    # Clear bottom-outer purple mist corners
    for y in range(int(ch * 0.78), ch):
        for x in range(cw):
            if x < cw * 0.10 or x > cw * 0.90:
                px[x, y] = (0, 0, 0, 0)

    # Flood-fill transparent background from all 4 borders
    visited = [[False] * cw for _ in range(ch)]
    q = deque()

    for x in range(cw):
        for y in (0, ch - 1):
            r, g, b, _ = px[x, y]
            if is_bg_pixel(r, g, b):
                visited[y][x] = True
                q.append((x, y))
    for y in range(ch):
        for x in (0, cw - 1):
            if not visited[y][x]:
                r, g, b, _ = px[x, y]
                if is_bg_pixel(r, g, b):
                    visited[y][x] = True
                    q.append((x, y))

    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < cw and 0 <= ny < ch and not visited[ny][nx]:
                r, g, b, _ = px[nx, ny]
                if is_bg_pixel(r, g, b):
                    visited[ny][nx] = True
                    q.append((nx, ny))

    # Keep only the largest connected component (removes floating particles/dots)
    comp_visited = [[False] * cw for _ in range(ch)]
    best_comp = []
    for y in range(ch):
        for x in range(cw):
            if comp_visited[y][x] or px[x, y][3] == 0:
                continue
            comp = []
            cq = deque([(x, y)])
            comp_visited[y][x] = True
            while cq:
                cx, cy = cq.popleft()
                comp.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < cw and 0 <= ny < ch and not comp_visited[ny][nx]:
                        if px[nx, ny][3] > 0:
                            comp_visited[ny][nx] = True
                            cq.append((nx, ny))
            if len(comp) > len(best_comp):
                best_comp = comp

    keep = set(best_comp)
    for y in range(ch):
        for x in range(cw):
            if (x, y) not in keep:
                px[x, y] = (0, 0, 0, 0)

    # Trim transparent margins
    bbox = cropped.getbbox()
    if bbox:
        cropped = cropped.crop(bbox)

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    cropped.save(OUTPUT_PATH, "PNG")
    print(f"Saved {OUTPUT_PATH} ({cropped.size[0]}x{cropped.size[1]})")


if __name__ == "__main__":
    main()
