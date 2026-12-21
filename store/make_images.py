#!/usr/bin/env python3
"""Turn raw iPhone screenshots into App Store marketing images (1320x2868, RGB, no alpha).
Usage: python3 make_images.py <input_dir> <output_dir>
"""
import os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H = 1320, 2868
NAVY, YELLOW, WHITE = (20, 40, 70), (255, 196, 0), (255, 255, 255)
BEZEL, RADIUS = 24, 110
PHONE_W = 1100            # outer width incl. bezel
PHONE_TOP = 560
MARGIN = 80
FONT_PATHS = [
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf",
    "/usr/share/fonts/opentype/inter/Inter-Bold.otf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]

# (headline, words to colour yellow)
HEADLINES = {
    1: ("Every $5 beer in NYC, on one map", ["$5", "beer"]),
    2: ("See what's on right now", ["right", "now"]),
    3: ("Tap a spot for the deal, hours and source", ["deal,", "hours", "source"]),
    4: ("Plan for later tonight", ["later", "tonight"]),
    5: ("Fill in your neighborhood map", ["neighborhood", "map"]),
}

def load_font(size):
    for p in FONT_PATHS:
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()

def wrap(words, font, draw, maxw):
    """Balanced wrap into <=2 lines; returns list of word-lists or None if it doesn't fit."""
    space = draw.textlength(" ", font=font)
    def width(ws):
        return sum(draw.textlength(w, font=font) for w in ws) + space * (len(ws) - 1)
    if width(words) <= maxw:
        return [words]
    best = None
    for i in range(1, len(words)):
        a, b = words[:i], words[i:]
        wa, wb = width(a), width(b)
        if max(wa, wb) <= maxw and (best is None or max(wa, wb) < best[0]):
            best = (max(wa, wb), [a, b])
    return best[1] if best else None

def draw_headline(img, text, yellow):
    d = ImageDraw.Draw(img)
    words = text.split()
    size = 124
    while size > 60:
        font = load_font(size)
        lines = wrap(words, font, d, W - 2 * MARGIN)
        if lines:
            break
        size -= 4
    space = d.textlength(" ", font=font)
    line_h = int(size * 1.15)
    block_h = line_h * len(lines)
    area_top, area_bot = 90, PHONE_TOP - 40
    y = area_top + (area_bot - area_top - block_h) // 2
    for ws in lines:
        total = sum(d.textlength(w, font=font) for w in ws) + space * (len(ws) - 1)
        x = (W - total) / 2
        for w in ws:
            col = YELLOW if w in yellow else WHITE
            d.text((x, y), w, font=font, fill=col)
            x += d.textlength(w, font=font) + space
        y += line_h

def rounded_mask(size, radius, ss=4):
    w, h = size
    m = Image.new("L", (w * ss, h * ss), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w * ss - 1, h * ss - 1), radius * ss, fill=255)
    return m.resize((w, h), Image.LANCZOS)

def compose(shot_path, n, out_path):
    canvas = Image.new("RGB", (W, H), NAVY)
    text, yellow = HEADLINES[n]
    draw_headline(canvas, text, yellow)

    shot = Image.open(shot_path).convert("RGB")
    sw = PHONE_W - 2 * BEZEL
    sh = round(shot.height * sw / shot.width)       # fit width
    shot = shot.resize((sw, sh), Image.LANCZOS)
    pw, ph = PHONE_W, sh + 2 * BEZEL
    px, py = (W - pw) // 2, PHONE_TOP

    # drop shadow
    pad = 120
    sh_layer = Image.new("L", (pw + 2 * pad, ph + 2 * pad), 0)
    sh_layer.paste(rounded_mask((pw, ph), RADIUS), (pad, pad))
    sh_layer = sh_layer.filter(ImageFilter.GaussianBlur(40)).point(lambda v: int(v * 0.55))
    canvas.paste(Image.new("RGB", sh_layer.size, (4, 10, 22)), (px - pad, py - pad + 30), sh_layer)

    # phone body (bezel) + screen
    phone = Image.new("RGB", (pw, ph), (12, 14, 18))
    ImageDraw.Draw(phone).rounded_rectangle((1, 1, pw - 2, ph - 2), RADIUS, outline=(58, 62, 72), width=3)
    screen = shot.copy()
    phone.paste(screen, (BEZEL, BEZEL), rounded_mask((sw, sh), RADIUS - BEZEL))
    canvas.paste(phone, (px, py), rounded_mask((pw, ph), RADIUS))

    canvas = canvas.convert("RGB")
    canvas.save(out_path, "PNG", icc_profile=None, optimize=True)

def main():
    if len(sys.argv) != 3:
        sys.exit("Usage: python3 make_images.py <input_dir> <output_dir>")
    indir, outdir = sys.argv[1:]
    os.makedirs(outdir, exist_ok=True)
    for n in range(1, 6):
        src = os.path.join(indir, f"screen{n}.png")
        if not os.path.exists(src):
            print(f"skip screen{n}.png (missing)")
            continue
        out = os.path.join(outdir, f"screen{n}.png")
        compose(src, n, out)
        print("wrote", out)

if __name__ == "__main__":
    main()
