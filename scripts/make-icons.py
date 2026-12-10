"""Builds every Shoresh brand raster from the master logo. Run: python3 scripts/make-icons.py (or npm run icons)

Master: assets/brand/shoresh-logo.png (square, gold shin on a Star of David over black).
Outputs (all opaque, as iOS requires): public/icons/*, public/favicon.svg, public/og-image.png.
"""
from PIL import Image, ImageFilter
import base64, io, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MASTER = os.path.join(ROOT, "assets", "brand", "shoresh-logo.png")
PUB = os.path.join(ROOT, "public")
ICONS = os.path.join(PUB, "icons")
CENTER = (627, 592)  # visual centre of the emblem inside the master
BLACK = (0, 0, 0)

src = Image.open(MASTER).convert("RGB")


def crop(side, center=CENTER):
    """Square crop of `side` master pixels around the emblem; areas outside the master are black."""
    cx, cy = center
    h = side / 2
    return src.crop((round(cx - h), round(cy - h), round(cx + h), round(cy + h)))


def render(size, side, sharpen=False):
    im = crop(side).resize((size, size), Image.LANCZOS)
    if sharpen:
        im = im.filter(ImageFilter.UnsharpMask(radius=0.8, percent=70, threshold=2))
    return im


def save(im, rel, **kw):
    path = os.path.join(PUB, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, optimize=True, **kw)
    print("wrote", rel, im.size)


# App icons: emblem fills the tile (iOS and Android round the corners themselves).
save(render(180, 1080), "icons/apple-touch-icon.png")
save(render(192, 1080), "icons/icon-192.png")
save(render(512, 1080), "icons/icon-512.png")
# Maskable: whole emblem inside the central 80% safe circle, black bleed on every edge.
save(render(512, 1330), "icons/maskable-512.png")
# Browser tab icons: tighter crop plus a touch of sharpening so the shin survives at 16px.
for s in (16, 32, 48):
    save(render(s, 960, sharpen=True), f"icons/favicon-{s}.png")
ico = render(256, 960, sharpen=True)
ico.save(os.path.join(ICONS, "favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48)])
print("wrote icons/favicon.ico")

# In-app mark (header, welcome, about): 3x of the largest on-screen size (96px).
save(render(288, 1080), "icons/logo-mark.webp", quality=92, method=6)

# Vector-wrapped favicon for browsers that prefer SVG: rounded tile around an embedded raster.
buf = io.BytesIO()
render(128, 1000, sharpen=True).save(buf, "PNG", optimize=True)
b64 = base64.b64encode(buf.getvalue()).decode()
svg = (
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 64 64">'
    '<clipPath id="r"><rect width="64" height="64" rx="14"/></clipPath>'
    f'<image width="64" height="64" clip-path="url(#r)" xlink:href="data:image/png;base64,{b64}"/></svg>\n'
)
with open(os.path.join(PUB, "favicon.svg"), "w") as f:
    f.write(svg)
print("wrote favicon.svg", len(svg), "bytes")

# Social share card, 1200x630.
og = Image.new("RGB", (1200, 630), BLACK)
og.paste(render(600, 1180), (300, 15))
save(og, "og-image.png")
