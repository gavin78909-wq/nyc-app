#!/usr/bin/env python3
"""Turn raw iPhone screenshots into App Store marketing images (RGB PNG, no alpha).

The set follows the layout of Progressive Overload's store screenshots (same developer),
in Five Dollar Pint's colours (navy + yellow):
  1. hero list: three 2-line headlines, deal cards popping out of a tilted phone,
     yellow band with a laurel "BUILT ON <N> NYC drink spots"   (phone: deal list)
  2. brand: icon + name, outlined pill, tilted phone with floating cards   (phone: map)
  3. infographic: "EVERY DEAL / CITES ITS SOURCE", rows of cards, a big yellow card,
     one-line explainer, phone peeking at the bottom                      (phone: spot details)
  4. "PLAN FOR / LATER TONIGHT", straight phone                           (phone: time picker)
  5. "LIGHT UP / YOUR CITY", straight phone                               (phone: neighborhoods)

Usage: python3 make_images.py <input_dir> <output_dir> [--count N] [--deals ../data/deals.json]
                              [--icon ../assets/icon.png]

Input (raw simulator/device screenshots, any 19.5:9 size, e.g. 1320x2868):
  screen1.png map with pins, screen2.png deal list, screen3.png spot details,
  screen4.png time picker, screen5.png neighborhoods.
Output:
  <output_dir>/screenN.png          1320x2868  iPhone 6.9"
  <output_dir>/6.3-inch/screenN.png 1206x2622  iPhone 6.3"

N on screen 1 is counted from data/deals.json with the app's own rules (see count_map_places);
--count overrides it.
"""
import argparse, json, math, os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H = 1320, 2868
SMALL_W, SMALL_H = 1206, 2622
# Knicks-style palette: royal blue + orange (colours only, no team marks).
BG, BG_TOP = (0x00, 0x6B, 0xB6), (0x1F, 0x86, 0xD1)
YELLOW, WHITE, NAVY = (0xF5, 0x84, 0x26), (255, 255, 255), (0x00, 0x3E, 0x7E)  # YELLOW = accent (orange)
CARD, CARD_LINE, MUTED = (0x00, 0x52, 0x96), (0x4A, 0x9A, 0xDE), (0xD6, 0xE4, 0xF2)
BAND_TOP = 2066                      # yellow band: bottom 28%, as in PO's set
MARGIN = 90
HEAD_SIZE = 178                      # one headline size for the whole set
HEAD_TOP = 190                       # top of the first headline line on every screen
HERE = os.path.dirname(os.path.abspath(__file__))

# Which raw shot goes in which design.
SHOT_FOR = {1: "screen2.png", 2: "screen1.png", 3: "screen3.png", 4: "screen4.png", 5: "screen5.png"}

HERO_PAIRS = [("FIND", "CHEAP DRINKS"), ("SEE WHAT'S", "ON NOW"), ("PLAN", "YOUR NIGHT")]
HEADLINES = {3: ("EVERY DEAL", "CITES ITS SOURCE"), 4: ("PLAN FOR", "LATER TONIGHT"), 5: ("LIGHT UP", "YOUR CITY")}
# No "FREE" and no prices in the pill: Guideline 2.3.7 (no pricing info in screenshots).
PILL_TEXT = "NO ADS  \u00b7  NO SIGN-UP  \u00b7  21+"

