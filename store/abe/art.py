"""Abe and the made-up $5 bill. Original shapes, blocky like the skyline pint.

Usage: python3 art.py   writes the SVGs next to this file (needs fonttools, for the words on the bill)
Then:  python3 gen_tsx.py ../../src/components/Abe.tsx

The bill is not a copy of real money, and says so. Keep it that way.
"""
import os
HERE=os.path.dirname(os.path.abspath(__file__))
BLUE,DARK,ORANGE,INK,WHITE,SHADE='#006BB6','#00548F','#FF8200','#14202B','#FFFFFF','#CFE0EE'
SKY='M60 98 V72 H84 V98 Z M84 98 V54 H102 V98 Z M102 98 V80 H116 V98 Z M116 98 V40 H140 V98 Z M140 98 V64 H158 V98 Z M158 98 V48 H176 V98 Z M176 98 V74 H196 V98 Z M122 40 V30 H134 V40 Z M126 30 V14 H130 V30 Z'
FONT=os.path.join(HERE,'../../assets/fonts/BarlowCondensed-Bold.ttf')
def text(t,x,y,size,fill,anchor='middle',track=0):
    from fontTools.ttLib import TTFont
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
    f=text.f=getattr(text,'f',None) or TTFont(FONT); gs=f.getGlyphSet(); cm=f.getBestCmap(); s=size/f['head'].unitsPerEm
    w=sum(gs[cm[ord(c)]].width*s+track for c in t)-track
    cx=x-(w/2 if anchor=='middle' else w if anchor=='end' else 0); p=SVGPathPen(gs)
    for c in t:
        g=gs[cm[ord(c)]]; g.draw(TransformPen(p,(s,0,0,-s,cx,y))); cx+=g.width*s+track
    return f'<path fill="{fill}" d="{p.getCommands()}"/>'
# What changes with his mood: brows, eyes and mouth. Calm is the face on the bill.
CALM_BROWS='M134 281 L148 271 L184 271 V282 L150 283 L137 290 Z M266 272 L252 260 L216 263 V274 L250 272 L263 281 Z'
UP_BROWS='M136 272 L150 260 L184 262 V272 L152 270 L140 281 Z M264 272 L250 260 L216 262 V272 L248 270 L260 281 Z'
MOODS={
    'calm': [CALM_BROWS,'M153 293 H175 V301 L170 306 H158 L153 301 Z M225 293 H247 V301 L242 306 H230 L225 301 Z','M166 378 L180 383 H218 L238 370 L240 377 L222 392 H178 L165 385 Z'],
    # smiling eyes, open grin
    'happy': [UP_BROWS,'M150 304 L156 292 H172 L178 304 L170 304 L166 299 H162 L158 304 Z M222 304 L228 292 H244 L250 304 L242 304 L238 299 H234 L230 304 Z','M160 370 H240 L234 386 L220 397 H180 L166 386 Z'],
    # looking off to the side, flat mouth
    'unsure': ['M134 284 L150 278 L184 268 V279 L152 289 L137 293 Z M264 266 L250 256 L216 260 V270 L248 267 L261 275 Z','M162 293 H184 V301 L179 306 H167 L162 301 Z M234 293 H256 V301 L251 306 H239 L234 301 Z','M174 381 L228 375 V384 L174 390 Z'],
    # his left eye shut
    'wink': ['M134 281 L148 271 L184 271 V282 L150 283 L137 290 Z M266 280 L252 270 L216 273 V283 L250 280 L262 288 Z','M153 293 H175 V301 L170 306 H158 L153 301 Z M222 296 L230 301 H242 L250 296 V303 L242 308 H230 L222 303 Z','M164 376 L180 382 H216 L240 364 L243 372 L222 392 H178 L164 384 Z'],
}
def head(hat='ink',mood='calm'):
    o=[]
    # ears
    o+=[f'<path fill="{SHADE}" d="M112 292 L94 284 L88 304 L96 342 L114 350 Z M288 292 L306 284 L312 304 L304 342 L286 350 Z"/>']
    # face: long, wide cheekbones, hollow cheeks
    o+=[f'<path fill="{WHITE}" d="M114 220 H286 V318 L278 366 L262 412 H138 L122 366 L114 318 Z"/>']
    # hollow cheeks and brow shadow
    o+=[f'<path fill="{SHADE}" d="M122 336 L152 352 L146 392 L128 384 Z M278 336 L248 352 L254 392 L272 384 Z"/>']
    o+=[f'<path fill="{SHADE}" d="M140 280 H184 V300 L170 312 H150 L140 300 Z M260 280 H216 V300 L230 312 H250 L260 300 Z"/>']
    # hair
    o+=[f'<path fill="{INK}" d="M108 206 H292 L298 250 L292 300 L280 300 L272 254 L250 232 L186 226 L150 236 L130 256 L120 300 L108 300 L102 250 Z"/>']
    # nose: long, one lit side
    o+=[f'<path fill="{SHADE}" d="M200 284 L212 284 L222 344 L214 356 H200 Z"/><path fill="{INK}" d="M180 350 L188 356 H212 L220 350 L216 362 H184 Z"/>']
    # beard: chin curtain, clean upper lip
    o+=[f'<path fill="{INK}" d="M108 296 H122 L130 352 L148 394 L170 402 H230 L252 394 L270 352 L278 296 H292 L292 356 L280 414 L254 452 L226 474 H174 L146 452 L120 414 L108 356 Z"/>']
    o+=[f'<path fill="{INK}" d="{d}"/>' for d in MOODS[mood]]
    # mole on his right cheek
    o+=[f'<rect x="150" y="358" width="8" height="8" fill="{INK}"/>']
    if hat=='ink':
        o+=[f'<path fill="{INK}" d="M112 26 H288 L280 206 H120 Z"/><path fill="{ORANGE}" d="M118.3 168 H281.7 L280.3 200 H119.7 Z"/><rect x="70" y="200" width="260" height="22" fill="{INK}"/>']
    elif hat=='pint':
        # the hat is the pint from the icon: beer, skyline foam, brim
        o+=[f'<g transform="translate(200 206) scale(1.42) translate(-128 -228)"><path fill="{WHITE}" d="{SKY}"/><path fill="{ORANGE}" d="M60 96 H196 L180 228 H76 Z"/></g><rect x="66" y="200" width="268" height="22" fill="{INK}"/>']
    return ''.join(o)
