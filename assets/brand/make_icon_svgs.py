B="#006BB6"; O="#F58426"; W="#FFFFFF"
glass='M60 96 H196 L180 220 Q179 230 169 230 H87 Q77 230 76 220 Z'
bl=[(60,84,72),(84,102,54),(102,116,80),(116,140,40),(140,158,64),(158,176,48),(176,196,74)]
def head(spire=True):
    p=''.join(f'M{x0} 98 V{t} H{x1} V98 Z ' for x0,x1,t in bl)
    p+='M122 40 V30 H134 V40 Z '
    if spire: p+='M126 30 V14 H130 V30 Z'
    return p
def svg(body,bg=None):
    r=f'<rect width="256" height="256" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">{r}{body}</svg>\n'
def mark(fg=O,hd=W,bg=None,spire=True,gap=False):
    g='<path fill="{}" d="M0 96 H256 V102 H0 Z"/>' if gap else ''
    body=f'<path fill="{hd}" d="{head(spire)}"/><path fill="{fg}" d="{glass}"/>'
    if gap: body=f'<path fill="{hd}" d="{head(spire)}"/><path fill="{fg}" d="M60 103 H196 L180 220 Q179 230 169 230 H87 Q77 230 76 220 L60.6 103 Z"/>'.replace('M60 103 H196','M59.1 103 H196.9')
    return svg(body,bg)
files={
 'symbol-color.svg':mark(),
 'symbol-small.svg':mark(spire=False),
 'app-icon.svg':mark(bg=B),
 'app-icon-small.svg':mark(bg=B,spire=False),
 'symbol-black.svg':mark('#000','#000',gap=True),
 'symbol-white.svg':mark('#fff','#fff',gap=True),
}
for n,s in files.items(): open(n,'w').write(s)