DISPLAY_FONTS = [
    os.path.join(HERE, "Anton-Regular.ttf"),
    "/System/Library/Fonts/Supplemental/Impact.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf",
]
# Small text: Helvetica / SF on a Mac, DejaVu Sans Bold elsewhere.
SANS_FONTS = [
    "/System/Library/Fonts/Helvetica.ttc",
    "/System/Library/Fonts/HelveticaNeue.ttc",
    "/System/Library/Fonts/SFNS.ttf",
    "/Library/Fonts/Arial Bold.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]
_cache, USED = {}, {}


def display(size):
    key = ("d", size)
    if key not in _cache:
        for p in DISPLAY_FONTS:
            if os.path.exists(p):
                _cache[key] = ImageFont.truetype(p, size)
                USED["display"] = p
                break
        else:
            _cache[key] = ImageFont.load_default(size)
    return _cache[key]


def _bold_face(path, size):
    """A bold face from a font file (collection index or variable font), or None."""
    if path.endswith(".ttc"):
        for i in range(12):
            try:
                f = ImageFont.truetype(path, size, index=i)
            except Exception:
                break
            if f.getname()[1].strip().lower() == "bold":
                return f
        return None
    f = ImageFont.truetype(path, size)
    if "SFNS" in path:
        try:
            f.set_variation_by_name("Bold")
        except Exception:
            pass
    return f


def sans(size):
    key = ("s", size)
    if key not in _cache:
        for p in SANS_FONTS:
            if os.path.exists(p):
                try:
                    f = _bold_face(p, size)
                except Exception:
                    f = None
                if f:
                    _cache[key] = f
                    USED["sans"] = p
                    break
        else:
            _cache[key] = ImageFont.load_default(size)
    return _cache[key]


# ───────────────────────── the true count ─────────────────────────

MAX_BEER, MAX_COCKTAIL = 5, 10              # src/lib/dealCore.ts
MAP_CATEGORIES = ("happy-hour", "all-day")  # src/lib/dealCore.ts


def count_map_places(path):
    """Places the app shows on the map: App.tsx filters feed.places (gone ones already
    dropped by visiblePlaces in feedCore.ts) with isOnMap (dealCore.ts)."""
    with open(path, encoding="utf-8") as f:
        places = json.load(f)["places"]

    def cheap(i):
        p = i.get("price")
        if p is None:
            return False
        return (i.get("kind") == "beer" and p <= MAX_BEER) or (i.get("kind") in ("cocktail", "well") and p <= MAX_COCKTAIL)

    return sum(
        1 for p in places
        if (p.get("freshness") or {}).get("status") != "gone"
        and (p.get("category") or "happy-hour") in MAP_CATEGORIES
        and any(cheap(i) for i in p.get("items", []))
    )


# ───────────────────────── drawing helpers ─────────────────────────

def background():
    """Navy with a soft lighter glow at the top, like PO's dark gradient."""
    sw, sh = 33, 72
    g = Image.new("RGB", (sw, sh))
    px = g.load()
    for y in range(sh):
        for x in range(sw):
            dx, dy = (x - sw / 2) / sw, y / sh
            t = max(0.0, 1.0 - math.hypot(dx * 1.3, dy * 1.6)) ** 1.6
            px[x, y] = tuple(round(BG[k] + (BG_TOP[k] - BG[k]) * t) for k in range(3))
    return g.resize((W, H), Image.BICUBIC)


def band(c):
    ImageDraw.Draw(c).rectangle((0, BAND_TOP, W, H), fill=YELLOW)


def ink(d, text, font):
    return d.textbbox((0, 0), text, font=font)


def cap_h(font):
    b = font.getbbox("H")
    return b[3] - b[1]


def text_at(d, x, y_top, text, font, fill, anchor="l"):
    """Draw text with its cap top at y_top. anchor l / m / r for x."""
    b = font.getbbox("H")
    w = d.textlength(text, font=font)
    if anchor == "m":
        x -= w / 2
    elif anchor == "r":
        x -= w
    d.text((x, y_top - b[1]), text, font=font, fill=fill)
    return w


def rounded_mask(w, h, r, ss=3):
    m = Image.new("L", (w * ss, h * ss), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w * ss - 1, h * ss - 1), r * ss, fill=255)
    return m.resize((w, h), Image.LANCZOS)


def headline(d, l1, l2, y, x=None, anchor="m", size=HEAD_SIZE):
    """Two-line headline (white / yellow). Returns the y just under line 2."""
    f = display(size)
    ch = cap_h(f)
    gap = int(size * 0.17)
    x = W / 2 if x is None else x
    text_at(d, x, y, l1, f, WHITE, anchor)
    text_at(d, x, y + ch + gap, l2, f, YELLOW, anchor)
    return y + 2 * ch + gap


