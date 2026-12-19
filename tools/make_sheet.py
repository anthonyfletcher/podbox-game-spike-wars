"""Draws the cart's sprite sheet: the weapon icons.

    python tools/make_sheet.py spikewars/sheet.png

Row 0 (sprites 0, 2, 4, ...): each weapon as a 16x16 icon, for the picker.
Row 2 (sprites 32 to 37): each as an 8x8 picture pointing right, held by
the Tri and turned to its aim, and shown in the weapon strip.
Row 3 (sprites 48 to 52): the shots in flight, pointing right, turned to
their way of flight: rocket, grenade, shard bomb, prism charge, shard.
Sprite 53: a 4x4 puff for fire and smoke particles, drawn in colours 1
(rim) and 2 (core) so a particle's colour ramp paints it.
Colours are the Arcade's first 16; 0 is clear.
"""
import sys
from PIL import Image, ImageDraw

PAL = [0x000000, 0x1a2244, 0x6b2a5e, 0x0f6640, 0x8a5236, 0x4f4a52, 0xb8b4bc,
       0xf6f2ea, 0xe8304a, 0xf5962a, 0xf8e43c, 0x3cd250, 0x2f9cf0, 0x7e7aa8,
       0xf27ab4, 0xf9c89a]

BLACK, NAVY, PLUM, DGREEN, BROWN, DGREY, LGREY, WHITE = range(8)
RED, ORANGE, YELLOW, GREEN, BLUE, LAVENDER, PINK, PEACH = range(8, 16)


def big_icons(d):
    # 0 POINTER: a rocket: white body, porthole, pointed red nose,
    # flared red fins, flame behind
    ox = 0
    d.rectangle([(ox + 4, 6), (ox + 10, 9)], fill=WHITE)
    d.line([(ox + 4, 9), (ox + 10, 9)], fill=LGREY)
    d.line([(ox + 11, 6), (ox + 11, 9)], fill=RED)
    d.line([(ox + 12, 6), (ox + 12, 9)], fill=RED)
    d.point([(ox + 12, 6), (ox + 12, 9)], fill=PLUM)
    d.line([(ox + 13, 7), (ox + 14, 7)], fill=RED)
    d.line([(ox + 13, 8), (ox + 14, 8)], fill=PLUM)
    d.point([(ox + 15, 7)], fill=RED)
    d.point([(ox + 8, 7)], fill=NAVY)
    d.point([(ox + 8, 8), (ox + 7, 7)], fill=BLUE)
    d.polygon([(ox + 3, 6), (ox + 6, 6), (ox + 3, 3)], fill=RED)
    d.polygon([(ox + 3, 9), (ox + 6, 9), (ox + 3, 12)], fill=RED)
    d.line([(ox + 3, 7), (ox + 3, 8)], fill=DGREY)
    d.point([(ox + 2, 7), (ox + 2, 8), (ox + 1, 7)], fill=ORANGE)
    d.point([(ox + 1, 8), (ox + 0, 7), (ox + 0, 8)], fill=YELLOW)

    # 1 WEDGE: a triangle grenade: green body cut in a pineapple grid, a
    # grey fuse cap at its point, the lever down its side, the pin's ring
    ox = 16
    d.polygon([(ox + 1, 14), (ox + 13, 14), (ox + 7, 5)], fill=GREEN, outline=DGREEN)
    for (xx, yy) in [(7, 8), (6, 10), (8, 10), (5, 12), (7, 12), (9, 12), (10, 10), (4, 12)]:
        d.point([(ox + xx, yy)], fill=DGREEN)
    d.line([(ox + 2, 13), (ox + 12, 13)], fill=DGREEN)
    d.point([(ox + 6, 7), (ox + 5, 9), (ox + 4, 11)], fill=WHITE)
    d.rectangle([(ox + 6, 3), (ox + 8, 5)], fill=DGREY)
    d.point([(ox + 6, 3)], fill=LGREY)
    d.line([(ox + 9, 4), (ox + 10, 5), (ox + 11, 8)], fill=LGREY)
    d.ellipse([(ox + 9, 0), (ox + 13, 3)], outline=LGREY)

    # 2 SCATTER: a double-barrelled shotgun, pellets spraying from it
    ox = 32
    d.polygon([(ox + 0, 9), (ox + 3, 6), (ox + 4, 6), (ox + 4, 9), (ox + 2, 12), (ox + 0, 12)], fill=BROWN)
    d.line([(ox + 0, 9), (ox + 3, 6)], fill=PEACH)
    d.rectangle([(ox + 4, 6), (ox + 6, 9)], fill=DGREY)
    d.point([(ox + 5, 10), (ox + 6, 11), (ox + 7, 10)], fill=DGREY)
    d.line([(ox + 6, 6), (ox + 12, 6)], fill=LGREY)
    d.line([(ox + 6, 7), (ox + 12, 7)], fill=DGREY)
    d.line([(ox + 6, 8), (ox + 12, 8)], fill=LGREY)
    d.line([(ox + 7, 9), (ox + 10, 9)], fill=BROWN)
    d.point([(ox + 4, 6)], fill=LGREY)
    for (x, y, c) in [(14, 3, YELLOW), (15, 6, YELLOW), (14, 9, ORANGE), (15, 11, YELLOW), (13, 5, ORANGE), (13, 10, YELLOW)]:
        d.point([(ox + x, y)], fill=c)

    # 3 SHARD: a cut gem, cracked, splinters breaking off it
    ox = 48
    d.polygon([(ox + 5, 3), (ox + 11, 3), (ox + 13, 6), (ox + 8, 13), (ox + 3, 6)], fill=PINK, outline=PLUM)
    d.line([(ox + 3, 6), (ox + 13, 6)], fill=PLUM)
    d.line([(ox + 6, 6), (ox + 8, 12)], fill=LAVENDER)
    d.line([(ox + 10, 6), (ox + 8, 12)], fill=LAVENDER)
    d.polygon([(ox + 4, 6), (ox + 6, 6), (ox + 7, 9)], fill=WHITE)
    d.point([(ox + 6, 4), (ox + 7, 4)], fill=WHITE)
    d.line([(ox + 10, 3), (ox + 9, 5), (ox + 10, 7), (ox + 9, 9)], fill=PLUM)
    for pts in [[(1, 1), (3, 2), (2, 3)], [(14, 1), (13, 3), (15, 3)], [(1, 12), (2, 10), (3, 12)], [(14, 10), (15, 12), (13, 12)]]:
        d.polygon([(ox + x, y) for (x, y) in pts], fill=PINK)
    d.point([(ox + 2, 2), (ox + 14, 2)], fill=WHITE)

    # 4 PRISM: a triangular prism charge: a red face, a narrow darker
    # side, a band round it and a lit fuse
    ox = 64
    d.polygon([(ox + 7, 3), (ox + 9, 2), (ox + 14, 12), (ox + 12, 14)], fill=PLUM)
    d.polygon([(ox + 1, 14), (ox + 12, 14), (ox + 7, 3)], fill=RED, outline=PLUM)
    d.line([(ox + 7, 4), (ox + 3, 12)], fill=PINK)
    d.line([(ox + 3, 11), (ox + 10, 11)], fill=PEACH)
    d.line([(ox + 11, 11), (ox + 13, 11)], fill=ORANGE)
    d.line([(ox + 9, 2), (ox + 10, 1)], fill=LGREY)
    d.point([(ox + 11, 0)], fill=YELLOW)
    d.point([(ox + 12, 1), (ox + 10, 0)], fill=ORANGE)

    # 5 SKIP: a white flag
    ox = 80
    d.line([(ox + 3, 1), (ox + 3, 15)], fill=LGREY)
    d.polygon([(ox + 4, 2), (ox + 13, 3), (ox + 12, 6), (ox + 13, 9), (ox + 4, 8)], fill=WHITE, outline=LGREY)


