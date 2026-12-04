"""
Double Dungeon asset cleanup & splitting script:
1. Cleans bottom-right 4-point star logo & pre-drawn doorway leaves on assets/maps/double_dungeon_clean.png
2. Mirrors clean bottom-left corner onto bottom-right corner on symmetric sprites to remove star remnants
3. Splits assets/sprites/temple_statue.png into temple_statue_pedestal.png and temple_statue_body.png
4. Generates assets/sprites/statue_of_god_standing.png from statue_of_god_smile.png
"""

from pathlib import Path
from PIL import Image, ImageDraw


def clean_map_image():
    path = Path("assets/maps/double_dungeon_clean.png")
    img = Image.open(path).convert("RGB")
    w, h = img.size

    # 1. Remove bottom-right 4-point star logo by mirroring clean bottom-left corner
    cw = int(w * 0.18)
    ch = int(h * 0.18)
    left_corner = img.crop((0, h - ch, cw, h)).transpose(Image.FLIP_LEFT_RIGHT)
    img.paste(left_corner, (w - cw, h - ch))

    # 2. Clean pre-drawn open doorway leaves at south center (x=364..532, y=1032..1200)
    wall_sample = img.crop((280, 1020, 355, 1068))
    paver_sample = img.crop((420, 1105, 476, 1170))
    for x in range(362, 534, wall_sample.width):
        crop_w = min(wall_sample.width, 534 - x)
        img.paste(wall_sample.crop((0, 0, crop_w, wall_sample.height)), (x, 1024))
    for y in range(1072, h, paver_sample.height):
        crop_h = min(paver_sample.height, h - y)
        for x in range(362, 534, paver_sample.width):
            crop_w = min(paver_sample.width, 534 - x)
            img.paste(paver_sample.crop((0, 0, crop_w, crop_h)), (x, y))

    img.save(path, "PNG")
    print(f"Cleaned {path} ({w}x{h})")


def clean_sprite_corner_watermarks():
    targets = [
        ("assets/sprites/temple_door_open.png", 0.12, 0.14),
        ("assets/sprites/double_dungeon_door.png", 0.12, 0.14),
        ("assets/sprites/statue_of_god_calm.png", 0.14, 0.12),
        ("assets/sprites/statue_of_god_smile.png", 0.14, 0.12),
        ("assets/sprites/temple_statue.png", 0.14, 0.14),
    ]
    for rel, fw, fh in targets:
        p = Path(rel)
        if not p.exists():
            continue
        im = Image.open(p).convert("RGBA")
        w, h = im.size
        cw = max(8, int(w * fw))
        ch = max(8, int(h * fh))
        left_patch = im.crop((0, h - ch, cw, h)).transpose(Image.FLIP_LEFT_RIGHT)
        im.paste(left_patch, (w - cw, h - ch))
        im.save(p, "PNG")
        print(f"Cleaned bottom-right corner of {p} ({w}x{h})")


def split_temple_statue():
    src = Path("assets/sprites/temple_statue.png")
    im = Image.open(src).convert("RGBA")
    w, h = im.size

    # 1. Body sprite: keep knight + greatsword, mask octagonal pedestal flanks & flat deck gap
    body = im.crop((0, 0, w, 1006)).copy()
    bpx = body.load()
    for y in range(842, 1006):
        for x in range(w):
            if y < 968:
                if x < 103 or x > 441:
                    bpx[x, y] = (0, 0, 0, 0)
            else:
                if x < 228 or x > 316:
                    bpx[x, y] = (0, 0, 0, 0)
            # Clear flat dark deck shadow visible between ankles/greatsword below y=942
            if y >= 942:
                r, g, b, a = bpx[x, y]
                if a > 0 and max(r, g, b) <= 38 and (175 <= x <= 220 or 324 <= x <= 369):
                    bpx[x, y] = (0, 0, 0, 0)

    body_bbox = body.getbbox()
    if body_bbox:
        body = body.crop(body_bbox)
    body_out = Path("assets/sprites/temple_statue_body.png")
    body.save(body_out, "PNG")
    print(f"Saved {body_out} ({body.size[0]}x{body.size[1]})")

    # 2. Pedestal sprite: bottom octagonal base rows 842..1191, cleanly resurfaced top deck
    ped = im.crop((0, 842, w, h)).copy()
    flat_stone = ped.getpixel((110, 116))
    draw = ImageDraw.Draw(ped)
    # Paint cleanly inside the octagonal upper tier over boots & sword tip
    deck_poly = [(134, 16), (410, 16), (434, 46), (416, 152), (128, 152), (110, 46)]
    draw.polygon(deck_poly, fill=flat_stone)
    # Paint over small remaining sword tip triangle at y=148..172
    draw.polygon([(228, 145), (316, 145), (272, 174)], fill=ped.getpixel((190, 158)))
    draw.line([(134, 16), (410, 16)], fill=(12, 18, 26, 255), width=5)
    draw.line([(134, 21), (410, 21)], fill=(54, 74, 92, 255), width=3)

    ped_bbox = ped.getbbox()
    if ped_bbox:
        ped = ped.crop(ped_bbox)
    ped_out = Path("assets/sprites/temple_statue_pedestal.png")
    ped.save(ped_out, "PNG")
    print(f"Saved {ped_out} ({ped.size[0]}x{ped.size[1]})")


def create_standing_boss():
    src = Path("assets/sprites/statue_of_god_smile.png")
    im = Image.open(src).convert("RGBA")
    w, h = im.size
    work = im.copy()
    px = work.load()

    # Trace exact silhouette intervals for statue (head/hair, cloak, full arms/hands, robe, feet)
    for y in range(195, h):
        if y < 302:
            # Head & flowing hair (cuts out upper throne backrest completely)
            left_keep, right_keep = 232, w - 232
        elif y < 520:
            # Taper down along curved shoulders/cloak from hair to torso
            t = (y - 302) / (520 - 302)
            left_keep = int(205 - t * 90)
            right_keep = w - left_keep
        elif y < 742:
            # Expand outward around sleeves and hands
            t = min(1.0, (y - 520) / 140.0)
            left_keep = int(115 - t * 93)
            right_keep = w - left_keep
        elif y < 1072:
            # Step cleanly inside stone armrests along draped robe edge
            t = (y - 742) / (1072 - 742)
            left_keep = int(114 - t * 16)
            right_keep = w - left_keep
        else:
            # Bare feet at hem
            left_keep, right_keep = 140, w - 140

        for x in range(w):
            if x < left_keep or x > right_keep:
                px[x, y] = (0, 0, 0, 0)

    # Stretch lower robe vertically (~1.20x) for an imposing upright standing stature
    split_y = 520
    upper = work.crop((0, 0, w, split_y))
    lower = work.crop((0, split_y, w, h))
    new_lower_h = int(lower.height * 1.20)
    lower_stretched = lower.resize((w, new_lower_h), Image.NEAREST)

    standing = Image.new("RGBA", (w, split_y + new_lower_h), (0, 0, 0, 0))
    standing.paste(upper, (0, 0), upper)
    standing.paste(lower_stretched, (0, split_y), lower_stretched)

    bbox = standing.getbbox()
    if bbox:
        standing = standing.crop(bbox)
    out = Path("assets/sprites/statue_of_god_standing.png")
    standing.save(out, "PNG")
    print(f"Saved {out} ({standing.size[0]}x{standing.size[1]})")


def main():
    clean_map_image()
    clean_sprite_corner_watermarks()
    split_temple_statue()
    create_standing_boss()


if __name__ == "__main__":
    main()
