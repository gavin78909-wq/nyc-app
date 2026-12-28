"""Draws the $5 bill on the welcome page, as PNGs in assets/.

bill.png is the note. bill-abe.png is Abe, engraved like the note, with his
pint hat standing out past the top edge. The app moves the two apart a little,
so he lifts off the paper.

The note is made up: our own layout, names and seal, and it says it isn't real
money. Keep it that way. US law limits color copies of real bills (31 CFR 411).

Needs: pip install pillow; npm i playwright @fontsource/playfair-display-sc @fontsource/pinyon-script
Run: python3 bill.py <folder with node_modules>
"""
import base64, math, os, random, subprocess, sys, tempfile
import portrait as p

W, H = 1800, 780          # the note
UP = 330                  # room above it for the hat, in both PNGs' units
INK, GREEN, PAPER, PALE = '#17291F', '#2C6A4C', '#EDF1DF', '#C9D9BF'
CX, CY, RX, RY = 900, 400, 232, 292   # the portrait oval
HERE = os.path.dirname(os.path.abspath(__file__))
random.seed(5)


def path(pts, close=False):
    return 'M' + ' L'.join(f'{x:.1f} {y:.1f}' for x, y in pts) + ('Z' if close else '')


def rosette(cx, cy, r, amp, petals, turns, color, width, sx=1, sy=1, n=720):
    """Lathe work: the same wavy ring, drawn again and again, each one turned a little."""
    o = ''
    for k in range(turns):
        f = 2 * math.pi * k / turns
        pts = []
        for i in range(n):
            t = 2 * math.pi * i / n
            q = r + amp * math.sin(petals * t + f)
            pts.append((cx + sx * q * math.cos(t), cy + sy * q * math.sin(t)))
        o += path(pts, True)
    return f'<path fill="none" stroke="{color}" stroke-width="{width}" d="{o}"/>'


def wave_band(x0, x1, y, amp, length, turns, color, width, vertical=False):
    o = ''
    for k in range(turns):
        f = 2 * math.pi * k / turns
        pts = [(x, y + amp * math.sin(2 * math.pi * x / length + f) * (.62 + .38 * math.cos(2 * math.pi * x / (length * 3.5))))
               for x in range(int(x0), int(x1) + 1, 4)]
        o += path([(b, a) for a, b in pts] if vertical else pts)
    return f'<path fill="none" stroke="{color}" stroke-width="{width}" d="{o}"/>'


def text(x, y, s, size, fill=INK, spacing=0, font='Playfair', weight=700, anchor='middle', extra=''):
    return (f'<text x="{x}" y="{y}" font-family="{font}" font-weight="{weight}" font-size="{size}" fill="{fill}" '
            f'letter-spacing="{spacing}" text-anchor="{anchor}" {extra}>{s}</text>')


def engraved(x, y, s, size, spacing=0):
    """Title letters with a drop shade and a light line through them."""
    return (text(x + 5, y + 5, s, size, GREEN, spacing, weight=900, extra='opacity=".55"')
            + text(x, y, s, size, INK, spacing, weight=900)
            + text(x, y, s, size, 'url(#lines)', spacing, weight=900))


def counter(cx, cy, r, size):
    """A corner 5 on its lathe-work medallion."""
    return (f'<circle cx="{cx}" cy="{cy}" r="{r + 9}" fill="{PAPER}"/>'
            + rosette(cx, cy, r - 2, 9, 18, 5, GREEN, 1.6)
            + f'<circle cx="{cx}" cy="{cy}" r="{r - 12}" fill="{GREEN}"/>'
            + rosette(cx, cy, r * .62, r * .22, 12, 9, PAPER, 1.1)
            + rosette(cx, cy, r * .36, r * .12, 9, 6, PAPER, 1)
            + text(cx, cy + size * .35, '5', size, INK, weight=900, extra=f'stroke="{INK}" stroke-width="13" stroke-linejoin="round"')
            + text(cx, cy + size * .35, '5', size, PAPER, weight=900))


