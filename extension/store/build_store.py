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
    flower = Image.open(ICON_SRC).convert("RGBA").resize((mark, mark), Image.Resampling.LANCZOS)
    title_size = 52 if size[0] < 800 else 96
    title = font(FONT_DISPLAY, title_size)
    title_w = draw.textlength("nearby", font=title)
    gap = 22 if size[0] < 800 else 36
    block_w = mark + gap + title_w
    x = (size[0] - block_w) / 2
    y = (size[1] - mark) / 2 - (18 if size[0] > 800 else 10)
    image.paste(flower, (round(x), round(y)), flower)
    text_x = x + mark + gap
    draw.text((text_x, y + mark * 0.16), "nearby", font=title, fill=INK)
    if size[0] > 800:
        sub = font(FONT_BODY, 32)
        draw.text((text_x + 4, y + mark * 0.62), "Go where it's happening", font=sub, fill=INK)
    chips = [EAT, HANGOUT, LIVE, PLAY]
    chip_w, chip_h, chip_gap = (36, 14, 10) if size[0] < 800 else (52, 18, 14)
    chips_w = len(chips) * chip_w + (len(chips) - 1) * chip_gap
    chip_x = (size[0] - chips_w) / 2
    chip_y = size[1] - (36 if size[0] < 800 else 56)
    for color in chips:
        draw.rounded_rectangle((chip_x, chip_y, chip_x + chip_w, chip_y + chip_h), radius=chip_h / 2, fill=color)
        chip_x += chip_w + chip_gap
    image.save(path, "PNG")


def compose_screenshot(capture: Path, caption: str, dest: Path) -> None:
    canvas = Image.new("RGB", (1280, 800), PAPER)
    draw = ImageDraw.Draw(canvas)
    popup = Image.open(capture).convert("RGB")
    scale = 680 / popup.height
    popup = popup.resize((round(popup.width * scale), 680), Image.Resampling.LANCZOS)
    px = 1280 - popup.width - 72
    py = (800 - popup.height) // 2
    shadow = Image.new("RGB", (popup.width + 16, popup.height + 16), (232, 220, 206))
    canvas.paste(shadow, (px - 4, py + 8))
    canvas.paste(popup, (px, py))
    mark = Image.open(ICON_SRC).convert("RGBA").resize((88, 88), Image.Resampling.LANCZOS)
    canvas.paste(mark, (72, 88), mark)
    draw.text((72, 196), "nearby", font=font(FONT_DISPLAY, 64), fill=INK)
    # Wrap caption
    words = caption.split()
    lines: list[str] = []
    current = ""
    body = font(FONT_BODY, 32)
    for word in words:
        trial = f"{current} {word}".strip()
        if draw.textlength(trial, font=body) < 520:
            current = trial
        else:
            lines.append(current)
            current = word
    if current:
        lines.append(current)
    y = 290
    for line in lines:
        draw.text((72, y), line, font=body, fill=SOFT)
        y += 44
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
        "eat.png": ("screenshot-1-eat.png", "Find somewhere to eat, then open it on Nearby."),
        "destinations.png": ("screenshot-2-destinations.png", "Scroll destinations and keep the list in that place."),
        "hangout.png": ("screenshot-3-hangout.png", "Hangouts, filtered by the kind of evening you want."),
        "saved.png": ("screenshot-4-saved.png", "Save a place on this browser and find it in Saved."),
        "pick.png": ("screenshot-5-pick.png", "Can't decide? Nearby picks one place from the list."),
    }
    for source, (dest, caption) in captions.items():
        capture = SHOTS / source
        if capture.exists():
            compose_screenshot(capture, caption, GRAPHICS / dest)
    kit_zip()
    print("wrote store graphics and kit")


if __name__ == "__main__":
    main()
