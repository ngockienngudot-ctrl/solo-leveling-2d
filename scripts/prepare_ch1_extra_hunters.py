"""
Prepare 3 Chapter 1 extra raid hunter sprites from *_raw.png:
  - raid_hunter_1_raw.png -> raid_hunter_1.png (height synced to jinwoo.png 116px)
  - raid_hunter_2_raw.png -> raid_hunter_2.png (height synced to 114px)
  - raid_hunter_3_raw.png -> raid_hunter_3.png (height synced to 109px)

Reuses extract_clean_sprite from prepare_ch1_ch5_cast.py:
  - Wipes bottom-right 15% x 15% corner clean white to remove corner logo.
  - Runs 4-corner BFS flood-fill removing white/near-white background (alpha = 0).
  - Trims tight bounding box and resizes with Image.NEAREST + 2px transparent padding.
"""
from pathlib import Path
from prepare_ch1_ch5_cast import extract_clean_sprite

ROOT = Path(__file__).resolve().parent.parent

EXTRA_SPECS = [
    ("raid_hunter_1_raw.png", "raid_hunter_1.png", 116),
    ("raid_hunter_2_raw.png", "raid_hunter_2.png", 114),
    ("raid_hunter_3_raw.png", "raid_hunter_3.png", 109),
]


def main() -> None:
    sprites_dir = ROOT / "assets" / "sprites"
    for raw_name, out_name, tgt_h in EXTRA_SPECS:
        extract_clean_sprite(sprites_dir / raw_name, sprites_dir / out_name, tgt_h)


if __name__ == "__main__":
    main()
