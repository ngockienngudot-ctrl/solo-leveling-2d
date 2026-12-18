"""Prepare Chapter 8 maps, sprite sheets, Fortress Knight, and Arise icon cleanly."""
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
MAPS_DIR = ROOT / "assets" / "maps"
SPRITES_DIR = ROOT / "assets" / "sprites"
ICONS_DIR = ROOT / "assets" / "icons"


def _find_star_center(corner_arr: np.ndarray, corner_x0: int, corner_y0: int, w: int, h: int):
    r = corner_arr[:, :, 0].astype(np.int32)
    g = corner_arr[:, :, 1].astype(np.int32)
    b = corner_arr[:, :, 2].astype(np.int32)
    lo = np.minimum(np.minimum(r, g), b)
    hi = np.maximum(np.maximum(r, g), b)
    neutral_bright = np.where((hi - lo) <= 34, lo, 0)

    def_x = round(w * (2600 / 2720)) - corner_x0
    def_y = round(h * (1410 / 1530)) - corner_y0
    win = 64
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


def clean_map(name: str) -> str:
    path = MAPS_DIR / f"{name}.png"
    im = Image.open(path).convert("RGB")
    w, h = im.size
    arr = np.asarray(im)

    cx0 = int(w * 0.88)
    cy0 = int(h * 0.88)
    hit = _find_star_center(arr[cy0:h, cx0:w], cx0, cy0, w, h)
    if hit is None:
        im.save(path, format="PNG")
        return f"{path.name}: clean, saved PNG {w}x{h}"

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

    best_patch = None
    best_err = float("inf")
    for dx, dy in ((x0 - pw - 10, y0), (x0 + pw + 10, y0), (x0, y0 - ph - 10)):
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


