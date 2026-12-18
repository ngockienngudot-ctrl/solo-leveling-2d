"""Clean Gemini watermarks and extract crisp transparent sprites for Chapter 7 Part 2."""
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
MAPS_DIR = ROOT / "assets" / "maps"
SPRITES_DIR = ROOT / "assets" / "sprites"


def _find_star_center(corner_arr: np.ndarray, corner_x0: int, corner_y0: int, w: int, h: int):
    r = corner_arr[:, :, 0].astype(np.int32)
    g = corner_arr[:, :, 1].astype(np.int32)
    b = corner_arr[:, :, 2].astype(np.int32)
    lo = np.minimum(np.minimum(r, g), b)
    hi = np.maximum(np.maximum(r, g), b)
    neutral_bright = np.where((hi - lo) <= 34, lo, 0)

    def_x = round(w * (2600 / 2720)) - corner_x0
    def_y = round(h * (1410 / 1530)) - corner_y0
    win = 60
    y0 = max(0, def_y - win)
    y1 = min(corner_arr.shape[0], def_y + win)
    x0 = max(0, def_x - win)
    x1 = min(corner_arr.shape[1], def_x + win)
    sub = neutral_bright[y0:y1, x0:x1]
    if sub.size == 0 or int(sub.max()) < 90:
        return None
    thresh = max(90, int(sub.max()) - 28)
    ys, xs = np.where(sub >= thresh)
    if xs.size < 10:
        return None
    return corner_x0 + x0 + int(round(float(xs.mean()))), corner_y0 + y0 + int(round(float(ys.mean())))


def clean_staging_map() -> str:
    path = MAPS_DIR / "c_rank_gate_staging_industrial.png"
    im = Image.open(path).convert("RGB")
    w, h = im.size
    arr = np.asarray(im)

    cx0 = int(w * 0.88)
    cy0 = int(h * 0.88)
    hit = _find_star_center(arr[cy0:h, cx0:w], cx0, cy0, w, h)
    if hit is None:
        im.save(path, format="PNG")
        return f"{path.name}: no corner star found, saved PNG {w}x{h}"

    sx, sy = hit
    r = max(36, round(h * 46 / 1530))
    x0 = max(0, min(w - 2 * r, sx - r))
    y0 = max(0, min(h - 2 * r, sy - r))
    pw = ph = 2 * r

    target = arr[y0 : y0 + ph, x0 : x0 + pw].astype(np.float32)
    border = np.zeros((ph, pw), dtype=bool)
    bw = 8
    border[:bw, :] = True
    border[-bw:, :] = True
    border[:, :bw] = True
    border[:, -bw:] = True

    candidates = [
        (x0 - pw - 10, y0),  # Left horizontal neighbor keeps curb & sidewalk horizontal continuity
        (x0 + pw + 10, y0),
        (x0, y0 - ph - 10),
    ]
    best_patch = None
    best_err = float("inf")
    for dx, dy in candidates:
        if dx < 0 or dy < 0 or dx + pw > w or dy + ph > h:
            continue
        donor = arr[dy : dy + ph, dx : dx + pw].astype(np.float32)
        err = float(np.abs(donor[border] - target[border]).mean())
        if err < best_err:
            best_err = err
            best_patch = arr[dy : dy + ph, dx : dx + pw]

    donor_img = Image.fromarray(best_patch, "RGB")
    tile = im.crop((x0, y0, x0 + pw, y0 + ph))
    mask = Image.new("L", (pw, ph), 0)
    ImageDraw.Draw(mask).ellipse((6, 6, pw - 6, ph - 6), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(6))
    tile.paste(donor_img, (0, 0), mask=mask)
    im.paste(tile, (x0, y0))
    im.save(path, format="PNG")
    return f"{path.name}: patched star at ({sx},{sy}) r={r}, saved PNG {w}x{h}"


def extract_sprite(raw_name: str, out_name: str) -> str:
    raw_path = SPRITES_DIR / raw_name
    out_path = SPRITES_DIR / out_name
    im = Image.open(raw_path).convert("RGBA")
    arr = np.array(im, dtype=np.uint8)
    h, w = arr.shape[:2]

    # Clear bottom-right 14% x 14% watermark zone to pure white before exterior BFS
    wx0 = int(w * 0.86)
    wy0 = int(h * 0.86)
    arr[wy0:h, wx0:w, 0:3] = 255
    arr[wy0:h, wx0:w, 3] = 255

    rgb = arr[:, :, :3].astype(np.int32)
    lo = rgb.min(axis=2)
    hi = rgb.max(axis=2)
    is_bg_cand = (lo >= 228) & ((hi - lo) <= 26)

    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if is_bg_cand[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_bg_cand[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    arr[visited, 3] = 0

    # 1-pass neutral light anti-fringe cleanup strictly adjacent to transparent exterior
    alpha0 = arr[:, :, 3] == 0
    adj = np.zeros((h, w), dtype=bool)
    adj[1:, :] |= alpha0[:-1, :]
    adj[:-1, :] |= alpha0[1:, :]
    adj[:, 1:] |= alpha0[:, :-1]
    adj[:, :-1] |= alpha0[:, 1:]
    fringe = adj & (~alpha0) & (lo >= 205) & ((hi - lo) <= 28)
    arr[fringe, 3] = 0

    # Trim tightly with 2px padding
    ys, xs = np.where(arr[:, :, 3] > 10)
    x_min = max(0, int(xs.min()) - 2)
    y_min = max(0, int(ys.min()) - 2)
    x_max = min(w, int(xs.max()) + 3)
    y_max = min(h, int(ys.max()) + 3)
    trimmed = Image.fromarray(arr[y_min:y_max, x_min:x_max], "RGBA")
    trimmed.save(out_path, format="PNG")
    return f"{out_path.name}: extracted {trimmed.size[0]}x{trimmed.size[1]} PNG RGBA"


if __name__ == "__main__":
    print(clean_staging_map(), flush=True)
    print(extract_sprite("ahn_sangmin_raw.png", "ahn_sangmin.png"), flush=True)
    print(extract_sprite("raid_camp_mat_raw.png", "raid_camp_mat.png"), flush=True)
