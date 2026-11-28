"""Lay screenshots out side by side for review.

usage:
  python3 sheet.py grid  OUT.png CELL_W MAX_H COLS file1 file2 ...   # one cell per screenshot (cropped to MAX_H)
  python3 sheet.py strip OUT_PREFIX CELL_W SEG_H COLS file           # one long page cut into columns, COLS per sheet
Sizes are in output pixels. Labels come from the file names.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

GAP, LABEL, BG = 14, 22, (38, 40, 44)


def font(size: int = 14):
    for p in ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"):
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def fit(im: Image.Image, w: int) -> Image.Image:
    return im if im.width == w else im.resize((w, max(1, round(im.height * w / im.width))), Image.LANCZOS)


def grid(out: str, cell_w: int, max_h: int, cols: int, files: list[str]):
    cells = []
    for f in files:
        im = fit(Image.open(f).convert("RGB"), cell_w)
        cut = im.height > max_h
        cells.append((Path(f).stem + ("  (cut)" if cut else ""), im.crop((0, 0, cell_w, min(im.height, max_h)))))
    rows = [cells[i:i + cols] for i in range(0, len(cells), cols)]
    width = GAP + cols * (cell_w + GAP)
    height = GAP + sum(LABEL + max(c[1].height for c in r) + GAP for r in rows)
    sheet = Image.new("RGB", (width, height), BG)
    d, f14 = ImageDraw.Draw(sheet), font(14)
    y = GAP
    for r in rows:
        x = GAP
        for label, im in r:
            d.text((x, y), label[:int(cell_w / 7.4)], fill=(235, 235, 235), font=f14)
            sheet.paste(im, (x, y + LABEL))
            x += cell_w + GAP
        y += LABEL + max(c[1].height for c in r) + GAP
    sheet.save(out)
    print(out, sheet.size)


def strip(prefix: str, cell_w: int, seg_h: int, cols: int, f: str):
    im = fit(Image.open(f).convert("RGB"), cell_w)
    segs = [im.crop((0, y, cell_w, min(y + seg_h, im.height))) for y in range(0, im.height, seg_h)]
    for n, i in enumerate(range(0, len(segs), cols)):
        part = segs[i:i + cols]
        sheet = Image.new("RGB", (GAP + len(part) * (cell_w + GAP), GAP + LABEL + seg_h + GAP), BG)
        d, f14 = ImageDraw.Draw(sheet), font(14)
        d.text((GAP, GAP), f"{Path(f).stem}  ·  part {n + 1}  ·  y = {i * seg_h}px on", fill=(235, 235, 235), font=f14)
        for j, s in enumerate(part):
            sheet.paste(s, (GAP + j * (cell_w + GAP), GAP + LABEL))
        out = f"{prefix}-{n + 1}.png"
        sheet.save(out)
        print(out, sheet.size)


if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "grid":
        grid(sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]), sys.argv[6:])
    else:
        strip(sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]), sys.argv[6])
