from collections import deque
from pathlib import Path
from PIL import Image


def make_feather_mask(width: int, height: int, feather: int = 10) -> Image.Image:
    mask = Image.new("L", (width, height), 255)
    mpx = mask.load()
    if feather <= 0:
        return mask
    for y in range(height):
        dy = min(y + 1, height - y)
        ay = min(1.0, dy / feather)
        for x in range(width):
            dx = min(x + 1, width - x)
            ax = min(1.0, dx / feather)
            mpx[x, y] = int(255 * min(ax, ay))
    return mask


def feathered_patch(
    img: Image.Image,
    src_box: tuple[int, int, int, int],
    dst_xy: tuple[int, int],
    feather: int = 12,
    flip_x: bool = False,
) -> None:
    patch = img.crop(src_box)
    if flip_x:
        patch = patch.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    mask = make_feather_mask(patch.width, patch.height, feather)
    img.paste(patch, dst_xy, mask)


def clean_hapjeong_maps(root: Path) -> None:
    # 1. Zone 1 (1376x768): star cluster around (1233..1278, 621..670) in bottom-right dark crater
    z1_path = root / "assets/maps/hapjeong_zone1.png"
    z1 = Image.open(z1_path).convert("RGBA")
    # Dark crater patch directly below/left blended smoothly over the star
    feathered_patch(z1, (1192, 668, 1280, 744), (1214, 608), feather=12, flip_x=False)
    # Darken/blend top-right corner of the crater slightly from neighboring rubble
    feathered_patch(z1, (1276, 616, 1308, 668), (1256, 616), feather=10, flip_x=True)
    z1.convert("RGB").save(z1_path, format="PNG")
    print(f"Cleaned {z1_path.name}: {z1.size}")

    # 2. Zone 2 (1376x768): star cluster around (1215..1261, 658..680) on right floor puddle
    z2_path = root / "assets/maps/hapjeong_zone2.png"
    z2 = Image.open(z2_path).convert("RGBA")
    feathered_patch(z2, (1192, 520, 1298, 610), (1192, 616), feather=12, flip_x=False)
    z2.convert("RGB").save(z2_path, format="PNG")
    print(f"Cleaned {z2_path.name}: {z2.size}")

    # 3. Zone 3 Boss Room (1376x768): star cluster around (1193..1279, 608..671) on right rail track
    z3_path = root / "assets/maps/hapjeong_boss_room.png"
    z3 = Image.open(z3_path).convert("RGBA")
    w, _ = z3.size
    # Mirror symmetric left railroad track/water cleanly onto bottom-right
    feathered_patch(z3, (w - 1300, 598, w - 1184, 688), (1184, 598), feather=12, flip_x=True)
    z3.convert("RGB").save(z3_path, format="PNG")
    print(f"Cleaned {z3_path.name}: {z3.size}")


def is_white_bg(r: int, g: int, b: int) -> bool:
    return min(r, g, b) >= 224 and (max(r, g, b) - min(r, g, b)) <= 22


def remove_kasaka_coil_star(img: Image.Image) -> None:
    """
    Remove the 4-point Gemini star centered near (908, 908) on Kasaka's bottom-right coil
    and clean any faint outer gray star fringes without disturbing black pixel outlines.
    """
    w, h = img.size
    orig = img.copy()
    opx = orig.load()
    px = img.load()

    # 1. Clear faint neutral-gray watermark remnants outside black outline in bottom-right 14%
    for y in range(int(h * 0.86), h):
        for x in range(int(w * 0.86), w):
            r, g, b, _ = opx[x, y]
            sat = max(r, g, b) - min(r, g, b)
            if sat <= 28 and min(r, g, b) >= 95:
                px[x, y] = (255, 255, 255, 255)

    # 2. Clone dark-blue coil scales around (cx=908, cy=908) using a clean neighbor sample
    clean_pool = []
    for sy in range(890, 945):
        for sx in range(840, 882):
            r, g, b, _ = opx[sx, sy]
            if b - r >= 22 and 24 <= min(r, g, b) <= 75 and max(r, g, b) <= 105:
                clean_pool.append((r, g, b, 255))
    fallback_blue = (17, 53, 98, 255)

    # 3. Replace ALL non-outline pixels inside the star mask centered at (908, 908)
    cx, cy = 908, 908
    for y in range(880, 940):
        for x in range(880, 940):
            dist = abs(x - cx) / 28.0 + abs(y - cy) / 28.0
            if dist > 1.15:
                continue
            r, g, b, _ = opx[x, y]
            if is_white_bg(r, g, b) or max(r, g, b) < 42:
                continue
            if dist <= 0.96 or (b - r) < 34 or min(r, g, b) > 65:
                if clean_pool:
                    idx = ((x * 17 + y * 31) ^ (x * 7)) % len(clean_pool)
                    px[x, y] = clean_pool[idx]
                else:
                    px[x, y] = fallback_blue


