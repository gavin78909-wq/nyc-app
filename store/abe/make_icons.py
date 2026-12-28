"""Draws the app icon: Abe in profile, with a pint glass for a hat.

Writes the PNGs the app uses in assets/, and the icon as SVG in assets/brand/.
The old skyline pint icon's SVGs stay in assets/brand/.

Needs: pip install cairosvg pillow
Run from this folder: python3 make_icons.py
"""
import io, os
import cairosvg
from PIL import Image
import portrait as p

ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets')
S = 1024


def place(body, scale, x, y, bg=None):
    rect = f'<rect width="{S}" height="{S}" fill="{bg}"/>' if bg else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}">{rect}'
            f'<g transform="translate({x} {y}) scale({scale})">{body}</g></svg>\n')


def png(svg, size=S):
    # Drawn large, then shrunk, so small sizes stay crisp.
    big = Image.open(io.BytesIO(cairosvg.svg2png(svg.encode(), output_width=S, output_height=S))).convert('RGBA')
    return big if size == S else big.resize((size, size), Image.LANCZOS)


def one_color():
    """For Android's themed icons: solid white shapes, with a see-through face."""
    solid = lambda parts: ''.join(f'<path fill="#FFFFFF" d="{d}"/>' for _, d in parts)
    a = p.layers()
    glass, foam, beer, brim = p.pint()
    face = f'<g opacity="0.45">{solid(a["neck"][:2] + a["head"][:1])}</g>'
    return face + solid([a['head'][4]] + a['front'][2:4] + a['face'][:1] + a['mood'] + [foam, brim]) + \
        f'<g transform="translate(0 12)">{solid([beer])}</g>'


if __name__ == '__main__':
    abe = p.abe('pint')
    icon = place(abe, .83, 124, 198, p.BLUE)
    open(f'{ASSETS}/brand/abe-icon.svg', 'w').write(icon)
    png(icon).convert('RGB').save(f'{ASSETS}/icon.png')
    png(place(abe, .93, 74, 124, p.BLUE), 48).convert('RGB').save(f'{ASSETS}/favicon.png')
    # Android crops to a circle, so his face and the pint stay in the middle.
    png(place(abe, .63, 218, 284)).save(f'{ASSETS}/android-icon-foreground.png')
    png(place(one_color(), .63, 218, 284)).save(f'{ASSETS}/android-icon-monochrome.png')
