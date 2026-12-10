"""Draws the Shoresh app icons (opaque PNGs, as iOS requires) with Pillow. Run: python3 scripts/make-icons.py"""
from PIL import Image, ImageDraw
import os

STONE, TEKHELET, OLIVE = (243, 237, 224), (43, 76, 155), (98, 121, 58)

def draw(size, scale=1.0):
    S = 4 * size
    im = Image.new("RGB", (S, S), STONE)
    d = ImageDraw.Draw(im)
    for y in range(S):  # warm limestone gradient with a hint of blue at the top
        t = 1 - y / S
        c = tuple(int(STONE[i] * (1 - 0.1 * t) + (170, 190, 230)[i] * 0.1 * t) for i in range(3))
        d.line([(0, y), (S, y)], fill=c)
    u = S / 64 * scale
    o = S * (1 - scale) / 2
    X = lambda v: o + v * u
    Y = lambda v: o + v * u
    import math
    w = int(5.5 * u)
    def poly(pts, col, width):
        P = [(X(x), Y(y)) for x, y in pts]
        d.line(P, fill=col, width=width, joint="curve")
        for px, py in (P[0], P[-1]):
            r = width / 2
            d.ellipse([px - r, py - r, px + r, py + r], fill=col)
    # shin: left prong, bowl (lower half circle, centre (32,32), radius 16), right prong
    bowl = [(32 - 16 * math.cos(math.radians(a)), 32 + 16 * math.sin(math.radians(a))) for a in range(0, 181, 6)]
    poly([(16, 12), (16, 32)] + bowl[1:-1] + [(48, 32), (48, 12)], TEKHELET, w)
    poly([(32, 12), (32, 48)], TEKHELET, w)
    rw = int(3.4 * u)
    poly([(32, 48), (31.5, 53), (28, 57), (21, 58.5)], OLIVE, rw)   # curved roots
    poly([(32, 48), (32, 55), (32, 61)], OLIVE, rw)
    poly([(32, 48), (32.5, 53), (36, 57), (43, 58.5)], OLIVE, rw)
    return im.resize((size, size), Image.LANCZOS)

os.makedirs("public/icons", exist_ok=True)
draw(180, 1.0).save("public/icons/apple-touch-icon.png")
draw(192, 1.0).save("public/icons/icon-192.png")
draw(512, 1.0).save("public/icons/icon-512.png")
draw(512, 0.72).save("public/icons/maskable-512.png")
draw(32, 1.0).save("public/icons/favicon-32.png")
print("icons written")
