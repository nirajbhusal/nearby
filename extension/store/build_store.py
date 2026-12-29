#!/usr/bin/env python3
"""Build Chrome Web Store graphics and the store kit zip."""

from __future__ import annotations

import shutil
import zipfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
STORE = Path(__file__).resolve().parent
GRAPHICS = STORE / "graphics"
SHOTS = STORE / "captures"
FONT_DISPLAY = ROOT / "fonts" / "BagelFatOne-Regular.ttf"
FONT_BODY = ROOT / "fonts" / "Figtree-Variable.ttf"
ICON_SRC = ROOT / "icons" / "icon-128.png"

PAPER = (245, 239, 230)
INK = (23, 18, 15)
SOFT = (101, 90, 80)
MARIGOLD = (255, 184, 31)
PINK = (255, 124, 192)
EAT = (255, 95, 56)
HANGOUT = (255, 124, 192)
LIVE = (131, 183, 255)
PLAY = (191, 232, 71)


def font(path: Path, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(path), size)


def store_icon() -> None:
    """128x128 store icon: 96x96 artwork with 16px transparent padding."""
    canvas = Image.new("RGBA", (128, 128), (0, 0, 0, 0))
    art = Image.open(ICON_SRC).convert("RGBA").resize((96, 96), Image.Resampling.LANCZOS)
    canvas.paste(art, (16, 16), art)
    canvas.save(GRAPHICS / "store-icon-128.png", "PNG")


def promo(size: tuple[int, int], path: Path, mark: int) -> None:
    image = Image.new("RGB", size, PINK)
    draw = ImageDraw.Draw(image)
    # Soft paper plate so the lockup sits as a finished badge, not floating type.
    plate_w = int(size[0] * 0.78)
    plate_h = int(size[1] * 0.62)
    plate = (
        (size[0] - plate_w) // 2,
        (size[1] - plate_h) // 2 - 8,
        (size[0] + plate_w) // 2,
        (size[1] + plate_h) // 2 - 8,
    )
    draw.rounded_rectangle(plate, radius=36 if size[0] < 800 else 48, fill=PAPER)
    flower = Image.open(ICON_SRC).convert("RGBA").resize((mark, mark), Image.Resampling.LANCZOS)
    title = font(FONT_DISPLAY, 52 if size[0] < 800 else 96)
    title_w = draw.textlength("nearby", font=title)
    gap = 20 if size[0] < 800 else 34
    block_w = mark + gap + title_w
    x = (size[0] - block_w) / 2
    y = (size[1] - mark) / 2 - (28 if size[0] > 800 else 18)
    image.paste(flower, (round(x), round(y)), flower)
    text_x = x + mark + gap
    draw.text((text_x, y + mark * 0.16), "nearby", font=title, fill=INK)
    if size[0] > 800:
        sub = font(FONT_BODY, 30)
        draw.text((text_x + 4, y + mark * 0.62), "Go where it's happening", font=sub, fill=SOFT)
    # Hang-out pink matches the tile, so that dash uses marigold instead.
    chips = [EAT, MARIGOLD, LIVE, PLAY]
    chip_w, chip_h, chip_gap = (34, 12, 10) if size[0] < 800 else (56, 16, 14)
    chips_w = len(chips) * chip_w + (len(chips) - 1) * chip_gap
    chip_x = (size[0] - chips_w) / 2
    chip_y = plate[3] + (14 if size[0] < 800 else 22)
    for color in chips:
        draw.rounded_rectangle((chip_x, chip_y, chip_x + chip_w, chip_y + chip_h), radius=chip_h / 2, fill=color)
        chip_x += chip_w + chip_gap
    image.save(path, "PNG")


def wrap_text(draw: ImageDraw.ImageDraw, text: str, face: ImageFont.FreeTypeFont, width: int) -> list[str]:
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        trial = f"{current} {word}".strip()
        if draw.textlength(trial, font=face) <= width:
            current = trial
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines


