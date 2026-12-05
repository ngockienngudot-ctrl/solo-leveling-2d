"""Extract crisp transparent PNG sprites for 24-segment Kasaka Boss and neck-align head variants."""
from collections import deque
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SPRITES_DIR = ROOT / "assets" / "sprites"

STANDARD_FILES = [
    ("kasaka_body_seg_raw.png", "kasaka_body_seg.png"),
    ("kasaka_tail_raw.png", "kasaka_tail.png"),
]


def is_bg_pixel(r: int, g: int, b: int) -> bool:
    if r >= 235 and g >= 235 and b >= 235:
        return True
    lo = min(r, g, b)
    hi = max(r, g, b)
    return lo >= 220 and (hi - lo) <= 20


def extract_clean_trimmed(src_name: str, clear_mouth_pockets: bool = False) -> Image.Image:
    src = SPRITES_DIR / src_name
    im = Image.open(src).convert("RGBA")
    w, h = im.size
    px = im.load()

    # Clear bottom-right 14% x 14% corner to pure white before flood-fill
    cx0 = int(w * 0.86)
    cy0 = int(h * 0.86)
    for y in range(cy0, h):
        for x in range(cx0, w):
            px[x, y] = (255, 255, 255, 255)

    # 4-corner BFS flood-fill removing white/near-white background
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

    # Optional: clear pure-white pockets inside open mouth touching cyan venom strands
    if clear_mouth_pockets:
        comp_vis = [[False] * w for _ in range(h)]
        for sy in range(int(h * 0.36), int(h * 0.86)):
            for sx in range(int(w * 0.58), int(w * 0.92)):
                r, g, b, a = px[sx, sy]
                if a > 0 and not comp_vis[sy][sx] and r >= 238 and g >= 238 and b >= 238:
                    comp = []
                    touches_cyan = False
                    q2 = deque([(sx, sy)])
                    comp_vis[sy][sx] = True
                    while q2:
                        x, y = q2.popleft()
                        comp.append((x, y))
                        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                            if 0 <= nx < w and 0 <= ny < h:
                                nr, ng, nb, na = px[nx, ny]
                                if na > 0 and nr >= 228 and ng >= 228 and nb >= 228:
                                    if not comp_vis[ny][nx]:
                                        comp_vis[ny][nx] = True
                                        q2.append((nx, ny))
                                elif na > 0 and nb >= 185 and ng >= 160 and nr <= 155:
                                    touches_cyan = True
                    # Enclosed bright white pockets larger than tooth highlights that touch cyan saliva
                    if touches_cyan and len(comp) >= 80:
                        for x, y in comp:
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
    return im.crop(bbox) if bbox else im


def save_padded(im: Image.Image, dst_name: str, pad: int = 2) -> None:
    out = Image.new("RGBA", (im.width + pad * 2, im.height + pad * 2), (0, 0, 0, 0))
    out.paste(im, (pad, pad))
    dst = SPRITES_DIR / dst_name
    out.save(dst, "PNG")
    print(f"Saved {dst.name}: size={out.size}")


def get_eye_center(im: Image.Image) -> tuple[float, float]:
    px = im.load()
    pts = [
        (x, y)
        for y in range(im.height)
        for x in range(im.width)
        if px[x, y][3] > 0 and px[x, y][0] > 140 and px[x, y][2] > 140 and px[x, y][1] < 90
    ]
    if not pts:
        return im.width * 0.7, im.height * 0.55
    return sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)


def get_left_neck_span(im: Image.Image) -> tuple[int, int, float]:
    px = im.load()
    sample_w = max(4, int(im.width * 0.05))
    ys = [y for y in range(im.height) for x in range(sample_w) if px[x, y][3] > 0]
    y0, y1 = min(ys), max(ys)
    return y0, y1, (y0 + y1) / 2.0


def align_and_save_heads() -> None:
    head_closed = extract_clean_trimmed("kasaka_head_raw.png", clear_mouth_pockets=False)
    head_open_raw = extract_clean_trimmed("kasaka_head_open_raw.png", clear_mouth_pockets=True)

    # Match open-head eye-to-left distance & skull proportions to closed-head 1:1
    eye_c = get_eye_center(head_closed)
    eye_o_raw = get_eye_center(head_open_raw)
    scale_open = eye_c[0] / eye_o_raw[0]
    new_w = max(1, int(round(head_open_raw.width * scale_open)))
    new_h = max(1, int(round(head_open_raw.height * scale_open)))
    head_open = head_open_raw.resize((new_w, new_h), Image.Resampling.NEAREST)
    eye_o = get_eye_center(head_open)

    # Compute neck Y centers for validation
    _, _, neck_cy_c = get_left_neck_span(head_closed)
    _, _, neck_cy_o = get_left_neck_span(head_open)

    # Place BOTH heads onto a single shared transparent canvas aligning their eye & neck pivot
    canvas_w = max(head_closed.width, head_open.width) + 20
    # Vertical span needed above and below the shared eye line
    above_eye = int(max(eye_c[1], eye_o[1])) + 10
    below_eye = int(max(head_closed.height - eye_c[1], head_open.height - eye_o[1])) + 10
    canvas_h = above_eye + below_eye

    left_x = 8
    eye_target_y = above_eye

    out_closed = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    cy_c = int(round(eye_target_y - eye_c[1]))
    out_closed.paste(head_closed, (left_x, cy_c), head_closed)

    out_open = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    cy_o = int(round(eye_target_y - eye_o[1]))
    out_open.paste(head_open, (left_x, cy_o), head_open)

    # Re-verify shared anchor coordinates
    final_eye_x = (left_x + eye_c[0]) / canvas_w
    final_eye_y = eye_target_y / canvas_h
    neck_pivot_x = (left_x + 18) / canvas_w
    neck_pivot_y = (cy_c + neck_cy_c) / canvas_h

    out_closed.save(SPRITES_DIR / "kasaka_head.png", "PNG")
    out_open.save(SPRITES_DIR / "kasaka_head_open.png", "PNG")
    print(
        f"Aligned heads size=({canvas_w}, {canvas_h}) scale_open={scale_open:.3f} "
        f"neck_cy_diff={abs((cy_c + neck_cy_c) - (cy_o + neck_cy_o)):.1f}px "
        f"eyeNorm=({final_eye_x:.4f}, {final_eye_y:.4f}) neckNorm=({neck_pivot_x:.4f}, {neck_pivot_y:.4f})"
    )


def main() -> None:
    align_and_save_heads()
    for src_name, dst_name in STANDARD_FILES:
        cropped = extract_clean_trimmed(src_name, clear_mouth_pockets=False)
        save_padded(cropped, dst_name, pad=2)


if __name__ == "__main__":
    main()