def skyline_pint(cx, cy, s, glass, foam, beer):
    """The old icon's pint, small, for the seal."""
    parts = p.pint()[:3]
    return (f'<g transform="translate({cx} {cy}) scale({s}) translate(-468 -170)">'
            + ''.join(f'<path fill="{c}" d="{d}"/>' for c, (_, d) in zip((glass, foam, beer), parts)) + '</g>')


def seal(cx, cy, r, color):
    teeth = [(cx + (r + (7 if i % 2 else -3)) * math.cos(math.pi * i / 48), cy + (r + (7 if i % 2 else -3)) * math.sin(math.pi * i / 48)) for i in range(96)]
    return (f'<path fill="{color}" d="{path(teeth, True)}"/><circle cx="{cx}" cy="{cy}" r="{r - 10}" fill="none" stroke="{PAPER}" stroke-width="2.5"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{r - 36}" fill="{PAPER}"/>'
            f'<path id="s{cx}" fill="none" d="M{cx - r + 29} {cy} a{r - 29} {r - 29} 0 1 1 {2 * r - 58} 0 a{r - 29} {r - 29} 0 1 1 {58 - 2 * r} 0"/>'
            f'<text font-family="Playfair" font-weight="700" font-size="17.5" fill="{PAPER}"><textPath href="#s{cx}" textLength="{6.283 * (r - 29) - 6:.0f}">FIVE DOLLAR PINT * NEW YORK CITY *</textPath></text>'
            + skyline_pint(cx, cy + 12, .30, color, color, color))


