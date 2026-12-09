"""Prepare clean pixel skill icons by patching out bottom-right star watermarks."""

from pathlib import Path
from PIL import Image

ICON_NAMES = [
    ("skill_attack_raw.png", "skill_attack.png"),
    ("skill_dash_raw.png", "skill_dash.png"),
    ("skill_slash_raw.png", "skill_slash.png"),
    ("skill_charge_raw.png", "skill_charge.png"),
    ("skill_potion_raw.png", "skill_potion.png"),
]


def clean_corner_watermark(img: Image.Image, frac: float = 0.14) -> Image.Image:
    """Smoothly patch bottom-right corner watermark from neighboring top/left background pixels."""
    out = img.convert("RGBA")
    w, h = out.size
    px = out.load()

    x0 = max(1, int(round(w * (1.0 - frac))))
    y0 = max(1, int(round(h * (1.0 - frac))))

    for y in range(y0, h):
        dy = (y - y0 + 1) / max(1, h - y0)
        top_ref = px[min(w - 1, x0 + int((w - x0) * 0.5)), y0 - 1]
        left_ref = px[x0 - 1, y]
        for x in range(x0, w):
            dx = (x - x0 + 1) / max(1, w - x0)
            row_top = px[x, y0 - 1]
            # Weighted blend from top & left clean border so gradients remain seamless
            w_top = 1.0 / (dy + 0.08)
            w_left = 1.0 / (dx + 0.08)
            w_diag = 0.35
            tot = w_top + w_left + w_diag
            r = int((row_top[0] * w_top + left_ref[0] * w_left + top_ref[0] * w_diag) / tot)
            g = int((row_top[1] * w_top + left_ref[1] * w_left + top_ref[1] * w_diag) / tot)
            b = int((row_top[2] * w_top + left_ref[2] * w_left + top_ref[2] * w_diag) / tot)
            a = int((row_top[3] * w_top + left_ref[3] * w_left + top_ref[3] * w_diag) / tot)
            px[x, y] = (r, g, b, a)

    return out


def main() -> None:
    icons_dir = Path(__file__).resolve().parent.parent / "assets" / "icons"
    for raw_name, clean_name in ICON_NAMES:
        raw_path = icons_dir / raw_name
        clean_path = icons_dir / clean_name
        if not raw_path.exists():
            raise FileNotFoundError(f"Missing raw icon: {raw_path}")

        with Image.open(raw_path) as im:
            patched = clean_corner_watermark(im, frac=0.085)
            if patched.size != (256, 256):
                patched = patched.resize((256, 256), Image.NEAREST)
            patched.save(clean_path, format="PNG")
            print(f"[ICON] {clean_name} -> {patched.size}")


if __name__ == "__main__":
    main()
