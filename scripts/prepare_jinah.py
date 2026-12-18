"""Extract the 128 x 128 pixel grid from the supplied 2048 x 2048 Jin-Ah art."""
from pathlib import Path

from PIL import Image, ImageDraw

SPRITES = Path(__file__).resolve().parents[1] / "assets" / "sprites"


def prepare():
    raw = Image.open(SPRITES / "sung_jinah_raw.png").convert("RGB")
    w, h = raw.size
    raw.paste((255, 255, 255), (int(w * .85), int(h * .85), w, h))

    # Sample cell centres, skipping the white fringe along enlarged pixel edges.
    sprite = raw.resize((128, 128), Image.Resampling.NEAREST)
    mask = Image.new("L", sprite.size)
    for y in range(sprite.height):
        for x in range(sprite.width):
            rgb = sprite.getpixel((x, y))
            if min(rgb) > 225 and max(rgb) - min(rgb) < 25:
                mask.putpixel((x, y), 255)
    # A white border connects every outside edge. Only seed additional fills
    # in the two hand/skirt gaps and between the legs, never in the uniform.
    padded = Image.new("L", (130, 130), 255)
    padded.paste(mask, (1, 1))
    for point in [(0, 0), (50, 91), (79, 91), (65, 103)]:
        if padded.getpixel(point) == 255:
            ImageDraw.floodfill(padded, point, 128)
    alpha = padded.crop((1, 1, 129, 129)).point(lambda p: 0 if p == 128 else 255)
    for point in [(60, 64), (67, 64), (57, 109), (70, 109)]:
        assert mask.getpixel(point) and alpha.getpixel(point), ("uniform", point)
    for point in [(49, 90), (78, 90), (64, 102)]:
        assert not alpha.getpixel(point), ("gap", point)
    sprite.putalpha(alpha)
    result = sprite.crop(alpha.getbbox())
    result.save(SPRITES / "sung_jinah.png")
    print("sung_jinah.png", result.size)


if __name__ == "__main__":
    prepare()