def compose_screenshot(capture: Path, headline: str, dest: Path, accent: tuple[int, int, int]) -> None:
    canvas = Image.new("RGB", (1280, 800), PAPER)
    draw = ImageDraw.Draw(canvas)
    draw.rounded_rectangle((36, 36, 1244, 764), radius=42, fill=accent)
    draw.rounded_rectangle((52, 52, 1228, 748), radius=34, fill=PAPER)

    popup = Image.open(capture).convert("RGBA")
    target_h = 640
    scale = target_h / popup.height
    popup = popup.resize((round(popup.width * scale), target_h), Image.Resampling.LANCZOS)
    px = 1280 - popup.width - 88
    py = (800 - popup.height) // 2

    shadow = Image.new("RGBA", (popup.width + 48, popup.height + 48), (0, 0, 0, 0))
    shade = ImageDraw.Draw(shadow)
    shade.rounded_rectangle((16, 20, popup.width + 28, popup.height + 36), radius=28, fill=(23, 18, 15, 38))
    canvas.paste(shadow, (px - 16, py - 12), shadow)
    canvas.paste(popup, (px, py))

    mark = Image.open(ICON_SRC).convert("RGBA").resize((78, 78), Image.Resampling.LANCZOS)
    canvas.paste(mark, (92, 168), mark)
    draw.text((92, 266), "nearby", font=font(FONT_DISPLAY, 42), fill=INK)
    headline_font = font(FONT_DISPLAY, 58)
    y = 340
    for line in wrap_text(draw, headline, headline_font, 520):
        draw.text((92, y), line, font=headline_font, fill=INK)
        y += 68
    canvas.save(dest, "PNG")


def kit_zip() -> None:
    kit = STORE / "nearby-chrome-store-kit.zip"
    if kit.exists():
        kit.unlink()
    with zipfile.ZipFile(kit, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.write(ROOT / "dist" / "nearby-chrome-extension.zip", "nearby-chrome-extension.zip")
        for path in sorted(GRAPHICS.glob("*")):
            zf.write(path, f"graphics/{path.name}")
        for name in [
            "listing.md",
            "detailed-description.txt",
            "privacy-practices.md",
            "submission-checklist.md",
            "reviewer-instructions.md",
        ]:
            zf.write(STORE / name, name)
    artifacts = Path("/opt/cursor/artifacts")
    if artifacts.exists():
        shutil.copy2(ROOT / "dist" / "nearby-chrome-extension.zip", artifacts / "nearby-chrome-extension.zip")
        shutil.copy2(kit, artifacts / "nearby-chrome-store-kit.zip")
        shutil.copy2(GRAPHICS / "screenshot-1-eat.png", artifacts / "nearby_store_screenshot_eat.png")
        shutil.copy2(GRAPHICS / "screenshot-5-pick.png", artifacts / "nearby_store_screenshot_pick.png")
        shutil.copy2(GRAPHICS / "promo-small-440x280.png", artifacts / "nearby_store_promo_small.png")
        shutil.copy2(GRAPHICS / "promo-marquee-1400x560.png", artifacts / "nearby_store_promo_marquee.png")


def main() -> None:
    GRAPHICS.mkdir(parents=True, exist_ok=True)
    store_icon()
    promo((440, 280), GRAPHICS / "promo-small-440x280.png", 132)
    promo((1400, 560), GRAPHICS / "promo-marquee-1400x560.png", 280)
    captions = {
        "eat.png": ("screenshot-1-eat.png", "Let's eat", EAT),
        "destinations.png": ("screenshot-2-destinations.png", "Pick a destination", MARIGOLD),
        "hangout.png": ("screenshot-3-hangout.png", "Who's around?", HANGOUT),
        "saved.png": ("screenshot-4-saved.png", "Your plans", MARIGOLD),
        "pick.png": ("screenshot-5-pick.png", "Can't decide?", PLAY),
    }
    for source, (dest, headline, accent) in captions.items():
        capture = SHOTS / source
        if capture.exists():
            compose_screenshot(capture, headline, GRAPHICS / dest, accent)
    kit_zip()
    print("wrote store graphics and kit")


if __name__ == "__main__":
    main()