def flood_extract_sprite(src_path: Path, is_kasaka: bool) -> Image.Image:
    img = Image.open(src_path).convert("RGBA")
    w, h = img.size
    px = img.load()

    if is_kasaka:
        remove_kasaka_coil_star(img)
    else:
        # Clear bottom-right 14% x 14% completely outside Lycan body to pure white
        x_cut = int(w * 0.86)
        y_cut = int(h * 0.86)
        for y in range(y_cut, h):
            for x in range(x_cut, w):
                px[x, y] = (255, 255, 255, 255)

    # Exterior 4-corner + perimeter flood-fill
    visited = [[False] * w for _ in range(h)]
    queue: deque[tuple[int, int]] = deque()
    for x in range(w):
        for sy in (0, h - 1):
            r, g, b, _ = px[x, sy]
            if not visited[sy][x] and is_white_bg(r, g, b):
                visited[sy][x] = True
                queue.append((x, sy))
    for y in range(h):
        for sx in (0, w - 1):
            r, g, b, _ = px[sx, y]
            if not visited[y][sx] and is_white_bg(r, g, b):
                visited[y][sx] = True
                queue.append((sx, y))

    while queue:
        cx, cy = queue.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, _ = px[nx, ny]
                if is_white_bg(r, g, b):
                    visited[ny][nx] = True
                    queue.append((nx, ny))

    # Clear ONLY large enclosed background white pockets (e.g. inside coils or under belly)
    # Preserves small white teeth, claws, and saliva droplets!
    wp_visited = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and not wp_visited[y][x] and min(r, g, b) >= 238 and (max(r, g, b) - min(r, g, b)) <= 16:
                comp: list[tuple[int, int]] = []
                wq = deque([(x, y)])
                wp_visited[y][x] = True
                while wq:
                    cx, cy = wq.popleft()
                    comp.append((cx, cy))
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < w and 0 <= ny < h and not wp_visited[ny][nx]:
                            nr, ng, nb, na = px[nx, ny]
                            if na > 0 and min(nr, ng, nb) >= 238 and (max(nr, ng, nb) - min(nr, ng, nb)) <= 16:
                                wp_visited[ny][nx] = True
                                wq.append((nx, ny))
                if len(comp) >= 600:
                    for cx, cy in comp:
                        px[cx, cy] = (0, 0, 0, 0)

    # Remove tiny isolated opaque noise specks outside main creature body
    comp_visited = [[False] * w for _ in range(h)]
    components: list[list[tuple[int, int]]] = []
    for y in range(h):
        for x in range(w):
            if px[x, y][3] > 0 and not comp_visited[y][x]:
                comp: list[tuple[int, int]] = []
                cq = deque([(x, y)])
                comp_visited[y][x] = True
                while cq:
                    cx, cy = cq.popleft()
                    comp.append((cx, cy))
                    for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                        if 0 <= nx < w and 0 <= ny < h and not comp_visited[ny][nx]:
                            if px[nx, ny][3] > 0:
                                comp_visited[ny][nx] = True
                                cq.append((nx, ny))
                components.append(comp)

    if components:
        main_comp = max(components, key=len)
        for comp in components:
            if comp is main_comp:
                continue
            if len(comp) < 400:
                for cx, cy in comp:
                    px[cx, cy] = (0, 0, 0, 0)

    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    return img


def align_and_save_group(
    root: Path,
    pairs: list[tuple[str, str]],
    is_kasaka: bool,
) -> None:
    extracted: list[tuple[str, Image.Image]] = []
    for src_rel, dst_rel in pairs:
        im = flood_extract_sprite(root / src_rel, is_kasaka=is_kasaka)
        extracted.append((dst_rel, im))

    max_w = max(im.width for _, im in extracted)
    max_h = max(im.height for _, im in extracted)

    for dst_rel, im in extracted:
        canvas = Image.new("RGBA", (max_w, max_h), (0, 0, 0, 0))
        paste_x = (max_w - im.width) // 2
        paste_y = max_h - im.height
        canvas.paste(im, (paste_x, paste_y), im)
        out_path = root / dst_rel
        out_path.parent.mkdir(parents=True, exist_ok=True)
        canvas.save(out_path, format="PNG")
        print(f"Saved {dst_rel}: trimmed={im.size} -> aligned={canvas.size}")


def main() -> None:
    root = Path(__file__).resolve().parent.parent
    clean_hapjeong_maps(root)

    align_and_save_group(
        root,
        [
            ("assets/sprites/lycan_wolf_raw.png", "assets/sprites/lycan_wolf.png"),
            ("assets/sprites/lycan_crouch_raw.png", "assets/sprites/lycan_crouch.png"),
            ("assets/sprites/lycan_pounce_raw.png", "assets/sprites/lycan_pounce.png"),
        ],
        is_kasaka=False,
    )

    align_and_save_group(
        root,
        [
            ("assets/sprites/kasaka_boss_raw.png", "assets/sprites/kasaka_boss.png"),
            ("assets/sprites/kasaka_lunge_raw.png", "assets/sprites/kasaka_lunge.png"),
            ("assets/sprites/kasaka_spit_raw.png", "assets/sprites/kasaka_spit.png"),
            ("assets/sprites/kasaka_slam_raw.png", "assets/sprites/kasaka_slam.png"),
        ],
        is_kasaka=True,
    )


if __name__ == "__main__":
    main()
