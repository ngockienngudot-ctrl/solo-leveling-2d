"""Rebuild transparent shop sprites from the original files with Pillow."""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

SPRITES = Path(__file__).resolve().parents[1] / "assets" / "sprites"


def prepare(name):
    image = Image.open(SPRITES / f"{name}_raw.png").convert("RGB")
    w, h = image.size
    image.paste((255, 255, 255), (int(w * .85), int(h * .85), w, h))
    r, g, b = image.split()
    low = ImageChops.darker(r, ImageChops.darker(g, b))
    high = ImageChops.lighter(r, ImageChops.lighter(g, b))
    # Remove neutral whites even inside a closed outline. A second mask
    # removes the tinted white glow outside the dark outline of each sprite.
    white = ImageChops.multiply(low.point(lambda x: 255 if x >= 232 else 0),
                                ImageChops.subtract(high, low).point(lambda x: 255 if x <= 18 else 0))
    outside = low.point(lambda x: 255 if x >= 178 else 0)
    outside = outside.resize((768, 768), Image.Resampling.NEAREST).filter(ImageFilter.MinFilter(5))
    ImageDraw.floodfill(outside, (0, 0), 128)
    exterior = outside.point(lambda x: 255 if x == 128 else 0).filter(ImageFilter.MaxFilter(5))
    exterior = exterior.resize(image.size, Image.Resampling.NEAREST)
    alpha = ImageChops.invert(ImageChops.lighter(white, exterior))
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    image.putalpha(alpha)
    image = image.crop(alpha.getbbox())
    image.thumbnail((384, 384), Image.Resampling.NEAREST, reducing_gap=None)
    # Discard isolated fragments of the original glow beyond the outline.
    mask = image.getchannel("A").filter(ImageFilter.MaxFilter(3))
    ImageDraw.floodfill(mask, (image.width // 2, image.height // 2), 128)
    image.putalpha(ImageChops.darker(image.getchannel("A"), mask.point(lambda x: 255 if x == 128 else 0)))
    image = image.crop(image.getbbox())
    image.save(SPRITES / f"{name}.png", optimize=True)
    print(name, image.size)


def draw_basic_items():
    # Original pixel sprites for items without a raw image.
    ink, steel, edge, shine = "#0a111e", "#344361", "#7294bd", "#dbfaff"
    for name in ("black_steel_dagger", "reinforced_hunter_coat", "weapon_upgrade_stone"):
        image = Image.new("RGBA", (40, 40))
        pen = ImageDraw.Draw(image)
        if name == "black_steel_dagger":
            pen.polygon([(10, 25), (30, 5), (38, 1), (34, 12), (16, 30)], steel, ink, 2)
            pen.polygon([(13, 26), (37, 3), (32, 12), (16, 29)], edge)
            pen.line([(16, 28), (32, 12), (36, 5)], shine)
            pen.line([(3, 36), (14, 25)], ink, 6)
            pen.line([(3, 36), (14, 25)], "#8a573a", 3)
            for i in range(4, 12, 3):
                pen.line([(i-1, 38-i), (i+1, 40-i)], "#efb563")
            pen.polygon([(5, 21), (13, 23), (18, 28), (19, 35), (16, 31), (8, 24)], "#ebb35e", ink)
            pen.rectangle((11, 24, 15, 28), "#4cdaff", ink)
        elif name == "reinforced_hunter_coat":
            pen.polygon([(4, 7), (14, 4), (14, 1), (25, 1), (25, 4), (35, 7),
                         (39, 25), (32, 27), (29, 18), (33, 38), (21, 36), (19, 30),
                         (17, 36), (6, 38), (10, 18), (7, 27), (0, 25)], steel, ink, 2)
            for x in (4, 27):
                pen.rectangle((x, 7, x+8, 11), edge, ink)
                pen.line((x+1, 8, x+6, 8), shine)
            pen.polygon([(12, 4), (27, 4), (20, 18)], ink)
            pen.line([(12, 4), (20, 18), (27, 4)], "#dfa958", 2)
            pen.line([(20, 18), (20, 30)], edge, 2)
            pen.rectangle((10, 21, 29, 25), "#995637", ink)
            pen.rectangle((17, 21, 22, 25), "#efbd62", ink)
            pen.line([(8, 35), (16, 33)], edge)
            pen.line([(23, 33), (31, 35)], edge)
        else:
            pen.polygon([(19, 1), (33, 7), (38, 25), (26, 37), (10, 35), (1, 21), (7, 7)], "#53266c", ink, 2)
            pen.polygon([(19, 3), (31, 8), (24, 11), (12, 13), (4, 21), (8, 8)], "#e9b4ff")
            pen.polygon([(4, 21), (12, 13), (11, 32)], "#a770df")
            pen.polygon([(31, 8), (36, 24), (25, 34), (29, 24)], "#994edb")
            pen.polygon([(12, 13), (24, 11), (29, 24), (21, 31), (11, 29)], "#381b57")
            pen.line([(14, 23), (20, 16), (25, 22)], "#ffcf75", 3)
            pen.line((20, 17, 20, 27), "#fff5be", 2)
        image.save(SPRITES / f"{name}.png")


if __name__ == "__main__":
    draw_basic_items()
    for sprite in ("mp_potion", "shadow_hunter_armor", "mana_crystal", "knight_killer"):
        prepare(sprite)
