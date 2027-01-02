# Nearby

Go where it's happening. A going-out guide to Kathmandu, Pokhara and towns across the country, sorted into
four buckets:

| Bucket | Page | What's in it |
| --- | --- | --- |
| Eat | `/eat` | Momo, coffee, Thakali, Newari and everything else |
| Hang out | `/hangout` | Live music, bars, dance floors, parks and squares, sunset spots |
| Live | `/live` | Neighbourhoods, hostels, coliving, apartments, guesthouses, hotels |
| Play | `/play` | Adrenaline, splash, games and rides, movies and stage, museums, festivals |

Around them: **On this week** (`/weekly`, what comes round every week, by day), **The buzz** (`/feed`, posts by neighbourhood), **Festivals** (`/festivals`, by month and by town), **Top picks** (`/best`,
ranked by reviews) and **Your plans** (`/profile`, everything you said "I'm in" to).

**Live:** [https://nirajbhusal.github.io/nearby/](https://nirajbhusal.github.io/nearby/)

The public site is a static export on GitHub Pages. Search and filters run in the
browser from JSON in `src/data/nepal/`.

## How to run

```bash
npm install
npm run dev
```

Open [http://localhost:3000/nearby](http://localhost:3000/nearby). The `/nearby`
prefix matches the GitHub Pages project path (`basePath`).

### Static build

```bash
npm run build
```

This writes the site to `out/`. Pushing to `main` runs
[`.github/workflows/pages.yml`](.github/workflows/pages.yml), which uploads `out/`
and deploys it with GitHub Pages.

### Checks

```bash
for check in route-chrome spots weekly community hosted npt-clock; do npx tsx scripts/check-$check.ts; done
npm run build && node scripts/check-shell-html.mjs
```

## How it fits together

- `src/lib/spots/buckets.ts` holds each bucket's names, filters and copy. Start here to change wording.
- `src/lib/spots/data.ts` turns the place files into one `Spot` shape, and does nearest-first lists, search and dealt plans.
- `src/components/spots/SpotExplorer.tsx` is the map and list screen every bucket shares.
- `src/components/spots/glyphs.ts` holds the drawings used on flyers and map pins. They are illustrations, not photos of the venue.
- `src/components/brand/Logo.tsx` is the marigold. `scripts/build-brand-icons.py` draws the same shape into the icons, splash screens and share image, so change both together.

Links from before the four buckets still work: `/food` goes to `/eat`, and `/nomad`
goes to `/live`.

## Data

| File | What it is |
| --- | --- |
| `cafes-food.json` | 219 places to eat, from OpenStreetMap |
| `places-hangout.json`, `places-play.json` | 131 hangouts and 166 fun things to do, hand-picked from OpenStreetMap. The original Kathmandu and Pokhara rows came from `scripts/build-social-places.mjs` |
| `places-live.json` | 34 neighbourhoods and villages and 110 stays. Sources for the original Kathmandu and Pokhara stays are in `nomad-stays.json`. An id ending in an `n` or `w` number is an OpenStreetMap node or way |
| `festivals.json` | Festivals, concerts, fairs and races. Each has a source link, and `certain: false` when the date could still move. `city` is a destination id, `all` for the whole country, or a town we have no places for yet. `also` names more destinations |
| `weekly.json` | Things that come round every week: gigs, markets, open mics, runs. Each has a source link and a `checked` date |
| `province-boundaries.json`, `nepal-outline.geojson` | Country outline and provinces for the map, from the Survey Department of Nepal official map of 18 May 2020, including Lipulekh, Kalapani and Limpiyadhura |

`line` and `description` are our own copy. Keep them to the mood, or to what the
source says. Leave a line out rather than guess.

### Keeping the weekly list fresh

Weekly line-ups change fast, so `weekly.json` ages on purpose. Thirty days after its
`checked` date a listing says "Ask before you go". After 75 days it leaves the site
until someone checks it again.

```bash
npx tsx scripts/check-weekly.ts --due
```

This prints what is due, with the page to open. If the page still says the same, set
`checked` to today. If it doesn't, fix the entry or delete it. To add one, copy an entry,
give it a new `id`, and include it only if its source says it repeats every week. A day in
the title isn't enough. Leave `price` out when the source doesn't give one.

`companies.json`, `ev-*.json`, `events.json`, `learn.json`, `nomad-cities.json`,
`places.json` and `province-index.json` belong to the earlier jobs, charging,
learning and nomad sections. The app no longer reads them.

Credits: © OpenStreetMap contributors (places and map tiles), OpenFreeMap, and
venue websites. Nothing here is field-verified.

## Stack

Next.js App Router (static export) · TypeScript · Tailwind CSS · MapLibre GL /
OpenFreeMap (OpenStreetMap) · optional Supabase for shared accounts
([setup](supabase/README.md)) · optional Prisma and SQLite for local experiments
