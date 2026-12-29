# Nearby Chrome extension

A Manifest V3 popup for the Nearby going-out guide. It uses the same verified place files as the web app: Eat, Hang out, Live, and Play in Kathmandu, Pokhara and towns across the country.

The unpacked folder is `extension/`. After a data refresh, run the build so `data/places.json` and the zip stay in sync with `src/data/nepal/`.

## Load unpacked in Chrome

1. From the repo root, refresh the bundled places and icons:

   ```bash
   npm run build:extension
   ```

   You can skip this if `extension/data/places.json` and `extension/icons/` are already present.

2. Open Chrome and go to `chrome://extensions`.
3. Turn on **Developer mode** in the top right.
4. Click **Load unpacked**.
5. Choose the `extension` folder in this repo (the folder that contains `manifest.json`).
6. Pin Nearby from the puzzle-piece menu, then click the marigold icon.

The popup can search, switch buckets and destinations, save hearts, pick a random spot, and open Google Maps or the full guide at [https://nirajbhusal.github.io/nearby/](https://nirajbhusal.github.io/nearby/). Privacy details are at [https://nirajbhusal.github.io/nearby/privacy/](https://nirajbhusal.github.io/nearby/privacy/).

Store listing copy, graphics, and the submission checklist live in [`store/`](store/).

Saved spots and the last city stay in `chrome.storage.local` on this browser.

## Package for the Chrome Web Store

1. Build a clean zip:

   ```bash
   npm run build:extension
   ```

   This writes `extension/dist/nearby-chrome-extension.zip`. The zip contains only the files Chrome needs to run the extension.

2. Open the [Chrome Developer Dashboard](https://chrome.google.com/webstore/devconsole).
3. Create a new item and upload `nearby-chrome-extension.zip`.
4. Fill in the store listing:
   - Name: Nearby
   - Summary: Go where it's happening — Eat, Hang out, Live & Play
   - Category: Travel or Lifestyle
5. Upload screenshots of the popup, then submit for review.

Do not zip the whole repo, and do not include `build.mjs`, `make_icons.py`, or `dist/` inside the store zip. `npm run build:extension` already packs the right files.

## Permissions

- `storage` keeps saved spots and the last city on this device.

The extension does not ask for location, tabs, or host access. City is a picker, and Maps / Nearby links open in a normal browser tab.