def _exterior_bfs_transparent(frame_rgba: np.ndarray) -> np.ndarray:
    """Remove exterior white background ONLY via 4-edge BFS so white eyes/steel stay 100% intact."""
    arr = frame_rgba.copy()
    h, w = arr.shape[:2]
    rgb = arr[:, :, :3].astype(np.int32)
    lo = rgb.min(axis=2)
    hi = rgb.max(axis=2)
    is_bg = (lo >= 230) & ((hi - lo) <= 20)

    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if is_bg[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_bg[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    arr[visited, 3] = 0

    # 1px exterior-only light anti-fringe cleanup
    alpha0 = arr[:, :, 3] == 0
    adj = np.zeros((h, w), dtype=bool)
    adj[1:, :] |= alpha0[:-1, :]
    adj[:-1, :] |= alpha0[1:, :]
    adj[:, 1:] |= alpha0[:, :-1]
    adj[:, :-1] |= alpha0[:, 1:]
    fringe = adj & (~alpha0) & (lo >= 205) & ((hi - lo) <= 24)
    arr[fringe, 3] = 0
    return arr


def _patch_shadow_igris_frame3_star(frame_rgba: np.ndarray) -> np.ndarray:
    """Seamlessly heal the small translucent star on the lower-right red cape edge of Shadow Igris Frame 3."""
    arr = frame_rgba.copy()
    h, w = arr.shape[:2]
    ry0, rx0 = int(h * 0.72), int(w * 0.72)
    sub = arr[ry0:h, rx0:w, :3].astype(np.int32)
    r, g, b = sub[:, :, 0], sub[:, :, 1], sub[:, :, 2]

    # Brick-red cape pixels around lower-right quadrant
    cape_red = (r > 120) & ((r - g) > 35) & ((r - b) > 35)
    if int(cape_red.sum()) < 20:
        return arr

    # Detect pale/washed low-saturation diamond mark touching brick-red cape interior
    lo = np.minimum(np.minimum(r, g), b)
    hi = np.maximum(np.maximum(r, g), b)
    pale_star = (lo > 125) & (r < 228) & ((hi - lo) < 48)
    if int(pale_star.sum()) == 0:
        return arr

    # Restrict to pale pixels adjacent (within 8px) to brick-red cape
    cape_y, cape_x = np.where(cape_red)
    med_rgb = np.median(sub[cape_red], axis=0).astype(np.uint8)
    sy, sx = np.where(pale_star)
    healed = 0
    for py, px in zip(sy, sx):
        d2 = (cape_y - py) ** 2 + (cape_x - px) ** 2
        if int(d2.min()) <= 64:
            # Blend with local red cape neighbors
            near = d2 <= 36
            local_rgb = np.median(sub[cape_y[near], cape_x[near]], axis=0).astype(np.uint8) if near.any() else med_rgb
            arr[ry0 + py, rx0 + px, :3] = local_rgb
            healed += 1
    return arr


def _trim_rgba(arr: np.ndarray, pad: int = 1) -> Image.Image:
    ys, xs = np.where(arr[:, :, 3] > 10)
    h, w = arr.shape[:2]
    x0 = max(0, int(xs.min()) - pad)
    y0 = max(0, int(ys.min()) - pad)
    x1 = min(w, int(xs.max()) + pad + 1)
    y1 = min(h, int(ys.max()) + pad + 1)
    return Image.fromarray(arr[y0:y1, x0:x1], "RGBA")


def synthesize_blood_red_igris_from_shadow() -> str:
    """Fallback when igris_boss_sheet_raw.png is absent: convert shadow_igris_sheet.png into metallic Blood-Red Commander armor."""
    shadow_path = SPRITES_DIR / "shadow_igris_sheet.png"
    out_path = SPRITES_DIR / "igris_boss_sheet.png"
    if not shadow_path.exists():
        return "SKIP: neither igris_boss_sheet_raw.png nor shadow_igris_sheet.png found"

    im = Image.open(shadow_path).convert("RGBA")
    w, h = im.size
    cell_w = w // 4
    arr = np.array(im, dtype=np.uint8)
    out = np.zeros_like(arr)

    for idx in range(4):
        f = arr[:, idx * cell_w : (idx + 1) * cell_w].copy()
        fh, fw = f.shape[:2]
        alpha = f[:, :, 3] > 20
        rgb = f[:, :, :3].astype(np.int32)
        r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
        lo = np.minimum(np.minimum(r, g), b)
        hi = np.maximum(np.maximum(r, g), b)
        lum = (r * 3 + g * 6 + b) // 10

        # Identify categories on the shadow sheet (restrict eyes strictly to visor region)
        yy = np.arange(fh)[:, None]
        xx = np.arange(fw)[None, :]
        in_visor = (yy >= int(fh * 0.24)) & (yy <= int(fh * 0.46)) & (xx >= int(fw * 0.36)) & (xx <= int(fw * 0.62))
        is_dark = alpha & (hi <= 28)
        is_eye = alpha & in_visor & (lo >= 205) & ((hi - lo) <= 35)
        is_violet = alpha & ((b - r) >= 14) & ((b - g) >= 10)
        is_plume = alpha & (r >= 95) & ((r - g) >= 28) & ((r - b) >= 20)

        # Detect steel sword blade core in Frame 2 upper region
        if idx == 2:
            steel_zone = (is_violet | is_dark) & (yy < int(fh * 0.24)) & (xx > int(fw * 0.25)) & (~near_border)
            f2_blade_core = is_dark & steel_zone
        else:
            f2_blade_core = np.zeros((fh, fw), dtype=bool)

        # Compute 3px exterior contour mask (ink outline stays crisp near-black)
        transp = ~alpha
        ext = transp.copy()
        for _ in range(3):
            nxt = ext.copy()
            nxt[1:, :] |= ext[:-1, :]
            nxt[:-1, :] |= ext[1:, :]
            nxt[:, 1:] |= ext[:, :-1]
            nxt[:, :-1] |= ext[:, 1:]
            ext = nxt
        near_border = ext & alpha

        # Also preserve 1px dark seam next to plume & eyes for crisp pixel definition
        seam_src = is_plume | is_eye
        near_seam = seam_src.copy()
        near_seam[1:, :] |= seam_src[:-1, :]
        near_seam[:-1, :] |= seam_src[1:, :]
        near_seam[:, 1:] |= seam_src[:, :-1]
        near_seam[:, :-1] |= seam_src[:, 1:]

        res = f.copy()

        # 1) Interior dark plates -> rich metallic blood-red steel with top-left highlight & deep crimson shading
        plate = is_dark & (~near_border) & (~near_seam)
        ys, xs = np.where(plate)
        if xs.size > 0:
            # Determine armor depth inside the dark plate (pixels farther from border get crisp metallic red highlight)
            deep = plate.copy()
            for _ in range(3):
                d2 = np.zeros_like(deep)
                d2[1:-1, 1:-1] = deep[:-2, 1:-1] & deep[2:, 1:-1] & deep[1:-1, :-2] & deep[1:-1, 2:]
                deep = d2
            deep2 = deep.copy()
            for _ in range(3):
                d2 = np.zeros_like(deep2)
                d2[1:-1, 1:-1] = deep2[:-2, 1:-1] & deep2[2:, 1:-1] & deep2[1:-1, :-2] & deep2[1:-1, 2:]
                deep2 = d2

            # Base crimson plate (#7f1d1d), core mid crimson (#b91c1c), crisp highlight (#dc2626)
            res[plate, 0] = 128
            res[plate, 1] = 22
            res[plate, 2] = 28

            res[deep, 0] = 178
            res[deep, 1] = 30
            res[deep, 2] = 34

            # Top-left metallic specular band on deep armor plates
            spec = deep2 & (((np.arange(fh)[:, None] + np.arange(fw)[None, :]) % 5) < 3)
            res[spec, 0] = 216
            res[spec, 1] = 48
            res[spec, 2] = 48

        # Crisp near-black ink outline on dark borders (keep Frame 2 blade core gleaming dark steel)
        ink = is_dark & (~plate) & (~f2_blade_core)
        res[ink, 0] = 14
        res[ink, 1] = 8
        res[ink, 2] = 12
        if f2_blade_core.any():
            res[f2_blade_core, 0] = 132
            res[f2_blade_core, 1] = 144
            res[f2_blade_core, 2] = 160

        # 2) Plume & cape -> richer living crimson scarlet
        res[is_plume, 0] = np.clip(r[is_plume] + 24, 0, 245)
        res[is_plume, 1] = np.clip(g[is_plume] - 12, 16, 120)
        res[is_plume, 2] = np.clip(b[is_plume] - 16, 16, 95)

        # 3) Violet trim, sword bevel & Frame 3 slash arc -> silver-steel sword + fiery crimson slash
        # Remove tiny disconnected floating sparkles (< 85 px) in Frame 2 top region while keeping whole sword
        if idx == 2:
            top_mask = (res[:, :, 3] > 20) & (yy < int(fh * 0.40))
            seen = np.zeros((fh, fw), dtype=bool)
            ty, tx = np.where(top_mask)
            for sy0, sx0 in zip(ty, tx):
                if seen[sy0, sx0]:
                    continue
                comp = []
                dq = deque([(int(sy0), int(sx0))])
                seen[sy0, sx0] = True
                while dq:
                    cy0, cx0 = dq.popleft()
                    comp.append((cy0, cx0))
                    for dy0, dx0 in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, 1), (-1, 1), (1, -1)):
                        ny0, nx0 = cy0 + dy0, cx0 + dx0
                        if 0 <= ny0 < fh and 0 <= nx0 < fw and top_mask[ny0, nx0] and not seen[ny0, nx0]:
                            seen[ny0, nx0] = True
                            dq.append((ny0, nx0))
                if len(comp) < 85:
                    for py0, px0 in comp:
                        res[py0, px0, 3] = 0
                        is_violet[py0, px0] = False

        # Frame 3 large left crescent slash wave (far-left arc) becomes bright crimson-white blade energy
        if idx == 3:
            slash_arc = is_violet & (np.arange(fw)[None, :] < int(fw * 0.45)) & (np.arange(fh)[:, None] < int(fh * 0.78))
            bright_arc = slash_arc & (lum >= 155)
            mid_arc = slash_arc & (lum < 155)
            res[mid_arc, 0] = 220
            res[mid_arc, 1] = 38
            res[mid_arc, 2] = 38
            res[bright_arc, 0] = 254
            res[bright_arc, 1] = 215
            res[bright_arc, 2] = 215
            is_violet = is_violet & (~slash_arc)

        # Remaining violet runes/collar/sword-edge -> gleaming silver steel (sword & chest highlights) or warm gold-red collar
        v_bright = is_violet & (lum >= 145)
        v_mid = is_violet & (lum < 145)
        res[v_bright, 0] = 226
        res[v_bright, 1] = 232
        res[v_bright, 2] = 240
        res[v_mid, 0] = 164
        res[v_mid, 1] = 174
        res[v_mid, 2] = 188

        # 4) Visor eye glow -> warm pale crimson-gold living knight gaze
        res[is_eye, 0] = 255
        res[is_eye, 1] = 218
        res[is_eye, 2] = 165

        out[:, idx * cell_w : (idx + 1) * cell_w] = res

    Image.fromarray(out, "RGBA").save(out_path, format="PNG")
    return f"igris_boss_sheet.png: synthesized blood-red armor sheet ({w}x{h} PNG RGBA) from shadow_igris_sheet.png"