def note():
    o = [f'<rect width="{W}" height="{H}" rx="10" fill="{PAPER}"/>', f'<rect width="{W}" height="{H}" rx="10" fill="url(#wash)"/>']
    # Fibers in the paper.
    for _ in range(150):
        x, y, a = random.uniform(20, W - 20), random.uniform(20, H - 20), random.uniform(0, 6.3)
        o.append(f'<path stroke="{random.choice(["#B4572E", "#2D5F96", GREEN])}" stroke-width="1.3" opacity=".35" fill="none" d="M{x:.0f} {y:.0f} q{8 * math.cos(a):.1f} {8 * math.sin(a):.1f} {15 * math.cos(a + .6):.1f} {15 * math.sin(a + .6):.1f}"/>')
    # Fine background lathe work behind everything.
    o += [rosette(CX, CY, 330, 60, 24, 10, PALE, 1.6, 1.9, .95), rosette(CX, CY, 420, 46, 36, 8, PALE, 1.5, 1.75, .8),
          rosette(330, 420, 120, 50, 14, 10, PALE, 1.5), rosette(1470, 420, 120, 50, 14, 10, PALE, 1.5)]
    # Border: a dark band with white lathe work.
    b, t = 26, 46
    o.append(f'<path fill="{GREEN}" fill-rule="evenodd" d="M{b} {b}H{W - b}V{H - b}H{b}Z M{b + t} {b + t}V{H - b - t}H{W - b - t}V{b + t}Z"/>')
    for y in (b + t / 2, H - b - t / 2):
        o.append(wave_band(b, W - b, y, t / 2 - 4, 74, 7, PAPER, 1.3))
    for x in (b + t / 2, W - b - t / 2):
        o.append(wave_band(b, H - b, x, t / 2 - 4, 74, 7, PAPER, 1.3, True))
    for d, sw in ((b - 7, 3), (b + t + 7, 3), (b + t + 14, 1.3)):
        o.append(f'<rect x="{d}" y="{d}" width="{W - 2 * d}" height="{H - 2 * d}" fill="none" stroke="{INK}" stroke-width="{sw}"/>')
    # Words.
    o += [text(438, 138, 'NEW YORK, NEW YORK', 21, INK, 5), text(1364, 138, 'THE FIVE BOROUGHS', 21, INK, 5),
          engraved(438, 208, 'FIVE DOLLAR', 52, 2), engraved(1364, 208, 'PINT NOTE', 52, 2),
          f'<path stroke="{INK}" stroke-width="1.6" d="M262 232H614M1188 232H1540"/>', f'<path stroke="{INK}" stroke-width="4" d="M262 239H614M1188 239H1540"/>']
    # Left: serial and seal. Right: big FIVE, seal and serial.
    serial = 'font-variant-numeric="lining-nums"'
    o += [text(438, 296, 'NYC 00000005 A', 36, GREEN, 3, extra=serial), text(1364, 592, 'NYC 00000005 A', 36, GREEN, 3, extra=serial),
          seal(300, 440, 108, INK)]
    o += [f'<g opacity=".34">{text(1372, 478, "FIVE", 172, GREEN, 8, weight=900)}</g>', seal(1366, 420, 108, GREEN)]
    o += [text(520, 398, 'New York', 50, INK, font='Pinyon', weight=400), text(520, 428, 'WHERE A FIVE', 15, INK, 2), text(520, 450, 'STILL WORKS', 15, INK, 2)]
    o += [text(520, 530, 'Abe Lincoln', 40, INK, font='Pinyon', weight=400), f'<path stroke="{INK}" stroke-width="1.5" d="M434 542H606"/>', text(520, 562, 'Keeper of the Tab', 15, INK, 1)]
    # The portrait oval: dark, ruled, in a beaded frame.
    o += [f'<ellipse cx="{CX}" cy="{CY}" rx="{RX + 34}" ry="{RY + 34}" fill="{PAPER}"/>',
          rosette(CX, CY, RX + 18, 11, 60, 6, GREEN, 1.4, 1, (RY + 18) / (RX + 18), 2400),
          f'<ellipse cx="{CX}" cy="{CY}" rx="{RX + 4}" ry="{RY + 4}" fill="{INK}"/><ellipse cx="{CX}" cy="{CY}" rx="{RX - 3}" ry="{RY - 3}" fill="#5D8570"/>',
          f'<g clip-path="url(#oval)"><path stroke="{INK}" stroke-width="2.1" d="{"".join(f"M{CX - RX} {y}H{CX + RX}" for y in range(CY - RY, CY + RY, 6))}"/>'
          f'<path stroke="{INK}" stroke-width="1.6" opacity=".7" d="{"".join(f"M{x} {CY - RY}l-420 584" for x in range(CX - RX, CX + RX + 430, 9))}"/></g>']
    # Counters, and the value along the bottom.
    for x, y in ((150, 150), (W - 150, 150), (150, H - 150), (W - 150, H - 150)):
        o.append(counter(x, y, 84, 128))
    o += [engraved(438, 666, 'STILL BUYS', 50, 2), engraved(1364, 666, 'A BEER', 50, 2),
          f'<rect x="{W / 2 - 330}" y="{H - 66}" width="660" height="34" rx="4" fill="{PAPER}" stroke="{INK}" stroke-width="2"/>',
          text(W / 2, H - 42, 'NOT REAL MONEY. NOT LEGAL TENDER.', 20, INK, 2.4)]
    return ''.join(o)


def strands(a, b, n, color, width):
    """Hair: lines shaded evenly between two edges, each a little uneven."""
    o = ''
    for i in range(n):
        k = i / (n - 1)
        pts = [(x0 + (x1 - x0) * k + random.uniform(-3, 3), y0 + (y1 - y0) * k + random.uniform(-3, 3)) for (x0, y0), (x1, y1) in zip(a, b)]
        o += f'M{pts[0][0]:.0f} {pts[0][1]:.0f}'
        for q in range(1, len(pts) - 1):
            mx, my = (pts[q][0] + pts[q + 1][0]) / 2, (pts[q][1] + pts[q + 1][1]) / 2
            o += f' Q{pts[q][0]:.0f} {pts[q][1]:.0f} {mx:.0f} {my:.0f}'
        o += f' L{pts[-1][0]:.0f} {pts[-1][1]:.0f}'
    return f'<path fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round" d="{o}"/>'


