from collections import deque
from pathlib import Path
from PIL import Image


def is_bg(r: int, g: int, b: int) -> bool:
    return min(r, g, b) >= 220 and (max(r, g, b) - min(r, g, b)) <= 22


def extract_sprite(src_path: Path, dst_path: Path) -> tuple[int, int]:
    img = Image.open(src_path).convert("RGBA")
    w, h = img.size
    pixels = img.load()

    visited = [[False] * w for _ in range(h)]
    queue: deque[tuple[int, int]] = deque()

    # Seed from all 4 corners and perimeter pixels
    seeds = set()
    for x in range(w):
        seeds.add((x, 0))
        seeds.add((x, h - 1))
    for y in range(h):
        seeds.add((0, y))
        seeds.add((w - 1, y))

    for sx, sy in seeds:
        r, g, b, _ = pixels[sx, sy]
        if is_bg(r, g, b):
            visited[sy][sx] = True
            queue.append((sx, sy))

    while queue:
        x, y = queue.popleft()
        pixels[x, y] = (0, 0, 0, 0)
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, _ = pixels[nx, ny]
                if is_bg(r, g, b):
                    visited[ny][nx] = True
                    queue.append((nx, ny))

    # Clear enclosed pure-white pockets (e.g., between armor arms and waist)
    for y in range(h):
        for x in range(w):
            r, g, b, a = pixels[x, y]
            if a > 0 and r >= 242 and g >= 242 and b >= 242:
                pixels[x, y] = (0, 0, 0, 0)

    # Remove tiny isolated stray speckles or faint bottom-right artifacts outside main sprite
    comp_visited = [[False] * w for _ in range(h)]
    components: list[list[tuple[int, int]]] = []
    for y in range(h):
        for x in range(w):
            if pixels[x, y][3] > 0 and not comp_visited[y][x]:
                comp: list[tuple[int, int]] = []
                cq = deque([(x, y)])
                comp_visited[y][x] = True
                while cq:
                    cx, cy = cq.popleft()
                    comp.append((cx, cy))
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < w and 0 <= ny < h and not comp_visited[ny][nx]:
                            if pixels[nx, ny][3] > 0:
                                comp_visited[ny][nx] = True
                                cq.append((nx, ny))
                components.append(comp)

    if components:
        largest_comp = max(components, key=len)
        for comp in components:
            if comp is largest_comp:
                continue
            in_bottom_right = all(px > 0.78 * w and py > 0.78 * h for px, py in comp)
            if len(comp) < 400 or in_bottom_right:
                for px, py in comp:
                    pixels[px, py] = (0, 0, 0, 0)

    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)

    dst_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(dst_path, format="PNG")
    return img.size


def main() -> None:
    root = Path(__file__).resolve().parent.parent
    jobs = [
        (
            root / "assets/sprites/temple_statue_body_nosword_raw.png",
            root / "assets/sprites/temple_statue_body_nosword.png",
        ),
        (
            root / "assets/sprites/temple_statue_sword_raw.png",
            root / "assets/sprites/temple_statue_sword.png",
        ),
    ]
    for src, dst in jobs:
        size = extract_sprite(src, dst)
        print(f"{dst.relative_to(root)}: {size[0]}x{size[1]}")


if __name__ == "__main__":
    main()
