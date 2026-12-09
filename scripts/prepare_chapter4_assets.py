"""
Chapter 4 Asset Pipeline (Maps + Sprites + Alignment):
1. Removes the bottom-right 4-point Gemini star from all 4 Chapter 4 maps
   (jinwoo_apartment.png, construction_site_gate.png, crystal_cave_tunnel.png,
   spider_boss_room.png) via exact inverse alpha unblending (zero square seams,
   idempotent across re-runs).
2. Extracts clean transparent PNG sprites from all 7 *_raw.png files:
   - Clears bottom-right 15%x15% corner to pure white (255,255,255) before extraction.
   - Runs 4-border flood-fill (+ enclosed white pocket removal where safe).
   - Trims & preserves crisp pixel outlines using Image.NEAREST.
   - Matches human character scale to assets/sprites/jinwoo.png (height 116px):
     * yoo_jinho.png: 116px tall
     * hwang_dongsuk.png: 124px tall (slightly broader/bulkier)
   - Synchronizes all 3 Giant Spider Boss poses (spider_boss_idle.png,
     spider_boss_slam.png, spider_boss_spit.png) onto an identical canvas size
     anchored at exact bottom-center so pose switches never jitter.
"""

import base64
import zlib
from collections import deque
from pathlib import Path
from PIL import Image


# Exact 48x49 watermark alpha mask measured at x=[1232..1279], y=[623..671] on 1376x768 maps
MASK_X0 = 1232
MASK_Y0 = 623
MASK_W = 48
MASK_H = 49
MASK_B64 = (
    "eJytlr1ywyAQhKnJTFTAC0SFU5BCNYVdiEIqFr//2wShPywdgvN45RkX+g7vnk5gIT6ivmfhCk/N4f8Aw7ID"
    "DCw7gGcY6gIPW41/IUqylge6SlzCY/qgMoHDoroEN2xqq9zsGr7LeJ/wKE/RPaF9OUKHg66besKvC+wZB+655"
    "9z0FB5C0wXtQONBv2dak15yPyGJoIfYSYUu0rFiHj9t0pj+8P3qymjx2hNPcmmJy94iS51QZiysuWk0KkZQl7"
    "1cZdW7/YwVWxDKd7r2qhvBLb5/yAGSmV65hsRDwYPMmaEnMd+XpGBJ7UubXPIofLgeBXza3faGPl15z23S8aj"
    "ZotvdEPEeErJrXFeFx9MoVtQeGMzzQkhfHXaWZS2/JOAc8GN1c2Zx/w8onp0wRTk7/8wF9PA="
)

CHAPTER4_MAPS = [
    "assets/maps/jinwoo_apartment.png",
    "assets/maps/construction_site_gate.png",
    "assets/maps/crystal_cave_tunnel.png",
    "assets/maps/spider_boss_room.png",
]


def _load_star_alpha_grid():
    raw = zlib.decompress(base64.b64decode(MASK_B64))
    return [raw[y * MASK_W : (y + 1) * MASK_W] for y in range(MASK_H)]


def clean_map_gemini_star(map_path_str, alpha_grid):
    p = Path(map_path_str)
    if not p.exists():
        raise FileNotFoundError(f"Missing map: {p}")

    im = Image.open(p).convert("RGB")
    w, h = im.size
    px = im.load()

    # Check if the Gemini star is currently present by comparing bright star core vs surrounding ring
    core_vals = []
    ring_vals = []
    for dy in range(MASK_H):
        for dx in range(MASK_W):
            x = MASK_X0 + dx
            y = MASK_Y0 + dy
            if not (0 <= x < w and 0 <= y < h):
                continue
            r, g, b = px[x, y]
            lum = (r + g + b) / 3.0
            a = alpha_grid[dy][dx]
            if a >= 60 and dx > 8:
                core_vals.append(lum)
            elif a == 0 and dx > 8:
                ring_vals.append(lum)

    avg_core = sum(core_vals) / max(1, len(core_vals))
    avg_ring = sum(ring_vals) / max(1, len(ring_vals))
    if avg_core - avg_ring < 14.0:
        print(f"[SKIP] {p.name} already clean (delta={avg_core - avg_ring:.1f})")
        return

    for dy in range(MASK_H):
        for dx in range(MASK_W):
            a_byte = alpha_grid[dy][dx]
            if a_byte <= 3:
                continue
            x = MASK_X0 + dx
            y = MASK_Y0 + dy
            if not (0 <= x < w and 0 <= y < h):
                continue
            a = min(0.55, a_byte / 255.0)
            r, g, b = px[x, y]
            nr = max(0, min(255, round((r - 255.0 * a) / (1.0 - a))))
            ng = max(0, min(255, round((g - 255.0 * a) / (1.0 - a))))
            nb = max(0, min(255, round((b - 255.0 * a) / (1.0 - a))))
            px[x, y] = (nr, ng, nb)

    im.save(p, "PNG")
    print(f"[MAP CLEANED] {p.name} ({w}x{h}) delta={avg_core - avg_ring:.1f}")