def abe():
    L = p.layers()
    tint = {p.INK: INK, p.WHITE: '#F7F8EC', p.SHADE: 'url(#shade)', p.ORANGE: p.ORANGE}
    draw = lambda g: ''.join(f'<path fill="{tint[c]}" d="{d}"/>' for c, d in g)
    under = lambda g: ''.join(f'<path fill="#F7F8EC" d="{d}"/>' for c, d in g if c == p.SHADE)
    clip = lambda name, *shapes: f'<clipPath id="{name}">' + ''.join(f'<path d="{p.smooth(s)}"/>' for s in shapes) + '</clipPath>'
    face = ''.join(f'M480 {y} Q600 {y - 26} 760 {y + 10}' for y in range(400, 760, 9))
    coat = ''.join(f'M{x} 880 l-210 420' for x in range(120, 1120, 13))
    o = [clip('hair', p.HAIR), clip('beard', p.BEARD), clip('skin', p.SKIN), clip('coat', p.COAT_L, p.COAT_R), clip('tie', p.TIE)]
    o += [under(L['neck']), draw(L['neck']), draw(L['head'][:1]),
          f'<g clip-path="url(#skin)"><path fill="none" stroke="{INK}" stroke-width="1.7" stroke-dasharray="7 5" opacity=".5" d="{face}"/></g>',
          under(L['head']), draw(L['head'][1:])]
    o.append('<g clip-path="url(#hair)">' + strands([(236, 390), (222, 480), (236, 580), (290, 690)], [(515, 390), (480, 470), (440, 560), (440, 700)], 26, '#B9CDBB', 3.4) + '</g>')
    o += [''.join(f'<path fill="{tint[c]}" d="{d}"/>' for c, d in L['head'][5:6]), under(L['head'][6:]), draw(L['head'][6:]), draw(L['front'])]
    o.append(f'<g clip-path="url(#coat)"><path stroke="#6E9280" stroke-width="2.6" d="{coat}"/></g>')
    o.append(f'<g clip-path="url(#tie)"><path stroke="#9A4600" stroke-width="3" fill="none" d="{"".join(f"M440 {y} q120 26 240 0" for y in range(950, 1080, 12))}"/></g>')
    o.append(draw(L['face']))
    o.append('<g clip-path="url(#beard)">' + strands([(432, 600), (446, 720), (510, 830), (640, 930)], [(512, 600), (560, 716), (690, 712), (770, 860)], 19, '#B9CDBB', 3.2)
             + strands([(474, 392), (470, 500), (440, 610)], [(520, 392), (514, 500), (512, 620)], 6, '#B9CDBB', 3) + '</g>')
    o.append(draw(L['mood']))
    # The hat keeps the app's colors, with bubbles and a shine.
    glass, foam, beer, brim = p.pint()
    o += [f'<path fill="#DCEAF5" d="{glass[1]}"/><path fill="#FFFFFF" d="{foam[1]}"/><path fill="url(#beer)" d="{beer[1]}"/>']
    o += [f'<circle cx="{random.uniform(372, 566):.0f}" cy="{random.uniform(110, 340):.0f}" r="{random.uniform(2.5, 6):.1f}" fill="#FFD9A8" opacity=".8"/>' for _ in range(34)]
    o += ['<path fill="#FFFFFF" opacity=".38" d="M346 92 H372 L394 330 H376 Z"/>', '<path fill="#C5D6E3" d="M314 78 H622 V70 H314 Z"/>']
    # Windows in the skyline.
    win = ''.join(f'M{x} {y}h7v9h-7z' for x, y in [(342, 38), (360, 38), (342, 54), (380, 6), (380, 24), (380, 42), (398, 24), (398, 42), (428, 50), (456, -20), (472, -20), (456, 2), (472, 2), (456, 24), (472, 24), (456, 46), (472, 46), (512, 30), (512, 48), (548, 2), (564, 20), (548, 20), (548, 38), (564, 38), (596, 50)])
    o += [f'<path fill="#A9C4DA" d="{win}"/>', f'<path fill="{INK}" d="{brim[1]}"/>', '<path fill="none" stroke="#7F9F8E" stroke-width="3" d="M182 390 Q470 361 758 390"/>']
    return ''.join(o)


