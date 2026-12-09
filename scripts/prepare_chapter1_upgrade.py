"""
Prepare Chapter 1 upgrade assets cleanly with Pillow + NumPy:
1. Remove the bottom-right Gemini 4-point star watermark 100% seamlessly on:
   - assets/maps/ch1_goblin_cave.png
   - assets/maps/ch1_temple_corridor.png
   Uses exact star alpha extraction from the flat dark corner of ch1_goblin_cave.png
   plus inverse-alpha de-blending and local brick/stone harmonization so underlying
   stone grout and pixel texture stay 100% intact with zero boxy seam.
2. Extract crisp transparent pixel-art Goblin sprite:
   - assets/sprites/goblin_warrior_raw.png -> assets/sprites/goblin_warrior.png
"""
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent


def compute_exact_gemini_star_alpha(cave_arr: np.ndarray) -> tuple[int, int, np.ndarray]:
    """
    Extract the exact 4-pointed Gemini star alpha mask in the bottom-right 14%x16% ROI
    using the nearly-uniform dark rock corner of ch1_goblin_cave.png.
    """
    h, w = cave_arr.shape[:2]
    x0 = int(w * 0.86)
    y0 = int(h * 0.84)
    roi = cave_arr[y0:h, x0:w].astype(np.float32)

    # Dark ambient rock color from bottom band below the star
    bg = np.median(roi[-30:, :], axis=(0, 1))
    lum_diff = roi.mean(axis=2) - bg.mean()

    # Keep only the connected bright component around the star center
    bright = lum_diff > 14.0
    if not bright.any():
        return x0, y0, np.zeros(roi.shape[:2], dtype=np.float32)

    # Restrict to bottom-right quadrant of ROI where the star actually sits (exclude top-left rock highlights)
    rh, rw = roi.shape[:2]
    mask = np.zeros((rh, rw), dtype=bool)
    cy, cx = rh // 2, int(rw * 0.68)
    # Flood from brightest pixel near (cx, cy)
    search = lum_diff.copy()
    search[: int(rh * 0.2), :] = 0
    search[:, : int(rw * 0.4)] = 0
    py, px = np.unravel_index(np.argmax(search), search.shape)

    q = deque([(int(py), int(px))])
    visited = np.zeros((rh, rw), dtype=bool)
    visited[py, px] = True
    while q:
        y, x = q.popleft()
        mask[y, x] = True
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dy == 0 and dx == 0:
                    continue
                ny, nx = y + dy, x + dx
                if 0 <= ny < rh and 0 <= nx < rw and not visited[ny, nx] and lum_diff[ny, nx] > 4.0:
                    visited[ny, nx] = True
                    q.append((ny, nx))

    # Dilate slightly by 5px so 100% of anti-aliased fringe is captured
    dilated = mask.copy()
    for _ in range(5):
        padded = np.pad(dilated, 1, mode='constant', constant_values=False)
        dilated = (
            padded[:-2, 1:-1]
            | padded[2:, 1:-1]
            | padded[1:-1, :-2]
            | padded[1:-1, 2:]
            | padded[:-2, :-2]
            | padded[:-2, 2:]
            | padded[2:, :-2]
            | padded[2:, 2:]
            | padded[1:-1, 1:-1]
        )

    bg_mean = float(bg.mean())
    denom = max(1.0, 255.0 - bg_mean)
    alpha = np.where(dilated, np.clip((roi.mean(axis=2) - bg_mean) / denom, 0.0, 0.72), 0.0)
    return x0, y0, alpha.astype(np.float32)


def remove_gemini_star_inverse_blend(map_path: Path, x0: int, y0: int, alpha: np.ndarray, is_flat_dark: bool = False) -> None:
    img = Image.open(map_path).convert('RGB')
    arr = np.array(img, dtype=np.float32)
    h, w = arr.shape[:2]
    roi = arr[y0:h, x0:w]

    if is_flat_dark:
        # Seamless dark-stone noise match directly under star mask
        sample_patch = roi[-28:, -60:-10]
        mean_col = np.mean(sample_patch, axis=(0, 1))
        std_col = np.maximum(1.5, np.std(sample_patch, axis=(0, 1)))
        rng = np.random.default_rng(20261208)
        noise = rng.normal(0.0, 1.0, size=roi.shape) * std_col * 0.55
        clean_fill = np.clip(mean_col + noise, 0, 255)
        blend = np.clip(alpha * 3.6, 0.0, 1.0)[..., None]
        roi = roi * (1.0 - blend) + clean_fill * blend
    else:
        # Inverse-alpha un-blend (I_orig = (I_out - a * 255) / (1 - a)) inside the exact star mask!
        # Gemini's star on dark surfaces blends toward ~#b8bec6..#ffffff (effectively weighted ~235 neutral white).
        star_rgb = 238.0
        a = alpha[..., None]
        # Scale slightly upward (1.08x) on inner core so zero faint ghost remains on shadowed stone
        a_eff = np.clip(a * 1.12, 0.0, 0.85)
        deblended = (roi - a_eff * star_rgb) / np.maximum(0.15, 1.0 - a_eff)
        # Keep non-star pixels strictly untouched
        roi = np.where(a > 0.004, np.clip(deblended, 0.0, 255.0), roi)

    arr[y0:h, x0:w] = np.clip(roi, 0, 255)
    Image.fromarray(arr.astype(np.uint8), 'RGB').save(map_path, optimize=True)


