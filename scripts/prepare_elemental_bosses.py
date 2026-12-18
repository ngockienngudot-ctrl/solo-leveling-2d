"""Build four-pose, bottom-centred strips. Requires Pillow and NumPy."""
from pathlib import Path
from PIL import Image, ImageFilter
import numpy as np

ROOT = Path(__file__).resolve().parents[1] / 'assets' / 'sprites'
BOSSES = ('mana_golem', 'frost_yeti', 'storm_minotaur', 'abyssal_naga', 'magma_ogre')


def cutout(frame):
    rgb = np.asarray(frame)
    lo, hi = rgb.min(axis=2), rgb.max(axis=2)
    neutral = (lo > 228) & (hi - lo < 22)
    # Flood horizontal runs instead of enqueuing millions of single pixels.
    paper = np.zeros_like(neutral)
    h, w = neutral.shape
    def fill(x, y):
        todo = [(x, y)]
        while todo:
            x, y = todo.pop()
            if paper[y,x] or not neutral[y,x]:
                continue
            row = neutral[y]
            left = np.flatnonzero(~row[:x])
            right = np.flatnonzero(~row[x:])
            a = left[-1]+1 if left.size else 0
            b = x+right[0] if right.size else w
            paper[y,a:b] = True
            for j in (y-1, y+1):
                if 0 <= j < h:
                    run = neutral[j,a:b] & ~paper[j,a:b]
                    starts = np.flatnonzero(run & ~np.r_[False, run[:-1]])
                    todo.extend((a+i, j) for i in starts)

    for x,y in ((0, 0), (w-1, 0), (0, h-1), (w-1, h-1)):
        fill(x,y)
    # Large enclosed paper holes between legs, excluding small highlights.
    pure = (lo >= 251) & (hi-lo <= 4) & ~paper
    holes = Image.fromarray(pure).convert("L").filter(ImageFilter.MinFilter(15))
    for y, x in zip(*np.where(np.asarray(holes))):
        if not paper[y,x]:
            fill(x,y)
    alpha = Image.fromarray((~paper).astype('uint8')*255)
    # Only trim neutral antialiasing bordering transparent pixels.
    edge = np.asarray(alpha.filter(ImageFilter.MinFilter(3))) == 0
    a = np.array(alpha)
    a[edge & (lo > 151) & (hi-lo < 24)] = 0
    frame.putalpha(Image.fromarray(a))
    return frame.crop(frame.getbbox())


def prepare(name):
    src = Image.open(ROOT / f'{name}_boss_sheet_raw.png').convert('RGB')
    w, h = src.width//2, src.height//2
    frames = [cutout(src.crop((x*w, y*h, (x+1)*w, (y+1)*h)))
              for y in range(2) for x in range(2)]
    cw, ch = max(f.width for f in frames), max(f.height for f in frames)
    sheet = Image.new('RGBA', (4*cw, ch))
    for i, f in enumerate(frames):
        sheet.paste(f, (i*cw+(cw-f.width)//2, ch-f.height))
    assert cw < 1024 and ch < 1024, (name,cw,ch)
    sheet.save(ROOT / f'{name}_boss_sheet.png')
    print(name, cw, ch, [f.size for f in frames], flush=True)


def prepare_chest():
    src = Image.open(ROOT / 'dungeon_chest_sheet_raw.png').convert('RGB')
    mid = src.width // 2
    frames = [cutout(src.crop((0, 0, mid, src.height))),
              cutout(src.crop((mid, 0, src.width, src.height)))]
    cw, ch = max(f.width for f in frames), max(f.height for f in frames)
    sheet = Image.new('RGBA', (2 * cw, ch))
    for i, f in enumerate(frames):
        sheet.paste(f, (i * cw + (cw - f.width) // 2, ch - f.height))
    if cw >= 512 or ch >= 512:
        scale = 0.5
        while cw * scale >= 512 or ch * scale >= 512:
            scale *= 0.5
        sheet = sheet.resize((max(2, round(sheet.width * scale)), max(1, round(sheet.height * scale))), Image.NEAREST)
    sheet.save(ROOT / 'dungeon_chest_sheet.png')
    print('chest_sheet', sheet.size, [f.size for f in frames], flush=True)


if __name__ == '__main__':
    for boss in BOSSES:
        prepare(boss)
    prepare_chest()
