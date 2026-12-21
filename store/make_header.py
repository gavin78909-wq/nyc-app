#!/usr/bin/env python3
"""App Store "creative assets" for Five Dollar Pint: product page header + search results.

Apple added these at WWDC26 (App Store Connect > your app > Asset Library, then
Product Page Information > Header and Search Results). They show on iOS 27 /
iPadOS 27 and later. Specs (App Store Connect Help, "Creative assets specifications"):

  placement           size (px)        safe area (w x h at x, y)      format
  header              3840 x 1646      1646 x 661 at (1097, 493)      PNG
  search results      3840 x 2560 max  2168 x 1030 at (836, 765)      PNG/JPEG (min 1920 x 1280)
  universal (both)    5244 x 2950      1402 x 962 at (1921, 660)      PNG

No alpha allowed. Everything important (icon, headline) is kept inside the safe area;
the street grid, pins, yellow band and optional phones are "auxiliary art" that may be cropped.

Usage:
  python3 make_header.py <output_dir> [--icon ../assets/icon.png] [--shots <raw_screenshot_dir>] [--guides]

--shots: folder with screen1.png ... (raw app screenshots); two of them are shown as
         phones at the sides, outside the safe area. Optional.
--guides: also writes *_guides.png with the safe area outlined, for checking only (don't upload those).
"""
import argparse, math, os, random
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
NAVY, NAVY_LINE, YELLOW, WHITE = (0x0B, 0x14, 0x24), (0x1A, 0x27, 0x3E), (0xFF, 0xC4, 0x00), (255, 255, 255)
FONT = os.path.join(HERE, "Anton-Regular.ttf")

PLACEMENTS = {
    # name: (W, H, (safe x, y, w, h))
    "header": (3840, 1646, (1097, 493, 1646, 661)),
    "search_results": (3840, 2560, (836, 765, 2168, 1030)),
    "universal": (5244, 2950, (1921, 660, 1402, 962)),
}
LINES = [("CHEAP BEERS", WHITE), ("& COCKTAILS", YELLOW), ("NEAR YOU", WHITE)]
WORDMARK = "FIVE DOLLAR PINT"


def font(size):
    return ImageFont.truetype(FONT, size) if os.path.exists(FONT) else ImageFont.load_default(size)


def squircle(img, size):
    img = img.convert("RGB").resize((size, size), Image.LANCZOS)
    ss = 4
    m = Image.new("L", (size * ss, size * ss), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size * ss - 1, size * ss - 1), int(size * 0.225) * ss, fill=255)
    return img, m.resize((size, size), Image.LANCZOS)


