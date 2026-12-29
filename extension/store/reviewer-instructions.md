# Reviewer test instructions

The extension is a toolbar popup. It does not need a login, payment, or special hardware.

1. Install the uploaded package.
2. Click the Nearby icon. The popup should open on Eat, with a destination row, search, and a list of places.
3. Switch Hang out, Live, Play, and Saved. Each tab should update the heading and list.
4. Scroll the destination chips and pick another destination. The count and list should change. Empty destinations show an empty state rather than invented places.
5. Type `momo` in search. The Eat list should narrow.
6. Tap a category chip such as Coffee. The list should filter.
7. Tap the heart on a place, then open Saved. The same place should appear.
8. Tap Can't decide? A pick banner should appear above the list.
9. Open in Google Maps and Open on Nearby should open the matching place. Nearby links use `https://nirajbhusal.github.io/nearby/{bucket}/?city={destination}&id={placeId}`.
10. Toggle appearance and sounds. Reload the popup; those choices should stick.
11. Open Privacy in the footer. It should load `https://nirajbhusal.github.io/nearby/privacy/`.

The place list is packaged with the extension. No remote code is loaded.
