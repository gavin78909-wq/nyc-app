#!/usr/bin/env python3
"""Turn raw iPhone screenshots into App Store marketing images (RGB PNG, no alpha).

Usage: python3 make_images.py <input_dir> <output_dir>

Input: <input_dir>/screen1.png ... screen5.png (raw simulator/device screenshots,
any 19.5:9 size, e.g. 1320x2868 or 1206x2622).
Output:
  <output_dir>/screenN.png          1320x2868  iPhone 6.9" (Dynamic Island, large display)
  <output_dir>/6.3-inch/screenN.png 1206x2622  iPhone 6.3" (Dynamic Island, medium display),
                                               the size App Store Connect now lists as REQUIRED.
"""
import os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H = 1320, 2868
BG, YELLOW, WHITE = (0x0B, 0x14, 0x24), (0xFF, 0xC4, 0x00), (255, 255, 255)
BAND_TOP = int(H * 0.78)            # bottom ~22% accent band
BEZEL, RADIUS, PHONE_W = 22, 120, 1060
MARGIN = 70
HERE = os.path.dirname(os.path.abspath(__file__))
FONT_PATHS = [
    os.path.join(HERE, "Anton-Regular.ttf"),
    "/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf",
    "/System/Library/Fonts/Supplemental/Impact.ttf",
    os.path.join(HERE, "Oswald.ttf"),
    "/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]

HEADLINES = {
    2: ("WHAT'S ON", "RIGHT NOW"),
    3: ("EVERY DEAL,", "ONE TAP AWAY"),
    4: ("PLAN FOR", "LATER TONIGHT"),
    5: ("LIGHT UP", "YOUR CITY"),
}
HERO_LINES = [("CHEAP BEERS", WHITE), ("& COCKTAILS", YELLOW), ("NEAR YOU", WHITE)]
# No "FREE" here: Guideline 2.3.7 says screenshots should not include pricing information.
PILL_TEXT = "NO ADS \u00b7 NO SIGN-UP \u00b7 21+"
SMALL_W, SMALL_H = 1206, 2622
USED_FONT = [None]

def load_font(size):
    for p in FONT_PATHS:
        if os.path.exists(p):
            try:
                f = ImageFont.truetype(p, size)
            except Exception:
                continue
            if p.endswith("Oswald.ttf"):
                try:
                    f.set_variation_by_name("Bold")
                except Exception:
                    pass
            USED_FONT[0] = p
            return f
    USED_FONT[0] = "PIL default"
    return ImageFont.load_default()

def fit_size(texts, maxw, start, d):
    size = start
    while size > 20:
        f = load_font(size)
        if all(d.textlength(t, font=f) <= maxw for t in texts):
            return size
        size -= 2
    return size

def draw_centered(d, text, font, y, fill):
    bb = d.textbbox((0, 0), text, font=font)
    x = (W - (bb[2] - bb[0])) / 2 - bb[0]
    d.text((x, y - bb[1]), text, font=font, fill=fill)
    return bb[3] - bb[1]

def rounded_mask(size, radius, ss=4):
    w, h = size
    m = Image.new("L", (w * ss, h * ss), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w * ss - 1, h * ss - 1), radius * ss, fill=255)
    return m.resize((w, h), Image.LANCZOS)

def body_mask(size, radius, ss=4):
    """Rounded top corners, square bottom (bottom is off-canvas)."""
    w, h = size
    m = Image.new("L", (w * ss, (h + radius) * ss), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w * ss - 1, (h + radius) * ss - 1), radius * ss, fill=255)
    return m.crop((0, 0, w * ss, h * ss)).resize((w, h), Image.LANCZOS)

