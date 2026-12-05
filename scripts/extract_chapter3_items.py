"""Extract system_chest.png from system_chest_raw.png and generate crisp pixel-art dungeon_key.png."""
from collections import deque
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CHEST_SRC = ROOT / "assets" / "sprites" / "system_chest_raw.png"
CHEST_DST = ROOT / "assets" / "sprites" / "system_chest.png"
KEY_DST = ROOT / "assets" / "sprites" / "dungeon_key.png"


def is_bg_pixel(r: int, g: int, b: int) -> bool:
    if r >= 235 and g >= 235 and b >= 235:
        return True
    lo = min(r, g, b)
    hi = max(r, g, b)
    return lo >= 220 and (hi - lo) <= 20


def extract_chest() -> None:
    im = Image.open(CHEST_SRC).convert("RGBA")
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

    # Clean faint watermark / loose corner pixels at bottom-right outside chest body
    cx0, cy0 = int(w * 0.82), int(h * 0.82)
    for y in range(cy0, h):
        for x in range(cx0, w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if (r >= 175 and g >= 175 and b >= 175 and max(r, g, b) - min(r, g, b) <= 26) or a < 180:
                px[x, y] = (0, 0, 0, 0)

    # 1-pass exterior light-halo cleanup touching transparent background
    halo_clear = []
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if r >= 218 and g >= 218 and b >= 218 and max(r, g, b) - min(r, g, b) <= 22:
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

    out.save(CHEST_DST, "PNG")
    print(f"Saved {CHEST_DST.name}: size={out.size}")


def create_dungeon_key() -> None:
    # Crisp 28x28 pixel-art System Dungeon Key matching Solo Leveling cyan-blue / steel palette
    # Legend:
    # . = transparent
    # k = dark outline (#050810)
    # d = dark slate (#1e293b)
    # m = mid steel (#475569)
    # s = light silver (#94a3b8)
    # h = bright steel highlight (#cbd5e1)
    # c = deep cyan (#0284c7)
    # b = glowing cyan (#38bdf8)
    # w = rune core white-cyan (#e0f2fe)
    art = [
        "............................",
        "......kkkkkk................",
        "....kkhhhhsskk..............",
        "...khhssmmmdsskk............",
        "..khsmdkbbbkdmshk...........",
        "..khmdkbwwwbkdmhk...........",
        ".khsdkbwwwwwbkdshk..........",
        ".khsdkbwcccwbkdshk..........",
        ".khmdkbwwwwwbkdmhk..........",
        "..khsdkbwwwbkdshk...........",
        "..khmddkbbbkdmmhk...........",
        "...kssmdkkkdmsskhk..........",
        "....kksmmmmsskhhsdk.........",
        "......kkkkkk.kssmmk.........",
        ".............kdmssmk........",
        "..............kdmssmk.......",
        "...............kdmssmk......",
        "................kdmssmk.....",
        ".................kdmssmk....",
        "..................kdmssmk...",
        "................kkkdmssmk...",
        "...............kbbbdmssmk...",
        "...............kcck.kdmssk..",
        "................kk.kbbbmhk..",
        "...................kccckhk..",
        "....................kkkkk...",
        "............................",
        "............................",
    ]
    palette = {
        ".": (0, 0, 0, 0),
        "k": (5, 8, 16, 255),
        "d": (30, 41, 59, 255),
        "m": (71, 85, 105, 255),
        "s": (148, 163, 184, 255),
        "h": (203, 213, 225, 255),
        "c": (2, 132, 199, 255),
        "b": (56, 189, 248, 255),
        "w": (224, 242, 254, 255),
    }

    h = len(art)
    w = len(art[0])
    small = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = small.load()
    for y, row in enumerate(art):
        for x, ch in enumerate(row):
            px[x, y] = palette[ch]

    bbox = small.getbbox()
    if bbox:
        small = small.crop(bbox)
    sw, sh = small.size
    upscaled = small.resize((sw * 10, sh * 10), Image.Resampling.NEAREST)
    out = Image.new("RGBA", (upscaled.width + 4, upscaled.height + 4), (0, 0, 0, 0))
    out.paste(upscaled, (2, 2))
    out.save(KEY_DST, "PNG")
    print(f"Saved {KEY_DST.name}: size={out.size}")


if __name__ == "__main__":
    extract_chest()
    create_dungeon_key()
