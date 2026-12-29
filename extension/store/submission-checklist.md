# Chrome Web Store submission checklist

Complete these in the [Developer Dashboard](https://chrome.google.com/webstore/devconsole). You need a Chrome Web Store developer account. This kit does not submit the item for you.

## Before you start

- [ ] Pay the one-time developer registration fee if the account is new
- [ ] Confirm `https://nirajbhusal.github.io/nearby/privacy/` is live
- [ ] Internal note: no support email is published yet. The live privacy page points to GitHub issues. Add a real email later if you want one on the listing
- [ ] Build the package: `npm run build:extension`
- [ ] Upload `extension/dist/nearby-chrome-extension.zip` or the copy in the store kit

## Store listing tab

- [ ] Language: English
- [ ] Name: Nearby (comes from the manifest)
- [ ] Summary: Find places to eat, hang out, live and play. Search, save spots, and open them on Nearby.
- [ ] Detailed description: paste `extension/store/detailed-description.txt`
- [ ] Category: Lifestyle
- [ ] Store icon: `graphics/store-icon-128.png`
- [ ] Screenshots: all five 1280×800 files, in order
- [ ] Small promo tile: `graphics/promo-small-440x280.png`
- [ ] Marquee promo tile: `graphics/promo-marquee-1400x560.png`
- [ ] Homepage URL: `https://nirajbhusal.github.io/nearby/`
- [ ] Support URL: `https://github.com/nirajbhusal/nearby`
- [ ] Official URL: add and verify `https://nirajbhusal.github.io/nearby/` in Search Console if you want the verified publisher link
- [ ] Mature content: leave off
- [ ] Promo video: leave empty unless you add a real video later

## Privacy practices tab

- [ ] Single purpose: paste from `privacy-practices.md`
- [ ] storage justification: paste from `privacy-practices.md`
- [ ] Remote code: No
- [ ] Data usage: check User activity only
- [ ] Certify the three Limited Use statements
- [ ] Privacy policy URL: `https://nirajbhusal.github.io/nearby/privacy/`

## Distribution tab

- [ ] Visibility: Public, unless you want unlisted first
- [ ] Regions: all regions, or limit if you choose
- [ ] Pricing: free

## Test instructions

- [ ] Paste `reviewer-instructions.md` into the notes for reviewers if the dashboard asks for test instructions
- [ ] No username or password is required

## After submit

- [ ] Watch the review email on the developer account
- [ ] If the listing is rejected, fix the named issue and upload a new zip with a higher version