def body():
    return (f'<path fill="{INK}" d="M20 620 L34 540 L64 508 L146 478 H254 L336 508 L366 540 L380 620 Z"/>'
     f'<path fill="{WHITE}" d="M152 452 L146 484 L176 620 H224 L254 484 L248 452 Z"/>'
     f'<path fill="{INK}" d="M146 440 L174 474 H226 L254 440 L240 462 L226 476 H174 L160 462 Z"/>'
     f'<path fill="{ORANGE}" d="M140 484 L188 500 H212 L260 484 V536 L212 520 H188 L140 536 Z"/>'
     f'<path fill="#2B3B49" d="M146 478 L128 490 L160 620 H176 Z M254 478 L272 490 L240 620 H224 Z"/>')
def abe(hat): 
    top = -110 if hat=='pint' else 10
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 {top} 400 {620-top}">{body()}{head(hat)}</svg>'
def headonly(hat):
    top = -110 if hat=='pint' else 14
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="56 {top} 288 {476-top}">{head(hat)}</svg>'
def bill():
    import math
    W,H=1040,440
    o=[f'<rect width="{W}" height="{H}" rx="10" fill="{WHITE}"/>',f'<rect x="20" y="20" width="{W-40}" height="{H-40}" fill="none" stroke="{BLUE}" stroke-width="6"/>',
       f'<rect x="32" y="32" width="{W-64}" height="{H-64}" fill="#E6F0F8"/>']
    # street grid instead of banknote engraving
    g=''.join(f'M{x} 32 L{x-150} 408 ' for x in range(60,1200,26))+''.join(f'M32 {y} L1008 {y+60} ' for y in range(-40,410,58))
    o+=[f'<clipPath id="c"><rect x="32" y="32" width="{W-64}" height="{H-64}"/></clipPath><path clip-path="url(#c)" d="{g}" stroke="{WHITE}" stroke-width="4" fill="none"/>']
    # corner fives
    for x,y in((92,92),(948,92),(92,348),(948,348)):
        o+=[f'<rect x="{x-52}" y="{y-52}" width="104" height="104" fill="{BLUE}"/>',text('$5',x,y+27,78,WHITE)]
    # portrait
    o+=[f'<clipPath id="p"><ellipse cx="520" cy="220" rx="138" ry="172"/></clipPath><ellipse cx="520" cy="220" rx="146" ry="180" fill="{BLUE}"/><ellipse cx="520" cy="220" rx="138" ry="172" fill="{ORANGE}"/>',
        f'<g clip-path="url(#p)"><g transform="translate(520 262) scale(.63) translate(-200 -330)">{body()}{head("ink").replace(f"""<path fill="{ORANGE}" d="M118.3""",f"""<path fill="{BLUE}" d="M118.3""")}</g></g>']
    o+=[text('FIVE DOLLAR',262,196,48,INK),text('PINT',262,264,80,BLUE),text('NEW YORK',778,196,48,INK),text('CITY',778,264,80,BLUE)]
    o+=[text('NOT REAL MONEY',262,352,26,INK),text('21 AND OVER',778,352,26,INK)]
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">{"".join(o)}</svg>'
if __name__=='__main__':
    for n,s in {'abe-hat':abe('ink'),'abe-pint':abe('pint'),'abe-hatblue':abe('ink').replace(f'<path fill="{ORANGE}" d="M118.3',f'<path fill="{BLUE}" d="M118.3'),'head-hat':headonly('ink'),'head-pint':headonly('pint'),'bill':bill()}.items(): open(os.path.join(HERE,f'{n}.svg'),'w').write(s)
