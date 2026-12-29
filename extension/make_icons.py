#!/usr/bin/env python3
"""Draw the Nearby marigold into Chrome extension icons."""

import math
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "icons"
INK = (23, 18, 15)
MARIGOLD = (255, 184, 31)
DEEP = (242, 138, 0)
WHITE = (255, 255, 255)
PINK = (255, 124, 192)
BOX = 48
SIZES = (16, 32, 48, 128)


def petals(draw, centre, unit, radius, count, turn, fill):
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
            yield tuple((1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t**2 * c + t**3 * d for a, b, c, d in zip(p0, p1, p2, p3))

    grin = [
        *curve((5.5, 18.5), (10, 20.1), (16, 20.1), (20.5, 18.5)),
        *curve((20.5, 18.5), (19.9, 23.7), (16.9, 26.5), (13, 26.5)),
        *curve((13, 26.5), (9.1, 26.5), (6.1, 23.7), (5.5, 18.5)),
    ]
    draw.polygon([at(x, y) for x, y in grin], fill=INK)
    return image.resize((size, size), Image.Resampling.LANCZOS)


def icon(size):
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    mask = Image.new("L", (size * 4, size * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius=size * 4 * 0.23, fill=255)
    canvas.paste(PINK + (255,), (0, 0, size, size), mask.resize((size, size), Image.Resampling.LANCZOS))
    flower = mark(round(size * (0.78 if size <= 16 else 0.72)))
    offset = (size - flower.width) // 2
    canvas.alpha_composite(flower, (offset, offset))
    return canvas


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for size in SIZES:
        icon(size).save(OUT / f"icon-{size}.png", "PNG")
        print(f"wrote icons/icon-{size}.png")


if __name__ == "__main__":
    main()
