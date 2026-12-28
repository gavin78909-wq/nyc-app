"""Abe in side profile, like the penny: the mascot and the app icon.

Every shape is a list of points joined by a smooth line. A third value marks a
sharp corner. gen_tsx.py turns this into src/components/Abe.tsx, and
make_icons.py draws the app icon. (art.py is the older, blocky Abe, still used
by the made-up $5 bill in the marketing images.)
"""
import math

BLUE, ORANGE, WHITE, INK, SHADE = '#006BB6', '#FF8200', '#FFFFFF', '#14202B', '#CFE0EE'


def smooth(pts):
    """Points to an SVG path."""
    n = len(pts)

    def pull(i, a, b, side):
        # Where the line heads as it leaves (1) or reaches (-1) point i.
        x, y = pts[i][:2]
        if len(pts[i]) > 2:
            dx, dy = b[0] - a[0], b[1] - a[1]
        else:
            p, q = pts[i - 1], pts[(i + 1) % n]
            dx, dy = q[0] - p[0], q[1] - p[1]
        k = math.dist(a[:2], b[:2]) / 3 / (math.hypot(dx, dy) or 1) * side
        return f'{x + dx * k:.0f} {y + dy * k:.0f}'

    d = f'M{pts[0][0]} {pts[0][1]}'
    for i in range(n):
        j = (i + 1) % n
        a, b = pts[i], pts[j]
        d += f' C{pull(i, a, b, 1)} {pull(j, a, b, -1)} {b[0]} {b[1]}'
    return d + ' Z'


COLLAR_BACK = [(388, 860, 1), (360, 920, 1), (520, 1080, 1), (520, 1300, 1), (610, 1300, 1), (610, 1050, 1), (690, 1000, 1), (660, 890, 1), (560, 900, 1)]
NECK = [(424, 680, 1), (404, 700), (396, 790), (388, 900, 1), (560, 960, 1), (640, 900, 1), (560, 860, 1)]
NECK_LOW = [(400, 800, 1), (388, 880, 1), (500, 960, 1), (640, 906, 1), (560, 860, 1), (486, 800, 1)]
SKIN = [(692, 392, 1), (699, 425), (706, 448), (700, 464), (683, 486), (690, 506), (712, 543), (737, 579), (745, 597), (737, 611), (716, 616), (700, 622, 1), (703, 638), (712, 655), (716, 664), (702, 672, 1), (716, 679), (721, 692), (712, 705), (696, 714), (690, 780, 1), (520, 800, 1), (400, 700, 1), (400, 392, 1)]
SOCKET = [(690, 464, 1), (650, 458), (606, 468), (598, 494), (618, 520), (652, 526), (688, 500, 1)]
CHEEK = [(516, 596, 1), (548, 604), (584, 640), (608, 684), (630, 706), (640, 712, 1), (612, 730, 1), (566, 712), (530, 676), (508, 620)]
TEMPLE = [(520, 404, 1), (560, 420), (566, 470), (548, 530), (520, 570), (508, 560, 1), (518, 500), (512, 440)]
HAIR = [(520, 392, 1), (505, 440), (492, 500), (470, 560, 1), (440, 640), (434, 694, 1), (404, 716), (380, 706, 1), (356, 712), (330, 686, 1), (302, 680), (276, 640, 1), (252, 618), (240, 570), (230, 500), (238, 392, 1)]
EAR = [(478, 512), (456, 482), (420, 476), (398, 500), (398, 544), (410, 590), (424, 622), (444, 630), (456, 604), (474, 566)]
EAR_IN = [(462, 514), (440, 496), (416, 508), (416, 544), (428, 586), (436, 592, 1), (438, 560), (430, 530), (442, 516), (456, 528)]
COLLAR_L = [(392, 846, 1), (372, 900, 1), (500, 1040, 1), (560, 980, 1), (470, 926, 1)]
COLLAR_R = [(560, 980, 1), (652, 902, 1), (690, 950, 1), (640, 1040, 1)]
COAT_L = [(120, 1300, 1), (140, 1110), (230, 1000), (376, 884, 1), (440, 990), (540, 1100, 1), (560, 1300, 1)]
COAT_R = [(560, 1300, 1), (560, 1090, 1), (640, 1030), (684, 936, 1), (790, 1010), (860, 1130), (880, 1300, 1)]
TIE = [(560, 1010, 1), (510, 968), (470, 966), (462, 1020), (480, 1066), (520, 1060), (560, 1034, 1), (604, 1062), (648, 1058), (662, 1010), (652, 960), (612, 966)]
BEARD = [(698, 712, 1), (700, 726), (716, 740), (735, 764), (742, 800), (734, 838), (722, 872, 1), (700, 884), (686, 912, 1), (660, 904), (628, 908, 1), (600, 884), (560, 868), (520, 838), (484, 796), (454, 744), (438, 680), (430, 600, 1), (466, 598, 1), (472, 560), (476, 500), (486, 392, 1), (520, 392, 1), (512, 440), (518, 500), (506, 560), (508, 620), (530, 676), (566, 712), (612, 730, 1), (640, 712), (672, 722), (698, 712, 1)]
NOSTRIL = [(722, 614, 1), (712, 604), (700, 606), (694, 617), (706, 620, 1)]
FOLD = [(684, 598, 1), (668, 618), (654, 640), (646, 664, 1), (662, 646), (680, 624, 1)]
NECK_CUT = [(404, 680, 1), (396, 800), (372, 880), (300, 944, 1), (400, 1000), (520, 1016), (640, 976, 1), (600, 930), (590, 880, 1)]
NECK_LIT = [(404, 690, 1), (396, 800), (372, 880), (300, 944, 1), (360, 978, 1), (440, 900), (470, 800, 1)]
BROW = [(703, 438, 1), (688, 431), (660, 430), (626, 437), (598, 453, 1), (632, 449), (662, 449), (686, 458), (702, 460, 1), (706, 448)]
EYE = [(680, 487, 1), (664, 480), (640, 481), (620, 489, 1), (636, 501), (660, 505), (672, 500, 1)]
LID = [(684, 476, 1), (656, 469), (626, 473), (606, 484, 1), (628, 480), (658, 478), (682, 484, 1)]
MOUTH = [(714, 668, 1), (692, 671), (662, 672, 1), (690, 680), (706, 675, 1)]