def street_grid(c, W, H, step):
    """Faint Manhattan-style grid (rotated ~29 degrees) across the whole canvas."""
    d = ImageDraw.Draw(c)
    a = math.radians(29)
    ca, sa = math.cos(a), math.sin(a)
    L = W + H
    for k in range(-L // step, L // step + 1):
        o = k * step
        # avenues
        x0, y0 = W / 2 + o * ca - L * sa, H / 2 + o * sa + L * ca
        x1, y1 = W / 2 + o * ca + L * sa, H / 2 + o * sa - L * ca
        d.line((x0, y0, x1, y1), fill=NAVY_LINE, width=max(2, step // 22))
    for k in range(-L // (step // 3), L // (step // 3) + 1):
        o = k * (step // 3)
        x0, y0 = W / 2 - o * sa - L * ca, H / 2 + o * ca - L * sa
        x1, y1 = W / 2 - o * sa + L * ca, H / 2 + o * ca + L * sa
        d.line((x0, y0, x1, y1), fill=NAVY_LINE, width=max(1, step // 40))


def pin(c, cx, cy, r, color, label=None):
    """Map pin with its tip at (cx, cy)."""
    ss = 3
    w, h = int(r * 2.2), int(r * 3.1)
    lay = Image.new("L", (w * ss, h * ss), 0)
    d = ImageDraw.Draw(lay)
    R = r * ss
    ccx, ccy = w * ss / 2, R + 0.1 * R
    d.ellipse((ccx - R, ccy - R, ccx + R, ccy + R), fill=255)
    d.polygon([(ccx - R * 0.78, ccy + R * 0.62), (ccx + R * 0.78, ccy + R * 0.62), (ccx, h * ss - 1)], fill=255)
    d.ellipse((ccx - R * 0.42, ccy - R * 0.42, ccx + R * 0.42, ccy + R * 0.42), fill=0)
    lay = lay.resize((w, h), Image.LANCZOS)
    c.paste(Image.new("RGB", (w, h), color), (int(cx - w / 2), int(cy - h)), lay)


def phone(shot, width):
    bezel, radius = int(width * 0.021), int(width * 0.113)
    sw = width - 2 * bezel
    shot = shot.convert("RGB")
    sh = round(shot.height * sw / shot.width)
    shot = shot.resize((sw, sh), Image.LANCZOS)
    ph = sh + 2 * bezel
    body = Image.new("RGB", (width, ph), (14, 16, 20))
    ImageDraw.Draw(body).rounded_rectangle((1, 1, width - 2, ph - 2), radius, outline=(60, 64, 74), width=3)
    sm = Image.new("L", (sw, sh), 0)
    ImageDraw.Draw(sm).rounded_rectangle((0, 0, sw - 1, sh - 1), radius - bezel, fill=255)
    body.paste(shot, (bezel, bezel), sm)
    m = Image.new("L", (width, ph), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, width - 1, ph - 1), radius, fill=255)
    return body, m


def fit(d, lines, maxw, maxh, gap_ratio=0.12):
    size = 1200
    while size > 20:
        f = font(size)
        hs = [d.textbbox((0, 0), "H", font=f)[3] - d.textbbox((0, 0), "H", font=f)[1]]
        total_h = hs[0] * len(lines) + int(size * gap_ratio) * (len(lines) - 1)
        if all(d.textlength(t, font=f) <= maxw for t in lines) and total_h <= maxh:
            return size, hs[0], int(size * gap_ratio)
        size -= 4
    return size, size, 2


def make(name, W, H, safe, icon_path, shots, guides, outdir):
    sx, sy, sw, sh = safe
    c = Image.new("RGB", (W, H), NAVY)
    street_grid(c, W, H, step=max(220, W // 14))

    # yellow band along the bottom (~22%), like the screenshots
    band_top = int(H * 0.78)
    ImageDraw.Draw(c).rectangle((0, band_top, W, H), fill=YELLOW)

    # scattered deal pins in the auxiliary area (fixed seed: same output every run)
    rnd = random.Random(5)
    r0 = int(H * 0.028)
    placed = 0
    while placed < 26:
        x, y = rnd.uniform(0.03, 0.97) * W, rnd.uniform(0.10, 0.76) * H
        if sx - r0 * 3 < x < sx + sw + r0 * 3 and sy - r0 * 4 < y < sy + sh + r0 * 4:
            continue  # keep the safe area clean
        r = int(r0 * rnd.uniform(0.6, 1.15))
        col = YELLOW if rnd.random() < 0.55 else (0x8A, 0x6E, 0x12)
        pin(c, x, y, r, col)
        placed += 1

    # optional phones at the sides, bleeding off the bottom
    if shots:
        files = [os.path.join(shots, f"screen{i}.png") for i in (2, 3, 1, 4, 5)]
        files = [f for f in files if os.path.exists(f)][:2]
        pw = int(min(sx * 0.62, H * 0.38))
        for i, f in enumerate(files):
            body, m = phone(Image.open(f), pw)
            px = int(sx / 2 - pw / 2) if i == 0 else int(sx + sw + (W - sx - sw) / 2 - pw / 2)
            py = int(H * 0.16)
            pad = 80
            sh_ = Image.new("L", (body.width + 2 * pad, body.height + 2 * pad), 0)
            sh_.paste(m, (pad, pad))
            sh_ = sh_.filter(ImageFilter.GaussianBlur(40)).point(lambda v: int(v * 0.5))
            c.paste(Image.new("RGB", sh_.size, (2, 6, 14)), (px - pad, py - pad + 24), sh_)
            c.paste(body, (px, py), m)

    # safe area: icon + headline + wordmark
    d = ImageDraw.Draw(c)
    inset = int(min(sw, sh) * 0.04)
    ax, ay, aw, ah = sx + inset, sy + inset, sw - 2 * inset, sh - 2 * inset
    icon = Image.open(icon_path)
    horizontal = aw / ah > 1.9
    if horizontal:
        isz = int(ah * 0.86)
        gap = int(isz * 0.12)
        tw_max = aw - isz - gap
        size, ch, lg = fit(d, [t for t, _ in LINES], tw_max, ah)
        f = font(size)
        text_w = max(d.textlength(t, font=f) for t, _ in LINES)
        block_w = isz + gap + text_w
        x0 = ax + (aw - block_w) / 2
        ic, im = squircle(icon, isz)
        c.paste(ic, (int(x0), int(ay + (ah - isz) / 2)), im)
        text_h = ch * len(LINES) + lg * (len(LINES) - 1)
        y = ay + (ah - text_h) / 2
        for t, col in LINES:
            bb = d.textbbox((0, 0), t, font=f)
            d.text((x0 + isz + gap - bb[0], y - bb[1]), t, font=f, fill=col)
            y += ch + lg
    else:
        isz = int(ah * 0.40)
        gap = int(isz * 0.14)
        size, ch, lg = fit(d, [t for t, _ in LINES], aw, ah - isz - gap)
        f = font(size)
        text_h = ch * len(LINES) + lg * (len(LINES) - 1)
        y = ay + (ah - (isz + gap + text_h)) / 2
        ic, im = squircle(icon, isz)
        c.paste(ic, (int(ax + (aw - isz) / 2), int(y)), im)
        y += isz + gap
        for t, col in LINES:
            bb = d.textbbox((0, 0), t, font=f)
            d.text((ax + (aw - (bb[2] - bb[0])) / 2 - bb[0], y - bb[1]), t, font=f, fill=col)
            y += ch + lg

    # wordmark in the band (auxiliary; it's fine if a device crops it, the icon carries the brand)
    wf = font(int((H - band_top) * 0.34))
    bb = d.textbbox((0, 0), WORDMARK, font=wf)
    d.text(((W - (bb[2] - bb[0])) / 2 - bb[0], band_top + ((H - band_top) - (bb[3] - bb[1])) / 2 - bb[1]),
           WORDMARK, font=wf, fill=NAVY)

    out = os.path.join(outdir, f"{name}_{W}x{H}.png")
    c.convert("RGB").save(out, "PNG", optimize=True)
    print("wrote", out)
    if guides:
        g = c.copy()
        ImageDraw.Draw(g).rectangle((sx, sy, sx + sw, sy + sh), outline=(255, 0, 80), width=max(4, W // 600))
        gout = os.path.join(outdir, f"{name}_{W}x{H}_guides.png")
        g.save(gout, "PNG")
        print("wrote", gout, "(check only, don't upload)")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("outdir")
    ap.add_argument("--icon", default=os.path.join(HERE, "..", "assets", "icon.png"))
    ap.add_argument("--shots", help="folder with raw screen1.png ... screen5.png (optional)")
    ap.add_argument("--guides", action="store_true")
    ap.add_argument("--only", choices=list(PLACEMENTS), help="make just one placement")
    a = ap.parse_args()
    os.makedirs(a.outdir, exist_ok=True)
    for name, (W, H, safe) in PLACEMENTS.items():
        if a.only and name != a.only:
            continue
        make(name, W, H, safe, a.icon, a.shots, a.guides, a.outdir)


if __name__ == "__main__":
    main()