def compose(shot_path, n, out_path):
    canvas = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(canvas)
    d.rectangle((0, BAND_TOP, W, H), fill=YELLOW)
    maxw = W - 2 * MARGIN

    if n == 1:
        size = fit_size([t for t, _ in HERO_LINES], maxw, 330, d)
        font = load_font(size)
        ch = d.textbbox((0, 0), "H", font=font)[3] - d.textbbox((0, 0), "H", font=font)[1]
        gap = int(size * 0.14)
        y = 130
        for t, col in HERO_LINES:
            draw_centered(d, t, font, y, col)
            y += ch + gap
        # pill
        pf = load_font(70)
        tw = d.textlength(PILL_TEXT, font=pf)
        pw_, ph_ = int(tw + 110), 130
        px_, py_ = (W - pw_) // 2, y + 25
        d.rounded_rectangle((px_, py_, px_ + pw_, py_ + ph_), ph_ // 2, outline=YELLOW, width=7)
        pb = d.textbbox((0, 0), "H", font=pf)
        draw_centered(d, PILL_TEXT, pf, py_ + (ph_ - (pb[3] - pb[1])) // 2, YELLOW)
        phone_top = max(900, py_ + ph_ + 70)
    else:
        l1, l2 = HEADLINES[n]
        # One size for screens 2-5 so the set reads as a series (headlines and phones line up).
        size = fit_size([t for pair in HEADLINES.values() for t in pair], maxw, 340, d)
        font = load_font(size)
        ch = d.textbbox((0, 0), "H", font=font)[3] - d.textbbox((0, 0), "H", font=font)[1]
        gap = int(size * 0.14)
        y = 140
        h1 = draw_centered(d, l1, font, y, WHITE)   # actual ink height incl. comma
        y2 = y + max(h1, ch) + int(size * 0.10)
        h2 = draw_centered(d, l2, font, y2, YELLOW)
        phone_top = max(640, y2 + max(h2, ch) + 70)

    shot = Image.open(shot_path).convert("RGB")
    sw = PHONE_W - 2 * BEZEL
    sh = round(shot.height * sw / shot.width)
    shot = shot.resize((sw, sh), Image.LANCZOS)
    pw, ph = PHONE_W, sh + BEZEL      # no bottom bezel: phone bleeds off the bottom edge
    px = (W - pw) // 2

    # subtle shadow (drawn on bg; band stays clean beneath phone edges)
    pad = 100
    lay = Image.new("L", (pw + 2 * pad, ph + 2 * pad), 0)
    lay.paste(body_mask((pw, ph), RADIUS), (pad, pad))
    lay = lay.filter(ImageFilter.GaussianBlur(36)).point(lambda v: int(v * 0.45))
    canvas.paste(Image.new("RGB", lay.size, (2, 6, 14)), (px - pad, phone_top - pad + 20), lay)

    phone = Image.new("RGB", (pw, ph), (14, 16, 20))
    ImageDraw.Draw(phone).rounded_rectangle((1, 1, pw - 2, ph + RADIUS), RADIUS, outline=(60, 64, 74), width=3)
    phone.paste(shot, (BEZEL, BEZEL), body_mask((sw, sh), RADIUS - BEZEL))
    canvas.paste(phone, (px, phone_top), body_mask((pw, ph), RADIUS))

    canvas = canvas.convert("RGB")
    canvas.save(out_path, "PNG", optimize=True)
    return canvas

def main():
    if len(sys.argv) != 3:
        sys.exit("Usage: python3 make_images.py <input_dir> <output_dir>")
    indir, outdir = sys.argv[1:]
    os.makedirs(outdir, exist_ok=True)
    small_dir = os.path.join(outdir, "6.3-inch")
    os.makedirs(small_dir, exist_ok=True)
    for n in range(1, 6):
        src = os.path.join(indir, f"screen{n}.png")
        if not os.path.exists(src):
            print(f"skip screen{n}.png (missing)")
            continue
        out = os.path.join(outdir, f"screen{n}.png")
        img = compose(src, n, out)
        small = os.path.join(small_dir, f"screen{n}.png")
        # Same 19.5:9 shape (0.07% difference), so a straight resize is fine.
        img.resize((SMALL_W, SMALL_H), Image.LANCZOS).save(small, "PNG", optimize=True)
        print("wrote", out, "and", small, "font:", USED_FONT[0])

if __name__ == "__main__":
    main()