def small_icons(d):
    y = 16
    # 32 POINTER: the launcher: an olive tube, its open muzzle flared, a
    # sight on top and a grip below
    ox = 0
    d.rectangle([(ox + 0, y + 3), (ox + 6, y + 4)], fill=DGREEN)
    d.line([(ox + 0, y + 3), (ox + 5, y + 3)], fill=GREEN)
    d.line([(ox + 7, y + 2), (ox + 7, y + 5)], fill=DGREY)
    d.point([(ox + 7, y + 3), (ox + 7, y + 4)], fill=NAVY)
    d.point([(ox + 4, y + 2)], fill=DGREY)
    d.point([(ox + 2, y + 5), (ox + 2, y + 6), (ox + 1, y + 6)], fill=BROWN)
    # 33 WEDGE
    ox = 8
    d.polygon([(ox + 0, y + 7), (ox + 6, y + 7), (ox + 3, y + 2)], fill=GREEN, outline=DGREEN)
    d.line([(ox + 2, y + 5), (ox + 4, y + 5)], fill=DGREEN)
    d.point([(ox + 2, y + 4)], fill=WHITE)
    d.point([(ox + 3, y + 1)], fill=DGREY)
    d.point([(ox + 4, y + 0), (ox + 5, y + 1)], fill=LGREY)
    # 34 SCATTER: the shotgun
    ox = 16
    d.polygon([(ox + 0, y + 4), (ox + 1, y + 3), (ox + 2, y + 3), (ox + 2, y + 5), (ox + 0, y + 6)], fill=BROWN)
    d.line([(ox + 3, y + 3), (ox + 7, y + 3)], fill=LGREY)
    d.line([(ox + 3, y + 4), (ox + 7, y + 4)], fill=DGREY)
    d.point([(ox + 2, y + 3), (ox + 2, y + 4)], fill=DGREY)
    d.line([(ox + 3, y + 5), (ox + 4, y + 5)], fill=BROWN)
    # 35 SHARD: the gem
    ox = 24
    d.polygon([(ox + 2, y + 1), (ox + 5, y + 1), (ox + 6, y + 3), (ox + 4, y + 6), (ox + 3, y + 6), (ox + 1, y + 3)], fill=PINK, outline=PLUM)
    d.line([(ox + 1, y + 3), (ox + 6, y + 3)], fill=PLUM)
    d.point([(ox + 2, y + 2), (ox + 3, y + 4)], fill=WHITE)
    # 36 PRISM: a small red prism, its fuse lit
    ox = 32
    d.polygon([(ox + 3, y + 2), (ox + 4, y + 2), (ox + 7, y + 7), (ox + 6, y + 7)], fill=PLUM)
    d.polygon([(ox + 0, y + 7), (ox + 6, y + 7), (ox + 3, y + 2)], fill=RED, outline=PLUM)
    d.line([(ox + 1, y + 6), (ox + 5, y + 6)], fill=PEACH)
    d.point([(ox + 2, y + 4)], fill=PINK)
    d.point([(ox + 4, y + 1)], fill=LGREY)
    d.point([(ox + 5, y + 0)], fill=YELLOW)
    # 37 SKIP
    ox = 40
    d.line([(ox + 1, y + 0), (ox + 1, y + 7)], fill=LGREY)
    d.polygon([(ox + 2, y + 1), (ox + 6, y + 2), (ox + 2, y + 4)], fill=WHITE)