def _is_white_bg(r, g, b, thresh=242, max_chroma=14):
    return r >= thresh and g >= thresh and b >= thresh and (max(r, g, b) - min(r, g, b)) <= max_chroma


def extract_transparent_sprite(
    raw_path_str,
    remove_interior_pockets=False,
    min_pocket_area=45,
    pocket_thresh=242,
):
    raw_path = Path(raw_path_str)
    if not raw_path.exists():
        raise FileNotFoundError(f"Missing raw sprite: {raw_path}")

    im = Image.open(raw_path).convert("RGBA")
    w, h = im.size
    px = im.load()

    # Step 1: Wipe bottom-right 15% x 15% corner to pure white before flood-fill
    wipe_x0 = int(w * 0.85)
    wipe_y0 = int(h * 0.85)
    for y in range(wipe_y0, h):
        for x in range(wipe_x0, w):
            px[x, y] = (255, 255, 255, 255)

    # Step 2: 4-border BFS flood-fill on white background
    visited = bytearray(w * h)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            r, g, b, _ = px[x, y]
            if _is_white_bg(r, g, b) and not visited[y * w + x]:
                visited[y * w + x] = 1
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            r, g, b, _ = px[x, y]
            if _is_white_bg(r, g, b) and not visited[y * w + x]:
                visited[y * w + x] = 1
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not visited[idx]:
                    r, g, b, _ = px[nx, ny]
                    if _is_white_bg(r, g, b):
                        visited[idx] = 1
                        q.append((nx, ny))

    # Step 3: Optionally remove enclosed white background pockets (e.g., between spider legs/webs)
    if remove_interior_pockets:
        comp_vis = bytearray(visited)
        for y in range(h):
            for x in range(w):
                idx = y * w + x
                if comp_vis[idx]:
                    continue
                r, g, b, a = px[x, y]
                if a == 0 or not _is_white_bg(r, g, b, thresh=pocket_thresh, max_chroma=10):
                    continue
                pq = deque([(x, y)])
                comp_vis[idx] = 1
                cells = []
                while pq:
                    cx, cy = pq.popleft()
                    cells.append((cx, cy))
                    for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                        if 0 <= nx < w and 0 <= ny < h:
                            nidx = ny * w + nx
                            if not comp_vis[nidx]:
                                nr, ng, nb, na = px[nx, ny]
                                if na > 0 and _is_white_bg(nr, ng, nb, thresh=pocket_thresh, max_chroma=10):
                                    comp_vis[nidx] = 1
                                    pq.append((nx, ny))
                if len(cells) >= min_pocket_area:
                    for cx, cy in cells:
                        px[cx, cy] = (0, 0, 0, 0)

    # Step 4: Clean near-white anti-aliased fringe pixels bordering transparency
    fringe_clear = []
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if r >= 225 and g >= 225 and b >= 225 and (max(r, g, b) - min(r, g, b)) <= 12:
                if (
                    px[x - 1, y][3] == 0
                    or px[x + 1, y][3] == 0
                    or px[x, y - 1][3] == 0
                    or px[x, y + 1][3] == 0
                ):
                    fringe_clear.append((x, y))
    for fx, fy in fringe_clear:
        px[fx, fy] = (0, 0, 0, 0)

    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    return im


def resize_by_height(im, target_h):
    w, h = im.size
    if h == target_h:
        return im
    target_w = max(1, round(w * (target_h / float(h))))
    return im.resize((target_w, target_h), Image.NEAREST)


