"""Rebuild Chapter 7 art. Run with Pillow from any working directory."""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter
from prepare_shop_assets import prepare

ROOT = Path(__file__).resolve().parents[1] / 'assets'


def clean_map(name):
    path = ROOT / 'maps' / (name + '.png')
    image = Image.open(path).convert('RGB')
    w, h = image.size
    # Both 16:9 originals have the same star, centered at (2600, 1410).
    corner = image.crop((int(.85*w), int(.85*h), w, h))
    x, y = corner.width - round(w*120/2720), corner.height - round(h*120/1530)
    if max(corner.getpixel((x, y))) < 75:
        return  # already clean
    r = round(h*36/1530)
    tile = corner.crop((x-r, y-r, x+r, y+r))
    donor = corner.crop((x+r, y-r, x+3*r, y+r))
    # Horizontal clone keeps the straight lower edge of the gym floor aligned.
    mask = Image.new('L', tile.size)
    ImageDraw.Draw(mask).ellipse((4, 4, 2*r-4, 2*r-4), fill=255)
    tile.paste(donor, mask=mask.filter(ImageFilter.GaussianBlur(2)))
    image.paste(tile, (w-corner.width+x-r, h-corner.height+y-r))
    image.save(path)


def character(name):
    path = ROOT / 'sprites'
    im = Image.open(path / (name + '_raw.png')).convert('RGB')
    w, h = im.size
    im.paste('white', (int(.85*w), int(.85*h), w, h))
    red, green, blue = im.split()
    low = ImageChops.darker(red, ImageChops.darker(green, blue))
    high = ImageChops.lighter(red, ImageChops.lighter(green, blue))
    neutral = ImageChops.subtract(high, low).point(lambda d: 255 if d < 17 else 0)
    background = ImageChops.darker(neutral, low.point(lambda v: 255 if v >= 228 else 0))
    edge = low.point(lambda v: 255 if v >= 158 else 0)
    ImageDraw.floodfill(edge, (0, 0), 128)
    outside = edge.point(lambda v: 255 if v == 128 else 0)
    alpha = ImageChops.invert(ImageChops.lighter(outside, background))
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    im.putalpha(alpha)
    im = im.crop(alpha.getbbox())
    im.thumbnail((576, 576), Image.Resampling.NEAREST, reducing_gap=None)
    im.crop(im.getbbox()).save(path / (name + '.png'))


if __name__ == '__main__':
    for asset in ('seoul_training_gym', 'c_rank_crystal_cavern'):
        clean_map(asset)
    for asset in ('han_songyi', 'lizardman_warrior', 'mana_golem_boss'):
        character(asset)
    prepare('knight_killer')
