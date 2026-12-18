"""Clean bottom-right Gemini 4-point star watermarks on all 6 new Chapter 7 maps."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1] / "assets" / "maps"

MAPS = (
    "c_rank_ancient_ruins",
    "c_rank_amber_mine",
    "boss_arena_ice",
    "boss_arena_lightning",
    "boss_arena_water",
    "boss_arena_fire",
)


def _find_star_center(corner_arr: np.ndarray, corner_x0: int, corner_y0: int):
    """Locate the bright low-saturation Gemini star center inside the bottom-right 12% x 12%."""
    r = corner_arr[:, :, 0].astype(np.int32)
    g = corner_arr[:, :, 1].astype(np.int32)
    b = corner_arr[:, :, 2].astype(np.int32)
    lo = np.minimum(np.minimum(r, g), b)
    hi = np.maximum(np.maximum(r, g), b)
    # Gemini star core is bright neutral gray/white; ignore colored ice/lava edges
    neutral_bright = np.where((hi - lo) <= 32, lo, 0)
    # Default expected anchor around (2600, 1410) on 2720x1530
    def_x = round(corner_arr.shape[1] * (2600 - corner_x0) / max(1, 2720 - corner_x0))
    def_y = round(corner_arr.shape[0] * (1410 - corner_y0) / max(1, 1530 - corner_y0))

    # Search small window around expected anchor
    win = 48
    y0 = max(0, def_y - win)
    y1 = min(corner_arr.shape[0], def_y + win)
    x0 = max(0, def_x - win)
    x1 = min(corner_arr.shape[1], def_x + win)
    sub = neutral_bright[y0:y1, x0:x1]
    if sub.size == 0 or int(sub.max()) < 85:
        return None
    # Centroid of top bright pixels in window
    thresh = max(85, int(sub.max()) - 25)
    ys, xs = np.where(sub >= thresh)
    if xs.size < 12:
        return None
    cx = corner_x0 + x0 + int(round(float(xs.mean())))
    cy = corner_y0 + y0 + int(round(float(ys.mean())))
    return cx, cy


def _best_donor_patch(arr: np.ndarray, x0: int, y0: int, pw: int, ph: int) -> Image.Image:
    """Pick the adjacent donor patch (left, right, or above) with lowest perimeter seam error."""
    h, w = arr.shape[:2]
    target = arr[y0 : y0 + ph, x0 : x0 + pw].astype(np.float32)
    border = np.zeros((ph, pw), dtype=bool)
    bw = 8
    border[:bw, :] = True
    border[-bw:, :] = True
    border[:, :bw] = True
    border[:, -bw:] = True

    candidates = [
        (x0 - pw - 6, y0),   # left neighbor
        (x0 + pw + 6, y0),   # right neighbor
        (x0, y0 - ph - 6),   # top neighbor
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
    if best_patch is None:
        best_patch = arr[y0 : y0 + ph, max(0, x0 - pw) : max(0, x0 - pw) + pw]
    return Image.fromarray(best_patch, "RGB")


def clean_map(name: str) -> str:
    path = ROOT / f"{name}.png"
    im = Image.open(path).convert("RGB")
    w, h = im.size
    arr = np.asarray(im)

    # Scan bottom-right 12% x 12%
    cx0 = int(w * 0.88)
    cy0 = int(h * 0.88)
    corner = arr[cy0:h, cx0:w]
    hit = _find_star_center(corner, cx0, cy0)
    if hit is None:
        im.save(path, format="PNG")
        return f"{name}: clean (no corner star detected), saved PNG {w}x{h}"

    sx, sy = hit
    r = max(36, round(h * 44 / 1530))
    x0 = max(0, min(w - 2 * r, sx - r))
    y0 = max(0, min(h - 2 * r, sy - r))
    pw = ph = 2 * r

    tile = im.crop((x0, y0, x0 + pw, y0 + ph))
    donor = _best_donor_patch(arr, x0, y0, pw, ph)
    mask = Image.new("L", (pw, ph), 0)
    ImageDraw.Draw(mask).ellipse((6, 6, pw - 6, ph - 6), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(6))
    tile.paste(donor, (0, 0), mask=mask)
    im.paste(tile, (x0, y0))
    im.save(path, format="PNG")
    return f"{name}: patched star at ({sx},{sy}) r={r}, saved PNG {w}x{h}"


if __name__ == "__main__":
    for name in MAPS:
        print(clean_map(name), flush=True)