def shadow(c, alpha, x, y, blur=40, strength=0.55, dy=30):
    """Soft drop shadow from an alpha mask, pasted on c at (x, y)."""
    s = 4
    a = alpha.resize((max(1, alpha.width // s), max(1, alpha.height // s)), Image.BILINEAR)
    pad = blur // s * 3
    big = Image.new("L", (a.width + 2 * pad, a.height + 2 * pad), 0)
    big.paste(a, (pad, pad))
    big = big.filter(ImageFilter.GaussianBlur(blur / s)).point(lambda v: int(v * strength))
    big = big.resize((big.width * s, big.height * s), Image.BILINEAR)
    c.paste(Image.new("RGB", big.size, (1, 4, 10)), (x - pad * s, y - pad * s + dy), big)


def make_phone(shot, width):
    """iPhone-style mockup (RGBA): dark frame, thin metal edge, Dynamic Island."""
    bez = round(width * 0.022)
    sw = width - 2 * bez
    sh = round(shot.height * sw / shot.width)
    h = sh + 2 * bez
    r = round(width * 0.135)
    ph = Image.new("RGBA", (width, h), (0, 0, 0, 0))
    body = Image.new("RGBA", (width, h), (12, 14, 18, 255))
    ImageDraw.Draw(body).rounded_rectangle((2, 2, width - 3, h - 3), r, outline=(78, 84, 96, 255), width=4)
    ph.paste(body, (0, 0), rounded_mask(width, h, r))
    scr = shot.resize((sw, sh), Image.LANCZOS).convert("RGBA")
    # Dynamic Island (simulator screenshots don't include it)
    di_w, di_h = round(sw * 0.31), round(sw * 0.093)
    ImageDraw.Draw(scr).rounded_rectangle(((sw - di_w) // 2, round(sw * 0.03), (sw + di_w) // 2,
                                           round(sw * 0.03) + di_h), di_h // 2, fill=(0, 0, 0, 255))
    ph.paste(scr, (bez, bez), rounded_mask(sw, sh, r - bez))
    return ph


def place_phone(c, phone, cx, top, angle=0.0):
    """Paste phone (rotated CCW by angle, degrees) with its top-centre near (cx, top)."""
    if angle:
        phone = phone.rotate(angle, resample=Image.BICUBIC, expand=True)
    x = round(cx - phone.width / 2)
    shadow(c, phone.split()[3], x, top)
    c.paste(phone, (x, top), phone)
    return x, top, phone.width, phone.height


def check_badge(size):
    ss = 3
    im = Image.new("RGBA", (size * ss, size * ss), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, size * ss - 1, size * ss - 1), int(size * 0.26) * ss, fill=YELLOW)
    s = size * ss
    pts = [(0.27 * s, 0.52 * s), (0.44 * s, 0.68 * s), (0.74 * s, 0.34 * s)]
    lw = int(0.11 * s)
    d.line(pts, fill=NAVY, width=lw, joint="curve")
    for p in (pts[0], pts[2]):
        d.ellipse((p[0] - lw / 2, p[1] - lw / 2, p[0] + lw / 2, p[1] + lw / 2), fill=NAVY)
    return im.resize((size, size), Image.LANCZOS)


def deal_card(w, h, label, value, unit=""):
    """Floating card: small label, big value (+ small unit), yellow check badge."""
    ss = 2
    im = Image.new("RGBA", (w * ss, h * ss), (0, 0, 0, 0))
    ImageDraw.Draw(im).rounded_rectangle((0, 0, w * ss - 1, h * ss - 1), int(h * 0.24) * ss,
                                         fill=CARD + (255,), outline=YELLOW + (255,), width=5 * ss)
    im = im.resize((w, h), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    pad = round(h * 0.28)
    lf, vf, uf = sans(round(h * 0.2)), display(round(h * 0.5)), sans(round(h * 0.17))
    # label stacked above value, left side
    text_at(d, pad, round(h * 0.2), label.upper(), lf, MUTED)
    vy = round(h * 0.2) + cap_h(lf) + round(h * 0.1)
    vw = text_at(d, pad, vy, value, vf, WHITE)
    if unit:
        text_at(d, pad + vw + 14, vy + cap_h(vf) - cap_h(uf), unit, uf, MUTED)
    b = round(h * 0.5)
    badge = check_badge(b)
    im.paste(badge, (w - pad - b + 8, (h - b) // 2), badge)
    return im


def paste_card(c, card, x, y):
    shadow(c, card.split()[3], x, y, blur=28, strength=0.7, dy=18)
    c.paste(card, (x, y), card)


def leaf(d, cx, cy, length, width, ang, fill):
    """Pointed leaf (two circular arcs) centred at (cx, cy), long axis at angle ang (radians)."""
    pts = []
    n = 14
    for side in (1, -1):
        for i in range(n + 1):
            t = i / n if side == 1 else 1 - i / n
            u = (t - 0.5) * length
            v = side * width / 2 * math.sin(math.pi * t) ** 0.8
            pts.append((cx + u * math.cos(ang) - v * math.sin(ang), cy + u * math.sin(ang) + v * math.cos(ang)))
    d.polygon(pts, fill=fill)


def laurel(h, color, mirror=False):
    """One laurel branch (left side), drawn as leaves along an arc. Returns RGBA."""
    ss = 3
    w = round(h * 0.42)
    im = Image.new("RGBA", (w * ss, h * ss), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    S = h * ss
    R = S * 0.62                          # arc radius, centre to the right of the branch
    ox, oy = w * ss * 0.08 + R, S * 0.46
    a0, a1 = math.radians(128), math.radians(232)   # from bottom-left round to top-left
    # stem
    stem = [(ox + R * math.cos(a0 + (a1 - a0) * i / 40), oy + R * math.sin(a0 + (a1 - a0) * i / 40)) for i in range(41)]
    d.line(stem, fill=color, width=int(S * 0.018), joint="curve")
    nleaf = 8
    L, Wd = S * 0.15, S * 0.07
    for k in range(nleaf):
        t = 0.04 + 0.92 * k / (nleaf - 1)
        a = a0 + (a1 - a0) * t
        px, py = ox + R * math.cos(a), oy + R * math.sin(a)
        tang = a + math.pi / 2                         # along the stem, towards the tip
        scale = 1.0 - 0.3 * t
        # one leaf leaning out of the wreath, a smaller one leaning in
        for lean, size in ((math.radians(-40), 1.0), (math.radians(42), 0.8)):
            la = tang + lean
            ll = L * scale * size
            leaf(d, px + math.cos(la) * ll * 0.5, py + math.sin(la) * ll * 0.5, ll, Wd * scale * size, la, color)
    # top leaf at the tip
    px, py = ox + R * math.cos(a1), oy + R * math.sin(a1)
    la = a1 + math.pi / 2
    leaf(d, px + math.cos(la) * L * 0.42, py + math.sin(la) * L * 0.42, L * 0.8, Wd * 0.8, la, color)
    im = im.resize((w, h), Image.LANCZOS)
    return im.transpose(Image.FLIP_LEFT_RIGHT) if mirror else im


def squircle_icon(path, size):
    im = Image.open(path).convert("RGB").resize((size, size), Image.LANCZOS)
    return im, rounded_mask(size, size, int(size * 0.225))


def arrow(d, x0, x1, y, color, lw=8):
    d.line((x0, y, x1 - lw * 2, y), fill=color, width=lw)
    d.polygon([(x1, y), (x1 - lw * 3.2, y - lw * 2.2), (x1 - lw * 3.2, y + lw * 2.2)], fill=color)


# ───────────────────────── the five screens ─────────────────────────

def screen_hero(shot, n_places):
    c = background()
    d = ImageDraw.Draw(c)
    f = display(HEAD_SIZE)
    ch, gap, pgap = cap_h(f), int(HEAD_SIZE * 0.17), int(HEAD_SIZE * 0.42)
    y = HEAD_TOP
    for l1, l2 in HERO_PAIRS:
        y = headline(d, l1, l2, y, x=MARGIN, anchor="l") + pgap
    # phone: tilted, mostly off the right edge, sliding under the band
    phone = make_phone(shot, 980)
    place_phone(c, phone, cx=1440, top=560, angle=9)
    band(c)
    # cards popping out of the phone, stepping right as they go down (PO slot 2)
    cards = [("Draft pint", "$5", ""), ("Margarita", "$9", ""), ("Happy hour", "4\u20137", "PM")]
    ch_card, cw = 210, 700
    y0 = y - pgap + 120
    for i, (lab, val, unit) in enumerate(cards):
        paste_card(c, deal_card(cw, ch_card, lab, val, unit), 300 + i * 70, y0 + i * (ch_card + 36))
    cards_bottom = y0 + len(cards) * (ch_card + 36) - 36
    # laurel social proof in the band
    d = ImageDraw.Draw(c)
    cx, mid = W / 2, (max(BAND_TOP, cards_bottom) + H) / 2
    small, big = sans(50), display(230)
    top = mid - (cap_h(small) + 34 + cap_h(big) + 34 + cap_h(small)) / 2
    text_at(d, cx, top, "BUILT ON", small, NAVY, "m")
    num = f"{n_places:,}"
    nw = text_at(d, cx, top + cap_h(small) + 34, num, big, NAVY, "m")
    text_at(d, cx, top + cap_h(small) + 34 + cap_h(big) + 34, "NYC drink spots", sans(50), NAVY, "m")
    lh = round(cap_h(big) * 2.0)
    lw_ = laurel(lh, NAVY)
    rw_ = laurel(lh, NAVY, mirror=True)
    span = max(nw, d.textlength("NYC drink spots", font=small)) / 2 + 40
    ly = round(mid - lh / 2)
    c.paste(lw_, (round(cx - span - lw_.width), ly), lw_)
    c.paste(rw_, (round(cx + span), ly), rw_)
    return c


def screen_brand(shot, icon_path):
    c = background()
    band(c)
    d = ImageDraw.Draw(c)
    # icon + two-line wordmark, centred as a group
    isz = 230
    wf = display(118)
    words = ("FIVE DOLLAR", "PINT")
    ww = max(d.textlength(t, font=wf) for t in words)
    gx = round((W - (isz + 50 + ww)) / 2)
    gy = HEAD_TOP - 20
    if os.path.exists(icon_path):
        ic, m = squircle_icon(icon_path, isz)
        shadow(c, m, gx, gy, blur=24, strength=0.6, dy=10)
        c.paste(ic, (gx, gy), m)
    th = 2 * cap_h(wf) + 26
    ty = gy + (isz - th) / 2
    text_at(d, gx + isz + 50, ty, words[0], wf, WHITE)
    text_at(d, gx + isz + 50, ty + cap_h(wf) + 26, words[1], wf, YELLOW)
    # outlined pill
    pf = sans(54)
    tw = d.textlength(PILL_TEXT, font=pf)
    pw, ph = round(tw + 140), 128
    px, py = (W - pw) // 2, gy + isz + 90
    ss = 3
    pill = Image.new("RGBA", (pw * ss, ph * ss), (0, 0, 0, 0))
    ImageDraw.Draw(pill).rounded_rectangle((0, 0, pw * ss - 1, ph * ss - 1), ph * ss // 2, outline=YELLOW, width=6 * ss)
    pill = pill.resize((pw, ph), Image.LANCZOS)
    c.paste(pill, (px, py), pill)
    text_at(d, W / 2, py + (ph - cap_h(pf)) / 2, PILL_TEXT, pf, YELLOW, "m")
    # tilted phone, in front of the band
    phone = make_phone(shot, 1000)
    place_phone(c, phone, cx=790, top=py + ph + 60, angle=8)
    cards = [("Happy hour", "4\u20137", "PM"), ("Draft pint", "$5", "")]
    for i, (lab, val, unit) in enumerate(cards):
        paste_card(c, deal_card(640, 200, lab, val, unit), 70 + i * 70, 1380 + i * 250)
    return c


def screen_info(shot):
    c = background()
    band(c)
    d = ImageDraw.Draw(c)
    y = headline(d, *HEADLINES[3], HEAD_TOP)
    # caption
    cf = sans(40)
    y += 90
    text_at(d, MARGIN + 6, y, "WHAT EVERY SPOT SHOWS", cf, MUTED)
    y += cap_h(cf) + 40
    rows = [("Price", "$5"), ("Hours", "4\u20137 PM"), ("Days", "MON\u2013FRI")]
    rh, rgap = 180, 30
    lf, vf = sans(64), display(104)
    for lab, val in rows:
        box = Image.new("RGBA", (W - 2 * MARGIN, rh), (0, 0, 0, 0))
        ImageDraw.Draw(box).rounded_rectangle((0, 0, box.width - 1, rh - 1), 44, fill=CARD + (255,),
                                              outline=CARD_LINE + (255,), width=3)
        c.paste(box, (MARGIN, y), rounded_mask(box.width, rh, 44))
        text_at(d, MARGIN + 60, y + (rh - cap_h(lf)) / 2, lab, lf, WHITE)
        arrow(d, MARGIN + 470, MARGIN + 600, y + rh / 2, MUTED)
        text_at(d, W - MARGIN - 60, y + (rh - cap_h(vf)) / 2, val, vf, YELLOW, "r")
        y += rh + rgap
    # big yellow key card
    y += 10
    kh = 400
    c.paste(Image.new("RGB", (W - 2 * MARGIN, kh), YELLOW), (MARGIN, y), rounded_mask(W - 2 * MARGIN, kh, 56))
    kf, bf = sans(46), display(150)
    text_at(d, MARGIN + 64, y + 66, "TAP ANY SPOT TO SEE ITS", kf, NAVY)
    text_at(d, MARGIN + 64, y + 66 + cap_h(kf) + 48, "SOURCE & DATE", bf, NAVY)
    y += kh + 56
    ef = sans(43)
    for line in ("See where each deal came from and when it", "was last confirmed. Then check with the bar."):
        text_at(d, MARGIN + 6, y, line, ef, (0xD5, 0xDC, 0xE8))
        y += cap_h(ef) + 26
    # phone peeking at the bottom
    phone = make_phone(shot, 940)
    place_phone(c, phone, cx=W / 2, top=max(y + 70, 2010))
    return c


def screen_straight(shot, n):
    c = background()
    band(c)
    d = ImageDraw.Draw(c)
    y = headline(d, *HEADLINES[n], HEAD_TOP)
    phone = make_phone(shot, 1080)
    place_phone(c, phone, cx=W / 2, top=y + 110)
    return c


def main():
    ap = argparse.ArgumentParser(description="App Store screenshots for Five Dollar Pint")
    ap.add_argument("input_dir")
    ap.add_argument("output_dir")
    ap.add_argument("--count", type=int, help="number for the laurel (default: counted from --deals)")
    ap.add_argument("--deals", default=os.path.join(HERE, "..", "data", "deals.json"))
    ap.add_argument("--icon", default=os.path.join(HERE, "..", "assets", "icon.png"))
    a = ap.parse_args()

    n_places = a.count if a.count is not None else count_map_places(a.deals)
    print(f"laurel count: {n_places} places on the map")
    small_dir = os.path.join(a.output_dir, "6.3-inch")
    os.makedirs(small_dir, exist_ok=True)
    for n in range(1, 6):
        src = os.path.join(a.input_dir, SHOT_FOR[n])
        if not os.path.exists(src):
            print(f"skip screen{n}.png ({SHOT_FOR[n]} missing)")
            continue
        shot = Image.open(src).convert("RGB")
        if n == 1:
            img = screen_hero(shot, n_places)
        elif n == 2:
            img = screen_brand(shot, a.icon)
        elif n == 3:
            img = screen_info(shot)
        else:
            img = screen_straight(shot, n)
        img = img.convert("RGB")
        assert img.size == (W, H)
        out = os.path.join(a.output_dir, f"screen{n}.png")
        img.save(out, "PNG", compress_level=6)
        small = os.path.join(small_dir, f"screen{n}.png")
        # Same 19.5:9 shape (0.07% difference), so a straight resize is fine.
        img.resize((SMALL_W, SMALL_H), Image.LANCZOS).save(small, "PNG", compress_level=6)
        print("wrote", out, "and", small)
    print("fonts:", USED)


if __name__ == "__main__":
    main()
