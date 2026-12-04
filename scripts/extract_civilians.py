"""
Slice assets/sprites/civilians_sheet_raw.png (2 rows x 4 cols) into 8 separate
transparent PNG sprites (assets/sprites/civ_1.png .. civ_8.png) using
4-border flood-fill and tight bounding-box trimming.
"""

from collections import deque
from pathlib import Path
from PIL import Image

INPUT_PATH = Path("assets/sprites/civilians_sheet_raw.png")
OUTPUT_DIR = Path("assets/sprites")


def is_outer_bg(r: int, g: int, b: int) -> bool:
    return min(r, g, b) >= 225 and (max(r, g, b) - min(r, g, b)) <= 24


def extract_cell(cell_img: Image.Image) -> Image.Image:
    img = cell_img.convert("RGBA")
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
    return img


def main():
    if not INPUT_PATH.exists():
        raise FileNotFoundError(f"Missing {INPUT_PATH}")

    sheet = Image.open(INPUT_PATH).convert("RGBA")
    sw, sh = sheet.size
    cols, rows = 4, 2
    cell_w = sw / cols
    cell_h = sh / rows

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    idx = 1
    for r in range(rows):
        for c in range(cols):
            left = round(c * cell_w)
            top = round(r * cell_h)
            right = round((c + 1) * cell_w)
            bottom = round((r + 1) * cell_h)
            cell = sheet.crop((left, top, right, bottom))
            out_img = extract_cell(cell)
            out_path = OUTPUT_DIR / f"civ_{idx}.png"
            out_img.save(out_path, "PNG")
            print(f"Saved {out_path} ({out_img.size[0]}x{out_img.size[1]})")
            idx += 1


if __name__ == "__main__":
    main()
