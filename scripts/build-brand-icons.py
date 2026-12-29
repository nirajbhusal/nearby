#!/usr/bin/env python3
"""Draws the Nearby marigold into every icon, splash screen and share image.

The shapes match src/components/brand/Logo.tsx: change both together.
Needs Pillow. The display font (Bagel Fat One, OFL) is fetched on first run.

    python3 scripts/build-brand-icons.py
"""

import math
import tempfile
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
FONT_URL = "https://raw.githubusercontent.com/google/fonts/main/ofl/bagelfatone/BagelFatOne-Regular.ttf"
FIGTREE = ROOT / "extension" / "fonts" / "Figtree-Variable.ttf"
FESTIVALS = ROOT / "src" / "data" / "nepal" / "festivals.json"
PINK = (255, 124, 192)

INK = (23, 18, 15)
MARIGOLD = (255, 184, 31)
DEEP = (242, 138, 0)
WHITE = (255, 255, 255)
PAPER = (245, 239, 230)
NIGHT = (21, 17, 15)
TEXT_ON_NIGHT = (251, 244, 234)
BUCKETS = [("eat", (255, 95, 56)), ("hang out", (255, 124, 192)), ("live", (131, 183, 255)), ("play", (191, 232, 71))]

BOX = 48  # The mark's own units, centred on (13, 10).
SPLASHES = [(1125, 2436), (1170, 2532), (1179, 2556), (1290, 2796)]


def font(size):
    cached = Path(tempfile.gettempdir()) / "BagelFatOne-Regular.ttf"
    if not cached.exists():
        urllib.request.urlretrieve(FONT_URL, cached)
    return ImageFont.truetype(str(cached), size)


def body_font(size):
    return ImageFont.truetype(str(FIGTREE), size)


def petals(draw, centre, unit, radius, count, turn, fill):
    """The same scalloped ring the SVG arcs make: a disc with a round lobe between each pair of points."""
    cx, cy = centre
    points = [
        (cx + unit * radius * math.cos(turn + i * 2 * math.pi / count), cy + unit * radius * math.sin(turn + i * 2 * math.pi / count))
        for i in range(count)
    ]
    draw.polygon(points, fill=fill)
    half = radius * math.sin(math.pi / count)
    lobe = half * 1.06
    out = radius * math.cos(math.pi / count) + math.sqrt(lobe**2 - half**2) * -1
    for i in range(count):
        angle = turn + (i + 0.5) * 2 * math.pi / count
        x, y = cx + unit * out * math.cos(angle), cy + unit * out * math.sin(angle)
        r = unit * lobe
        draw.ellipse((x - r, y - r, x + r, y + r), fill=fill)


