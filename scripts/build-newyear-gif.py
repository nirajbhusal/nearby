#!/usr/bin/env python3
"""Draw the looping New Year 2027 GIF. Square 1080, kept under 5 MB."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
FONT = ROOT / "extension" / "fonts" / "BagelFatOne-Regular.ttf"
BODY = ROOT / "extension" / "fonts" / "Figtree-Variable.ttf"
OUT = ROOT / "assets" / "newyear-2027.gif"
PUBLIC = ROOT / "public" / "newyear-2027.gif"

SIZE = 1080
FRAMES = 28
PAPER = (245, 239, 230)
INK = (23, 18, 15)
MARIGOLD = (255, 184, 31)
DEEP = (242, 138, 0)
PINK = (255, 124, 192)
EAT = (255, 95, 56)
PLAY = (191, 232, 71)
LIVE = (131, 183, 255)
WHITE = (255, 255, 255)
COLORS = [MARIGOLD, DEEP, PINK, EAT, PLAY, LIVE, WHITE]


def petals(cx, cy, radius, count, turn=0):
    import math

    points = []
    for index in range(count * 8):
        # Approximate the scalloped ring with a polar wobble so the GIF stays light.
        angle = turn + (index * 2 * math.pi) / (count * 8)
        wobble = radius * (1 + 0.16 * math.cos(count * (angle - turn)))
        points.append((cx + wobble * math.cos(angle), cy + wobble * math.sin(angle)))
    return points


def draw_mark(draw, cx, cy, scale, tilt):
    def rot(x, y):
        import math

        dx, dy = (x - 13) * scale, (y - 10) * scale
        rad = math.radians(tilt)
        return (cx + dx * math.cos(rad) - dy * math.sin(rad), cy + dx * math.sin(rad) + dy * math.cos(rad))

    outer = [rot(x, y) for x, y in petals(13, 10, 19.4, 12)]
    inner = [rot(x, y) for x, y in petals(13, 10, 15.4, 12, 3.14159 / 12)]
    draw.polygon(outer, fill=DEEP)
    draw.polygon(inner, fill=MARIGOLD)
    for x in (7, 19):
        eye = [rot(x - 3.5, 1), rot(x + 3.5, 1), rot(x + 3.5, 13.5), rot(x - 3.5, 13.5)]
        draw.polygon(eye, fill=INK)
        gx, gy = rot(x + 1.2, 4.6)
        draw.ellipse((gx - 4, gy - 4, gx + 4, gy + 4), fill=WHITE)
    mouth = [rot(5.5, 18.5), rot(13, 22.2), rot(20.5, 18.5), rot(13, 26.5)]
    draw.polygon(mouth, fill=INK)
    hat = [rot(13.2, -13.2), rot(6.4, 1.2), rot(20.2, 1.2)]
    draw.polygon(hat, fill=PINK)
    band = [rot(6.1, 0.4), rot(20.5, 0.4), rot(20.5, 2.7), rot(6.1, 2.7)]
    draw.polygon(band, fill=MARIGOLD)
    px, py = rot(13.2, -13.4)
    draw.ellipse((px - 8, py - 8, px + 8, py + 8), fill=WHITE)


def main():
    display = ImageFont.truetype(str(FONT), 92)
    kicker = ImageFont.truetype(str(BODY), 64)
    frames = []
    for index in range(FRAMES):
        image = Image.new("RGB", (SIZE, SIZE), PAPER)
        draw = ImageDraw.Draw(image)
        draw.ellipse((760, -40, 1180, 380), fill=(255, 214, 232))
        draw.ellipse((-80, 760, 340, 1180), fill=(255, 232, 176))
        t = index / FRAMES
        for bit in range(18):
            x = 70 + (bit * 97) % 940
            y = int(((t + bit * 0.07) % 1) * 1180) - 40
            color = COLORS[bit % len(COLORS)]
            draw.rounded_rectangle((x, y, x + 16, y + 26), radius=3, fill=color)
        bob = 10 * __import__("math").sin(t * 6.2832)
        tilt = 6 * __import__("math").sin(t * 6.2832)
        draw_mark(draw, 540, 390 + bob, 9.2, tilt)
        reveal = min(1, index / 8)
        if reveal > 0.15:
            draw.text((540, 700), "Happy New Year", font=kicker, fill=PINK, anchor="mm")
        if reveal > 0.45:
            draw.text((540, 820), "2027, let's go", font=display, fill=INK, anchor="mm")
        frames.append(image.convert("P", palette=Image.ADAPTIVE, colors=64))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    frames[0].save(
        OUT,
        save_all=True,
        append_images=frames[1:],
        duration=90,
        loop=0,
        optimize=True,
        disposal=2,
    )
    PUBLIC.write_bytes(OUT.read_bytes())
    print(f"wrote {OUT} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