def main():
    alpha_grid = _load_star_alpha_grid()
    for map_path in CHAPTER4_MAPS:
        clean_map_gemini_star(map_path, alpha_grid)

    # 1. Human allies matched cleanly to jinwoo.png height (116px)
    yoo = extract_transparent_sprite(
        "assets/sprites/yoo_jinho_raw.png",
        remove_interior_pockets=False,  # Preserve bright silver plate armor highlights
    )
    yoo = resize_by_height(yoo, 116)
    yoo.save("assets/sprites/yoo_jinho.png", "PNG")
    print(f"[SPRITE] yoo_jinho.png -> {yoo.size}")

    hwang = extract_transparent_sprite(
        "assets/sprites/hwang_dongsuk_raw.png",
        remove_interior_pockets=True,
        min_pocket_area=100,
        pocket_thresh=246,
    )
    hwang = resize_by_height(hwang, 124)  # Slightly bulkier/taller than Jin-Woo (116px)
    hwang.save("assets/sprites/hwang_dongsuk.png", "PNG")
    print(f"[SPRITE] hwang_dongsuk.png -> {hwang.size}")

    # 2. Spider Minions (preserve relative scale & crisp black outlines)
    melee = extract_transparent_sprite(
        "assets/sprites/spider_minion_melee_raw.png",
        remove_interior_pockets=True,
        min_pocket_area=120,
        pocket_thresh=244,
    )
    melee = resize_by_height(melee, 124)
    melee.save("assets/sprites/spider_minion_melee.png", "PNG")
    print(f"[SPRITE] spider_minion_melee.png -> {melee.size}")

    toxic = extract_transparent_sprite(
        "assets/sprites/spider_minion_toxic_raw.png",
        remove_interior_pockets=True,
        min_pocket_area=120,
        pocket_thresh=244,
    )
    toxic = resize_by_height(toxic, 134)
    toxic.save("assets/sprites/spider_minion_toxic.png", "PNG")
    print(f"[SPRITE] spider_minion_toxic.png -> {toxic.size}")

    # 3. Giant Spider Boss (3 poses unified onto identical canvas & bottom-center anchor)
    boss_configs = [
        ("spider_boss_idle_raw.png", "spider_boss_idle.png", True, 120),
        ("spider_boss_slam_raw.png", "spider_boss_slam.png", True, 120),
        ("spider_boss_spit_raw.png", "spider_boss_spit.png", True, 45),
    ]
    extracted_bosses = []
    scale = 0.32  # ~862x825 -> ~276x264 crisp pixel boss sprite
    for raw_name, out_name, rem_pockets, min_area in boss_configs:
        im = extract_transparent_sprite(
            f"assets/sprites/{raw_name}",
            remove_interior_pockets=rem_pockets,
            min_pocket_area=min_area,
            pocket_thresh=242,
        )
        sw = max(1, round(im.width * scale))
        sh = max(1, round(im.height * scale))
        im_scaled = im.resize((sw, sh), Image.NEAREST)
        extracted_bosses.append((out_name, im_scaled))

    max_w = max(im.width for _, im in extracted_bosses) + 8
    max_h = max(im.height for _, im in extracted_bosses) + 8
    # Make width even so exact horizontal center stays symmetric
    if max_w % 2 == 1:
        max_w += 1

    for out_name, im_scaled in extracted_bosses:
        canvas = Image.new("RGBA", (max_w, max_h), (0, 0, 0, 0))
        paste_x = (max_w - im_scaled.width) // 2
        paste_y = max_h - im_scaled.height - 2
        canvas.paste(im_scaled, (paste_x, paste_y), im_scaled)
        out_path = Path(f"assets/sprites/{out_name}")
        canvas.save(out_path, "PNG")
        print(f"[BOSS POSE SYNCED] {out_name} -> canvas={canvas.size} anchor=bottom-center")

    # 4. Cave-in collapsed boulders sprite for Spider Boss Room archway
    cave_raw = Path("assets/sprites/cave_in_rocks_raw.png")
    if cave_raw.exists():
        cave_im = extract_transparent_sprite(
            str(cave_raw),
            remove_interior_pockets=True,
            min_pocket_area=18,
            pocket_thresh=245,
        )
        # Scale cleanly to ~280px wide preserving crisp pixel edges via Image.NEAREST
        scale_c = 280.0 / float(cave_im.width)
        cave_im = cave_im.resize(
            (280, max(1, round(cave_im.height * scale_c))),
            Image.NEAREST,
        )
        cave_im.save("assets/sprites/cave_in_rocks.png", "PNG")
        print(f"[SPRITE] cave_in_rocks.png -> {cave_im.size}")


if __name__ == "__main__":
    main()