def mark(size):
    """The marigold on a clear square, drawn large and scaled down for clean edges."""
    side = size * 4
    unit = side / BOX
    image = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    centre = (side / 2, side / 2)

    def at(x, y):
        return (x + 11) * unit, (y + 14) * unit

    petals(draw, centre, unit, 19.4, 12, 0, DEEP)
    petals(draw, centre, unit, 15.4, 12, math.pi / 12, MARIGOLD)
    for left in (3.5, 15.5):
        draw.rounded_rectangle((*at(left, 1), *at(left + 7, 13.5)), radius=3.5 * unit, fill=INK)
        x, y = at(left + 4.7, 4.6)
        r = 1.3 * unit
        draw.ellipse((x - r, y - r, x + r, y + r), fill=WHITE)

    def curve(p0, p1, p2, p3, steps=40):
        for i in range(steps + 1):
            t = i / steps
            yield tuple(
                (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t**2 * c + t**3 * d for a, b, c, d in zip(p0, p1, p2, p3)
            )

    grin = [
        *curve((5.5, 18.5), (10, 20.1), (16, 20.1), (20.5, 18.5)),
        *curve((20.5, 18.5), (19.9, 23.7), (16.9, 26.5), (13, 26.5)),
        *curve((13, 26.5), (9.1, 26.5), (6.1, 23.7), (5.5, 18.5)),
    ]
    draw.polygon([at(x, y) for x, y in grin], fill=INK)
    return image.resize((size, size), Image.Resampling.LANCZOS)


def tile(size, scale, background=BUCKETS[1][1], rounded=False):
    big = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    if rounded:
        mask = Image.new("L", (size * 4, size * 4), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius=size * 4 * 0.23, fill=255)
        big.paste(background + (255,), (0, 0, size, size), mask.resize((size, size), Image.Resampling.LANCZOS))
    else:
        big.paste(background + (255,), (0, 0, size, size))
    flower = mark(round(size * scale))
    offset = (size - flower.width) // 2
    big.alpha_composite(flower, (offset, offset))
    return big


def svg_petals(radius, count, turn):
    def point(i):
        angle = turn + i * 2 * math.pi / count
        return f"{13 + radius * math.cos(angle):.2f} {10 + radius * math.sin(angle):.2f}"

    bulge = f"{radius * math.sin(math.pi / count) * 1.06:.2f}"
    return f"M{point(0)}" + "".join(f"A{bulge} {bulge} 0 0 1 {point(i)}" for i in range(1, count + 1)) + "Z"


def svg_mark():
    """Tab icon: the same pink tile as the PNG and ICO favicons, with the flower inset."""
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#ff7cc0"/>
  <g transform="translate(20.08 22.83) scale(0.9167)">
    <path fill="#f28a00" d="{svg_petals(19.4, 12, 0)}"/>
    <path fill="#ffb81f" d="{svg_petals(15.4, 12, math.pi / 12)}"/>
    <g fill="#17120f">
      <rect x="3.5" y="1" width="7" height="12.5" rx="3.5"/>
      <rect x="15.5" y="1" width="7" height="12.5" rx="3.5"/>
      <path d="M5.5 18.5c4.5 1.6 10.500 1.6 15 0-.6 5.200-3.600 8-7.500 8s-6.900-2.800-7.500-8z"/>
    </g>
    <g fill="#fff"><circle cx="8.2" cy="4.600" r="1.3"/><circle cx="20.2" cy="4.600" r="1.3"/></g>
  </g>
</svg>
"""


def svg_pinned():
    """One colour only: the face is cut out of the flower."""
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="-11 -14 48 48">
  <path fill-rule="evenodd" d="{svg_petals(19.4, 12, 0)}M7 1a3.500 3.500 0 0 1 3.500 3.500V10a3.500 3.500 0 0 1-7 0V4.500A3.500 3.500 0 0 1 7 1ZM19 1a3.500 3.500 0 0 1 3.500 3.500V10a3.500 3.500 0 0 1-7 0V4.500A3.500 3.500 0 0 1 19 1ZM5.500 18.500c4.500 1.600 10.500 1.600 15 0-.6 5.200-3.600 8-7.500 8s-6.900-2.800-7.500-8z"/>
</svg>
"""


def wrap(draw, text, face, width):
    words = text.split()
    lines = []
    current = ""
    for word in words:
        trial = word if not current else f"{current} {word}"
        if draw.textlength(trial, font=face) <= width:
            current = trial
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines or [text]


def share_card(path, title, line, dark=False, accent=MARIGOLD):
    """Centered card. WhatsApp crops toward a square, so the mark and title stay in the middle."""
    w, h = 1200, 630
    ink = TEXT_ON_NIGHT if dark else INK
    mute = (201, 188, 174) if dark else (101, 90, 80)
    image = Image.new("RGBA", (w, h), (NIGHT if dark else PAPER) + (255,))
    draw = ImageDraw.Draw(image)
    tile_size = 148
    badge = tile(tile_size, 0.72, rounded=True)
    image.alpha_composite(badge, ((w - tile_size) // 2, 78))
    draw.rounded_rectangle((560, 246, 640, 254), radius=4, fill=accent)
    draw.text((w / 2, 286), "nearby", font=font(34), fill=ink, anchor="mm")
    title_face = font(58)
    lines = wrap(draw, title, title_face, 620)
    if len(lines) > 2:
        title_face = font(46)
        lines = wrap(draw, title, title_face, 620)[:3]
    y = 348
    for row in lines:
        draw.text((w / 2, y), row, font=title_face, fill=ink, anchor="mm")
        y += 62 if title_face.size > 50 else 52
    line_face = body_font(28)
    rows = []
    for part in line.split("\n"):
        rows.extend(wrap(draw, part, line_face, 600))
    for row in rows[:2]:
        draw.text((w / 2, y + 8), row, font=line_face, fill=mute, anchor="mm")
        y += 36
    path.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(path, optimize=True)


def happening_dates(start, end):
    months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

    def parts(day):
        year, month, date = day.split("-")
        return int(year), months[int(month) - 1], int(date)

    y1, m1, d1 = parts(start)
    y2, m2, d2 = parts(end)
    if start == end:
        return f"{d1} {m1} {y1}"
    if m1 == m2 and y1 == y2:
        return f"{d1} to {d2} {m1} {y1}"
    return f"{d1} {m1} to {d2} {m2} {y2}"


def share_set():
    import json

    share_card(PUBLIC / "share.png", "Go where it's happening.", "Eat, hang out, live and play.")
    share_card(PUBLIC / "og.png", "Go where it's happening.", "Eat, hang out, live and play.")
    share_card(PUBLIC / "og-dark.png", "Go where it's happening.", "Eat, hang out, live and play.", dark=True)
    sections = [
        ("eat", "Places to eat", "Momo o'clock is any time.", BUCKETS[0][1]),
        ("hangout", "Places to hang out", "Rooftops, gigs, sunsets, repeat.", BUCKETS[1][1]),
        ("live", "Places to live", "Pick a neighbourhood with a pulse.", BUCKETS[2][1]),
        ("play", "Fun activities", "Climb it, paddle it, jump off it.", BUCKETS[3][1]),
    ]
    for slug, title, line, colour in sections:
        share_card(PUBLIC / f"share-{slug}.png", title, line, accent=colour)
    for item in json.loads(FESTIVALS.read_text()):
        detail = f"{happening_dates(item['start'], item['end'])}\n{item['where']}"
        share_card(PUBLIC / "share" / f"{item['id']}.png", item["name"], detail)


def splash(size, dark):
    w, h = size
    image = Image.new("RGBA", size, (NIGHT if dark else PAPER) + (255,))
    flower = mark(round(w * 0.42))
    image.alpha_composite(flower, ((w - flower.width) // 2, round(h * 0.4) - flower.height // 2))
    ImageDraw.Draw(image).text(
        (w / 2, h * 0.4 + flower.height * 0.72), "nearby", font=font(round(w * 0.15)), fill=TEXT_ON_NIGHT if dark else INK, anchor="mm"
    )
    image.convert("RGB").save(PUBLIC / "splash" / f"{'dark' if dark else 'light'}-{w}x{h}.png", optimize=True)


def favicon_tile(size):
    """Pink tile with the flower inset, readable on light and dark tabs."""
    scale = 0.78 if size <= 16 else 0.72
    return tile(size, scale, background=PINK, rounded=True)


def main():
    (PUBLIC / "icons").mkdir(exist_ok=True)
    for size in (192, 512):
        # Full-bleed squares: launchers apply their own mask. Keep the flower
        # inside a circular crop so the large install/home-screen view is not clipped.
        tile(size, 0.72).save(PUBLIC / "icons" / f"icon-{size}.png", optimize=True)
        # Launchers may crop to a circle, so the flower stays inside the safe zone.
        tile(size, 0.62).save(PUBLIC / "icons" / f"icon-maskable-{size}.png", optimize=True)
    tile(512, 0.62).save(PUBLIC / "icons" / "icon-512-maskable.png", optimize=True)
    tile(180, 0.76).convert("RGB").save(PUBLIC / "apple-touch-icon.png", optimize=True)
    for size in (16, 32, 48):
        favicon_tile(size).save(PUBLIC / f"favicon-{size}.png", optimize=True)
    ico_images = [favicon_tile(16), favicon_tile(32)]
    favicon_tile(48).save(
        PUBLIC / "favicon.ico",
        sizes=[(16, 16), (32, 32), (48, 48)],
        append_images=ico_images,
    )
    # Next.js serves src/app/favicon.ico ahead of public/favicon.ico.
    favicon_tile(48).save(
        Path(__file__).resolve().parents[1] / "src" / "app" / "favicon.ico",
        sizes=[(16, 16), (32, 32), (48, 48)],
        append_images=ico_images,
    )
    svg = svg_mark()
    (PUBLIC / "icon.svg").write_text(svg)
    (PUBLIC / "favicon.svg").write_text(svg)
    (PUBLIC / "safari-pinned-tab.svg").write_text(svg_pinned())
    share_set()
    for size in SPLASHES:
        splash(size, dark=False)
        splash(size, dark=True)
    print("drew the marigold everywhere")


if __name__ == "__main__":
    main()