DEFS = f'''<defs>
<radialGradient id="wash"><stop offset="0" stop-color="#F6EBD0"/><stop offset=".55" stop-color="#E9F0DC"/><stop offset="1" stop-color="#D9E6CE"/></radialGradient>
<linearGradient id="beer" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF9A26"/><stop offset="1" stop-color="#F27400"/></linearGradient>
<pattern id="lines" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 3H6" stroke="{PAPER}" stroke-width="1" opacity=".55"/></pattern>
<pattern id="shade" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-32)"><path d="M0 2H9" stroke="{INK}" stroke-width="2.8"/><path d="M2 0V9" stroke="{INK}" stroke-width="1" opacity=".6"/></pattern>
<clipPath id="oval"><ellipse cx="{CX}" cy="{CY}" rx="{RX - 3}" ry="{RY - 3}"/></clipPath>
<clipPath id="stand"><path d="M0 -{UP}H{W}V{CY}H{CX + RX - 3}A{RX - 3} {RY - 3} 0 0 1 {CX - RX + 3} {CY}H0Z"/></clipPath></defs>'''


def svg(body, top, height):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{height}" viewBox="0 {top} {W} {height}">{DEFS}{body}</svg>'


if __name__ == '__main__':
    mods = os.path.join(os.path.abspath(sys.argv[1]), 'node_modules/@fontsource')
    face = lambda n, f, w: (f"@font-face{{font-family:{n};font-weight:{w};src:url(data:font/woff2;base64,"
                            + base64.b64encode(open(f'{mods}/{f}-latin-{w}-normal.woff2', 'rb').read()).decode() + ')}')
    css = face('Playfair', 'playfair-display-sc/files/playfair-display-sc', 700) + face('Playfair', 'playfair-display-sc/files/playfair-display-sc', 900) \
        + face('Pinyon', 'pinyon-script/files/pinyon-script', 400)
    k = .7
    stand = f'<g clip-path="url(#stand)"><g transform="translate({CX - 480 * k:.1f} {-58}) scale({k})">{abe()}</g></g>'
    # His shadow, for the paper under him.
    cast = f'<filter id="cast" x="-20%" y="-20%" width="140%" height="140%"><feColorMatrix values="0 0 0 0 .04  0 0 0 0 .1  0 0 0 0 .07  0 0 0 .75 0"/><feGaussianBlur stdDeviation="13"/></filter>'
    shadow = f'<clipPath id="note"><rect width="{W}" height="{H}" rx="10"/></clipPath>{cast}<g clip-path="url(#note)"><g filter="url(#cast)">{stand}</g></g>'
    # Lathe work for the blue behind the note.
    back = rosette(W / 2, 500, 420, 150, 16, 14, '#FFFFFF', 2.4, 1.5, .9) + rosette(W / 2, 500, 760, 90, 30, 10, '#FFFFFF', 2.2, 1.3, .8)
    jobs = [('bill', svg(note(), 0, H), H), ('bill-abe', svg(stand, -UP, H + UP), H + UP),
            ('bill-shadow', svg(shadow, -UP, H + UP), H + UP), ('lathe', svg(back, -100, 1200), 1200)]
    with tempfile.TemporaryDirectory() as tmp:
        for name, s, h in jobs:
            open(f'{tmp}/{name}.html', 'w').write(f'<style>{css}body{{margin:0;background:transparent}}svg{{display:block}}</style>{s}')
        js = "const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();" + ''.join(
            f"{{const p=await b.newPage({{viewport:{{width:{W},height:{h}}}}});await p.goto('file://{tmp}/{n}.html');await p.evaluate(()=>document.fonts.ready);"
            f"await p.screenshot({{path:'{HERE}/../../assets/{n}.png',omitBackground:true}});}}" for n, _, h in jobs) + "await b.close()})()"
        subprocess.run(['node', '-e', js], check=True)
    # A 256-color palette keeps the files small, and nobody can tell on a phone.
    from PIL import Image
    for name, _, _ in jobs:
        f = f'{HERE}/../../assets/{name}.png'
        img = Image.open(f)
        if name in ('bill-shadow', 'lathe'):
            img = img.resize((img.width // 2, img.height // 2), Image.LANCZOS)
        img.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(f, optimize=True)
