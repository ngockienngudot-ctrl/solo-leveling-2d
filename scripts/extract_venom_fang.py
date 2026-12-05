"""Extract crisp transparent PNG for Kasaka's Venom Fang from kasaka_venom_fang_raw.png."""
from collections import deque
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets" / "sprites" / "kasaka_venom_fang_raw.png"
DST = ROOT / "assets" / "sprites" / "kasaka_venom_fang.png"


def is_bg_pixel(r: int, g: int, b: int) -> bool:
    if r >= 235 and g >= 235 and b >= 225:
        return True
    lo = min(r, g, b)
    hi = max(r, g, b)
    return lo >= 220 and (hi - lo) <= 24


def main() -> None:
    im = Image.open(SRC).convert("RGBA")
    w, h = im.size
    px = im.load()

    visited = [[False] * w for _ in range(h)]
    queue = deque()

    for sx, sy in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
        r, g, b, _ = px[sx, sy]
        if is_bg_pixel(r, g, b):
            visited[sy][sx] = True
            queue.append((sx, sy))

    while queue:
        x, y = queue.popleft()
        px[x, y] = (0, 0, 0, 0)
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, _ = px[nx, ny]
                if is_bg_pixel(r, g, b):
                    visited[ny][nx] = True
                    queue.append((nx, ny))

    # Clear enclosed white background pockets (e.g., inside hilt/blade notch)
    for sy in range(h):
        for sx in range(w):
            r, g, b, a = px[sx, sy]
            if a > 0 and r >= 240 and g >= 235 and b >= 225 and not visited[sy][sx]:
                visited[sy][sx] = True
                queue.append((sx, sy))
                while queue:
                    x, y = queue.popleft()
                    px[x, y] = (0, 0, 0, 0)
                    for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                        if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                            nr, ng, nb, na = px[nx, ny]
                            if na > 0 and is_bg_pixel(nr, ng, nb):
                                visited[ny][nx] = True
                                queue.append((nx, ny))

    # Remove faint/semi-transparent watermark traces in bottom-right corner outside weapon
    corner_x0 = int(w * 0.82)
    corner_y0 = int(h * 0.82)
    for y in range(corner_y0, h):
        for x in range(corner_x0, w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if (r >= 170 and g >= 170 and b >= 170 and max(r, g, b) - min(r, g, b) <= 28) or a < 180:
                px[x, y] = (0, 0, 0, 0)

    # One-pass exterior light-halo cleanup touching transparent background
    halo_clear = []
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if r >= 215 and g >= 215 and b >= 215:
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] == 0:
                        halo_clear.append((x, y))
                        break
    for x, y in halo_clear:
        px[x, y] = (0, 0, 0, 0)

    bbox = im.getbbox()
    if bbox:
        cropped = im.crop(bbox)
        cw, ch = cropped.size
        out = Image.new("RGBA", (cw + 4, ch + 4), (0, 0, 0, 0))
        out.paste(cropped, (2, 2))
    else:
        out = im

    out.save(DST, "PNG")
    print(f"Saved {DST.name}: size={out.size}")


if __name__ == "__main__":
    main()