def prepare_sheet_2x2(raw_name: str, out_name: str, is_shadow_igris: bool = False) -> str:
    raw_path = SPRITES_DIR / raw_name
    out_path = SPRITES_DIR / out_name
    if not raw_path.exists():
        if out_name == "igris_boss_sheet.png":
            return synthesize_blood_red_igris_from_shadow()
        return f"SKIP: {raw_name} not found (kept optional for scene 2/3)"

    im = Image.open(raw_path).convert("RGBA")
    w, h = im.size
    hw, hh = w // 2, h // 2
    quads = [
        (0, 0, hw, hh),       # Frame 0: Idle / Guard
        (hw, 0, w, hh),       # Frame 1: Dash
        (0, hh, hw, h),       # Frame 2: Charge
        (hw, hh, w, h),       # Frame 3: Cleave
    ]
    frames = []
    for idx, box in enumerate(quads):
        q_arr = np.array(im.crop(box), dtype=np.uint8)
        if is_shadow_igris and idx == 3:
            q_arr = _patch_shadow_igris_frame3_star(q_arr)
        clean_arr = _exterior_bfs_transparent(q_arr)
        frames.append(_trim_rgba(clean_arr, pad=1))

    max_w = max(f.width for f in frames) + 4
    max_h = max(f.height for f in frames) + 2
    strip = Image.new("RGBA", (max_w * 4, max_h), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        dx = i * max_w + (max_w - f.width) // 2
        dy = max_h - f.height
        strip.paste(f, (dx, dy), f)

    strip.save(out_path, format="PNG")
    return f"{out_name}: packed 4 frames ({max_w}x{max_h} cell -> {strip.size[0]}x{strip.size[1]} PNG RGBA)"


def prepare_fortress_knight() -> str:
    raw_path = SPRITES_DIR / "fortress_knight_raw.png"
    out_path = SPRITES_DIR / "fortress_knight.png"
    im = Image.open(raw_path).convert("RGBA")
    arr = np.array(im, dtype=np.uint8)
    h, w = arr.shape[:2]
    # Clear extreme bottom-right corner 10% x 10% to white
    arr[int(h * 0.90):h, int(w * 0.90):w, :3] = 255
    arr[int(h * 0.90):h, int(w * 0.90):w, 3] = 255
    clean = _exterior_bfs_transparent(arr)
    trimmed = _trim_rgba(clean, pad=2)
    trimmed.save(out_path, format="PNG")
    return f"{out_path.name}: extracted {trimmed.size[0]}x{trimmed.size[1]} PNG RGBA"


def prepare_skill_arise() -> str:
    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    raw_path = ICONS_DIR / "skill_arise_raw.png"
    if not raw_path.exists():
        raw_path = SPRITES_DIR / "skill_arise_raw.png"
    out_path = ICONS_DIR / "skill_arise.png"

    im = Image.open(raw_path).convert("RGBA")
    w, h = im.size
    arr = np.array(im, dtype=np.uint8)
    # Check bottom-right 10% x 10% for any bright neutral star (>210); if present, mirror bottom-left rivet cleanly
    cx0, cy0 = int(w * 0.90), int(h * 0.90)
    sub = arr[cy0:h, cx0:w, :3].astype(np.int32)
    has_star = ((sub.min(axis=2) > 205) & ((sub.max(axis=2) - sub.min(axis=2)) < 25)).sum() > 25
    if has_star:
        bw = w - cx0
        bh = h - cy0
        left_corner = im.crop((0, cy0, bw, h)).transpose(Image.FLIP_LEFT_RIGHT)
        im.paste(left_corner, (cx0, cy0))

    icon = im.resize((256, 256), Image.NEAREST)
    icon.save(out_path, format="PNG")
    return f"{out_path.relative_to(ROOT)}: saved {icon.size[0]}x{icon.size[1]} NEAREST PNG"


if __name__ == "__main__":
    print(clean_map("job_change_fortress_hall"), flush=True)
    print(clean_map("igris_throne_room"), flush=True)
    print(prepare_sheet_2x2("shadow_igris_sheet_raw.png", "shadow_igris_sheet.png", is_shadow_igris=True), flush=True)
    print(prepare_sheet_2x2("igris_boss_sheet_raw.png", "igris_boss_sheet.png", is_shadow_igris=False), flush=True)
    print(prepare_fortress_knight(), flush=True)
    print(prepare_skill_arise(), flush=True)