def flight(d):
    y = 24
    # 48 rocket: slim white body, pointed red nose, flared red fins
    ox = 0
    d.line([(ox + 2, y + 3), (ox + 5, y + 3)], fill=WHITE)
    d.line([(ox + 2, y + 4), (ox + 5, y + 4)], fill=LGREY)
    d.point([(ox + 6, y + 3), (ox + 6, y + 4), (ox + 7, y + 3)], fill=RED)
    d.point([(ox + 4, y + 3)], fill=BLUE)
    d.point([(ox + 1, y + 2), (ox + 0, y + 1), (ox + 2, y + 2)], fill=RED)
    d.point([(ox + 1, y + 5), (ox + 0, y + 6), (ox + 2, y + 5)], fill=RED)
    d.point([(ox + 1, y + 3), (ox + 1, y + 4)], fill=DGREY)
    # 49 grenade
    ox = 8
    d.polygon([(ox + 1, y + 7), (ox + 7, y + 7), (ox + 4, y + 2)], fill=GREEN, outline=DGREEN)
    d.line([(ox + 3, y + 5), (ox + 5, y + 5)], fill=DGREEN)
    d.point([(ox + 3, y + 4)], fill=WHITE)
    d.point([(ox + 4, y + 1)], fill=DGREY)
    d.point([(ox + 5, y + 0)], fill=LGREY)
    # 50 shard bomb: the gem
    ox = 16
    d.polygon([(ox + 2, y + 1), (ox + 5, y + 1), (ox + 7, y + 3), (ox + 4, y + 7), (ox + 0, y + 3)], fill=PINK, outline=PLUM)
    d.line([(ox + 0, y + 3), (ox + 7, y + 3)], fill=PLUM)
    d.point([(ox + 2, y + 2), (ox + 2, y + 4)], fill=WHITE)
    d.point([(ox + 5, y + 4)], fill=LAVENDER)
    # 51 prism charge: the prism standing, fuse up from its point
    ox = 24
    d.polygon([(ox + 3, y + 2), (ox + 4, y + 2), (ox + 7, y + 7), (ox + 6, y + 7)], fill=PLUM)
    d.polygon([(ox + 0, y + 7), (ox + 6, y + 7), (ox + 3, y + 2)], fill=RED, outline=PLUM)
    d.line([(ox + 1, y + 6), (ox + 5, y + 6)], fill=PEACH)
    d.point([(ox + 2, y + 4)], fill=PINK)
    d.point([(ox + 4, y + 1), (ox + 5, y + 0)], fill=LGREY)
    # 52 shard: a sliver
    ox = 32
    d.polygon([(ox + 1, y + 3), (ox + 6, y + 4), (ox + 1, y + 5)], fill=PINK)
    d.point([(ox + 2, y + 4)], fill=WHITE)
    # 53 puff, 4x4: rim 1, core 2
    ox = 40
    for (px, py, c) in [(1, 0, 1), (2, 0, 1), (0, 1, 1), (1, 1, 2), (2, 1, 2), (3, 1, 1),
                        (0, 2, 1), (1, 2, 2), (2, 2, 2), (3, 2, 1), (1, 3, 1), (2, 3, 1)]:
        d.point([(ox + px, y + py)], fill=c)


def main(path):
    im = Image.new('P', (128, 128), 0)
    flat = []
    for c in PAL:
        flat += [c >> 16, (c >> 8) & 255, c & 255]
    im.putpalette(flat + [0] * (768 - len(flat)))
    d = ImageDraw.Draw(im)
    big_icons(d)
    small_icons(d)
    flight(d)
    im.save(path)


if __name__ == '__main__':
    main(sys.argv[1])