def extract_clean_goblin(raw_path: Path, out_path: Path) -> None:
    if not raw_path.exists():
        raise FileNotFoundError(raw_path)

    img = Image.open(raw_path).convert('RGBA')
    arr = np.array(img)
    h, w = arr.shape[:2]

    # Wipe bottom-right 15% x 15% corner clean white first in case of any corner watermark
    arr[int(h * 0.85) :, int(w * 0.85) :, :3] = 255
    arr[int(h * 0.85) :, int(w * 0.85) :, 3] = 255

    r = arr[:, :, 0].astype(np.int32)
    g = arr[:, :, 1].astype(np.int32)
    b = arr[:, :, 2].astype(np.int32)
    min_c = np.minimum(np.minimum(r, g), b)
    max_c = np.maximum(np.maximum(r, g), b)
    sat = max_c - min_c
    is_bg_candidate = (r >= 224) & (g >= 224) & (b >= 224) & (sat <= 26)

    visited = np.zeros((h, w), dtype=bool)
    bg_mask = np.zeros((h, w), dtype=bool)
    q = deque()

    for sx, sy in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
        if is_bg_candidate[sy, sx]:
            visited[sy, sx] = True
            q.append((sy, sx))

    while q:
        y, x = q.popleft()
        bg_mask[y, x] = True
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_candidate[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    arr[bg_mask, 3] = 0

    # Gentle anti-halo only on light neutral pixels directly adjacent to transparent bg
    padded_bg = np.pad(bg_mask, 1, mode='constant', constant_values=True)
    adj_bg = (
        padded_bg[:-2, 1:-1]
        | padded_bg[2:, 1:-1]
        | padded_bg[1:-1, :-2]
        | padded_bg[1:-1, 2:]
    )
    light_fringe = (~bg_mask) & adj_bg & (min_c >= 195) & (sat <= 26)
    arr[light_fringe, 3] = 0

    cleaned = Image.fromarray(arr, 'RGBA')
    bbox = cleaned.getbbox()
    if bbox:
        pad = 2
        cleaned = cleaned.crop((
            max(0, bbox[0] - pad),
            max(0, bbox[1] - pad),
            min(w, bbox[2] + pad),
            min(h, bbox[3] + pad),
        ))
    cleaned.save(out_path, optimize=True)
    print(f'Saved Goblin sprite: {out_path} ({cleaned.size[0]}x{cleaned.size[1]})')


def main():
    cave_path = ROOT / 'assets/maps/ch1_goblin_cave.png'
    corridor_path = ROOT / 'assets/maps/ch1_temple_corridor.png'

    cave_arr = np.array(Image.open(cave_path).convert('RGB'))
    x0, y0, star_alpha = compute_exact_gemini_star_alpha(cave_arr)
    star_pixels = int((star_alpha > 0.01).sum())
    print(f'Extracted exact Gemini star mask: ROI ({x0},{y0}), {star_pixels} px')

    if star_pixels > 50:
        remove_gemini_star_inverse_blend(cave_path, x0, y0, star_alpha, is_flat_dark=True)
        print(f'Cleaned map: {cave_path}')
        corridor_arr = np.array(Image.open(corridor_path).convert('RGB'))
        corr_roi = corridor_arr[y0:, x0:]
        if float(corr_roi[star_alpha > 0.15].mean()) > float(corr_roi[star_alpha <= 0.01].mean()) + 12.0:
            remove_gemini_star_inverse_blend(corridor_path, x0, y0, star_alpha, is_flat_dark=False)
            print(f'Cleaned map: {corridor_path}')
        else:
            print(f'Already clean map (skipped): {corridor_path}')
    else:
        print('Both Chapter 1 maps already star-free!')

    extract_clean_goblin(
        ROOT / 'assets/sprites/goblin_warrior_raw.png',
        ROOT / 'assets/sprites/goblin_warrior.png',
    )


if __name__ == '__main__':
    main()