BRIM = 'M168 382 Q470 350 772 382 Q786 392 772 406 Q470 384 168 406 Q154 392 168 382 Z'

# What changes with his mood: brow, eyelid, eye and mouth. Kept small, so he
# stays a portrait and not a cartoon.
MOODS = {
    'calm': [BROW, LID, EYE, MOUTH],
    'happy': [
        [(x, y - 9, *c) for x, y, *c in BROW],
        LID,
        [(680, 488, 1), (660, 483), (640, 484), (620, 491, 1), (640, 496), (664, 498, 1)],
        [(714, 667, 1), (692, 673), (668, 667), (648, 648, 1), (662, 676), (690, 684), (707, 676, 1)],
    ],
    'unsure': [
        [(704, 424, 1), (690, 420), (660, 426), (626, 442), (600, 464, 1), (632, 456), (662, 447), (686, 446), (704, 446, 1), (707, 434)],
        LID,
        EYE,
        [(714, 668, 1), (690, 672), (668, 682), (654, 696, 1), (676, 688), (692, 681), (706, 675, 1)],
    ],
    'wink': [
        BROW,
        [(684, 488, 1), (656, 496), (626, 494), (606, 484, 1), (626, 505), (658, 507), (682, 497, 1)],
        [(714, 667, 1), (692, 672), (668, 667), (652, 654, 1), (664, 675), (690, 682), (707, 676, 1)],
    ],
}


def layers(mood='calm', bust=True):
    """Abe without a hat, back to front, as (color, path)."""
    if bust:
        neck = [(WHITE, COLLAR_BACK), (SHADE, NECK), (SHADE, NECK_LOW)]
        front = [(WHITE, COLLAR_L), (WHITE, COLLAR_R), (INK, COAT_L), (INK, COAT_R), (ORANGE, TIE)]
    else:
        neck, front = [(SHADE, NECK_CUT), (WHITE, NECK_LIT)], []
    head = [(WHITE, SKIN), (SHADE, SOCKET), (SHADE, CHEEK), (SHADE, TEMPLE), (INK, HAIR), (WHITE, EAR), (SHADE, EAR_IN)]
    face = [(INK, BEARD), (INK, NOSTRIL), (SHADE, FOLD)]
    return {
        'neck': [(c, smooth(s)) for c, s in neck],
        'head': [(c, smooth(s)) for c, s in head],
        'front': [(c, smooth(s)) for c, s in front],
        'face': [(c, smooth(s)) for c, s in face],
        'mood': [(INK, smooth(s)) for s in MOODS[mood]],
    }


def pint():
    """The hat: a pint glass of beer with the New York skyline as its foam."""
    base, rim, top, wall = 112, 154, 74, 18
    mid, floor = 468, 352
    # Skyline steps from left to right, as (width, height) shares of the foam.
    steps = [(24, 26), (18, 44), (14, 18), (6, 58), (4, 68), (4, 84), (4, 68), (6, 58), (18, 34), (18, 50), (20, 24)]
    k = 2 * rim / sum(w for w, _ in steps)
    x, foam = mid - rim, f'M{mid - rim} {top + 4}'
    for w, h in steps:
        foam += f' V{top - h * k * .95:.0f}'
        x += w * k
        foam += f' H{x:.0f}'
    foam += f' V{top + 4} Z'
    lip = top - 26
    glass = (f'M{mid - rim - wall} {lip} H{mid - rim} L{mid - base} {floor} H{mid + base} L{mid + rim} {lip} '
             f'H{mid + rim + wall} L{mid + base + wall} 384 H{mid - base - wall} Z')
    beer = f'M{mid - rim} {top} H{mid + rim} L{mid + base} {floor} H{mid - base} Z'
    return [(SHADE, glass), (WHITE, foam), (ORANGE, beer), (INK, BRIM)]


def top_hat():
    return [
        (INK, 'M262 384 L246 76 Q440 56 644 76 L664 384 Z'),
        (ORANGE, 'M259 306 Q460 280 659 306 L663 366 Q460 342 262 366 Z'),
        (INK, BRIM),
    ]


def svg(parts):
    return ''.join(f'<path fill="{c}" d="{d}"/>' for c, d in parts)


def abe(hat='pint', mood='calm', bust=True):
    parts = [s for group in layers(mood, bust).values() for s in group]
    # The glass stands behind the brim, and the brim covers his hairline.
    return svg(parts + (pint() if hat == 'pint' else top_hat()))
