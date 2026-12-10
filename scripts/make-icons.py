"""Builds every Shoresh brand file from the master logo. Run: python3 scripts/make-icons.py (or npm run icons)

Master: assets/brand/shoresh-logo.svg (a tree inside a rounded frame, tekhelet on limestone, 64 by 64 units).
Needs `rsvg-convert` (librsvg) on PATH, or the `cairosvg` package, to rasterize.
Outputs: assets/brand/shoresh-logo.png, public/favicon.svg, public/og-image.png and public/icons/*
(PNG icons are opaque squares where iOS and Android need it; the tab icons keep rounded transparent corners).
"""
import io, os, re, shutil, struct, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MASTER = os.path.join(ROOT, "assets", "brand", "shoresh-logo.svg")
PUB = os.path.join(ROOT, "public")
ICONS = os.path.join(PUB, "icons")
STONE, TEKHELET = "#f3ede0", "#2b4c9b"

svg = open(MASTER, encoding="utf-8").read()
m = re.match(r'(<svg[^>]*>)(<rect[^>]*/>)(.*)</svg>\s*$', svg, re.S)
if not m:
    raise SystemExit("master svg must be: <svg ...><rect tile/> artwork </svg>")
_, TILE, ART = m.groups()


def variant(scale=1.0, radius=14, size=None):
    """The master with a different corner radius (0 = full-bleed square) and the artwork scaled about the centre."""
    tile = re.sub(r'rx="[\d.]+"', f'rx="{radius}"', TILE)
    art = f'<g transform="translate(32 32) scale({scale}) translate(-32 -32)">{ART}</g>'
    wh = f' width="{size}" height="{size}"' if size else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"{wh} role="img" aria-label="Shoresh">{tile}{art}</svg>\n'


def png(svg_text, w, h=None):
    h = h or w
    data = svg_text.encode("utf-8")
    if shutil.which("rsvg-convert"):
        return subprocess.run(["rsvg-convert", "-w", str(w), "-h", str(h)], input=data, capture_output=True, check=True).stdout
    try:
        import cairosvg
    except ImportError:
        raise SystemExit("Install librsvg (rsvg-convert) or `pip install cairosvg` to rasterize the logo.")
    return cairosvg.svg2png(bytestring=data, output_width=w, output_height=h)


def write(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb" if isinstance(data, bytes) else "w", **({} if isinstance(data, bytes) else {"encoding": "utf-8"})) as f:
        f.write(data)
    print("wrote", os.path.relpath(path, ROOT))


# Full-bleed squares for app icons (the OS rounds them). Maskable keeps the whole mark inside the 80% safe circle.
write(os.path.join(ICONS, "apple-touch-icon.png"), png(variant(1.06, 0), 180))
write(os.path.join(ICONS, "icon-192.png"), png(variant(1.06, 0), 192))
write(os.path.join(ICONS, "icon-512.png"), png(variant(1.06, 0), 512))
write(os.path.join(ICONS, "maskable-512.png"), png(variant(0.84, 0), 512))

# Browser tab icons: rounded tile, mark enlarged so the trunk and frame survive at 16 px.
tabs = {s: png(variant(1.14, 14), s) for s in (16, 32, 48)}
for s, data in tabs.items():
    write(os.path.join(ICONS, f"favicon-{s}.png"), data)
entries = list(tabs.items())
ico = struct.pack("<HHH", 0, 1, len(entries)) + b"".join(
    struct.pack("<BBBBHHII", s, s, 0, 0, 1, 32, len(d), 6 + 16 * len(entries) + sum(len(x[1]) for x in entries[:i]))
    for i, (s, d) in enumerate(entries)) + b"".join(d for _, d in entries)
write(os.path.join(ICONS, "favicon.ico"), ico)
write(os.path.join(PUB, "favicon.svg"), variant(1.1, 14))

# In-app mark (header, welcome, About): the master itself, crisp at any size.
write(os.path.join(ICONS, "logo-mark.svg"), variant(1.0, 14))

# Share card, 1200 by 630: the tile on tekhelet.
og = (f'<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="{TEKHELET}"/>'
      f'<svg x="380" y="95" width="440" height="440" viewBox="0 0 64 64">{TILE}{ART}</svg></svg>')
write(os.path.join(PUB, "og-image.png"), png(og, 1200, 630))

# README and store listings.
write(os.path.join(ROOT, "assets", "brand", "shoresh-logo.png"), png(variant(1.0, 14), 1024))
