#!/usr/bin/env node
/** Bundle Nearby's verified place files into the Chrome extension and zip it. */

import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const EXT = join(ROOT, "extension");
const DATA = join(ROOT, "src/data/nepal");
const DIST = join(EXT, "dist");
const ZIP_NAME = "nearby-chrome-extension.zip";
const ARTIFACTS = "/opt/cursor/artifacts";

const BUCKETS = [
  {
    id: "eat",
    label: "Eat",
    noun: ["spot to eat", "spots to eat"],
    empty: "Nothing cooking here. Try another craving.",
    filters: [
      { id: "coffee", label: "Coffee" },
      { id: "momo", label: "Momo" },
      { id: "local", label: "Local flavours" },
      { id: "thakali", label: "Thakali" },
      { id: "food", label: "Everything else" },
    ],
  },
  {
    id: "hangout",
    label: "Hang out",
    noun: ["place to hang", "places to hang"],
    empty: "Quiet over here. Switch the vibe.",
    filters: [
      { id: "live", label: "Live music" },
      { id: "bar", label: "Bars" },
      { id: "club", label: "Dance floors" },
      { id: "park", label: "Parks & squares" },
      { id: "sunset", label: "Sunset spots" },
    ],
  },
  {
    id: "live",
    label: "Live",
    noun: ["place to live", "places to live"],
    empty: "No keys here yet. Try another kind of home.",
    filters: [
      { id: "area", label: "Neighbourhoods" },
      { id: "hostel", label: "Hostels" },
      { id: "coliving", label: "Coliving" },
      { id: "apartment", label: "Apartments" },
      { id: "guesthouse", label: "Guesthouses" },
      { id: "hotel", label: "Hotels" },
    ],
  },
  {
    id: "play",
    label: "Play",
    noun: ["fun thing to do", "fun things to do"],
    empty: "Nothing to play with here. Pick another kind of fun.",
    filters: [
      { id: "adrenaline", label: "Adrenaline" },
      { id: "splash", label: "Splash" },
      { id: "games", label: "Games & rides" },
      { id: "screen", label: "Movies & stage" },
      { id: "wonder", label: "Museums & wonders" },
    ],
  },
];

const CITIES = [
  { id: "kathmandu", label: "Kathmandu" },
  { id: "pokhara", label: "Pokhara" },
  { id: "chitwan", label: "Chitwan & Sauraha" },
  { id: "lumbini", label: "Lumbini" },
  { id: "bandipur", label: "Bandipur" },
  { id: "biratnagar", label: "Biratnagar" },
  { id: "mustang", label: "Mustang" },
  { id: "janakpur", label: "Janakpur" },
  { id: "butwal", label: "Butwal" },
  { id: "dharan", label: "Dharan & Bhedetar" },
  { id: "ilam", label: "Ilam & Kanyam" },
  { id: "nagarkot", label: "Nagarkot" },
  { id: "dhulikhel", label: "Dhulikhel" },
  { id: "bhairahawa", label: "Bhairahawa" },
  { id: "bardiya", label: "Bardiya" },
  { id: "everest", label: "Everest & Namche" },
  { id: "annapurna", label: "Annapurna & Manang" },
  { id: "gorkha", label: "Gorkha" },
  { id: "hetauda", label: "Hetauda & Daman" },
  { id: "tansen", label: "Tansen" },
  { id: "dang", label: "Dang" },
  { id: "nepalgunj", label: "Nepalgunj" },
  { id: "birgunj", label: "Birgunj" },
  { id: "itahari", label: "Itahari" },
  { id: "jhapa", label: "Jhapa & Birtamod" },
  { id: "surkhet", label: "Surkhet" },
  { id: "dhangadhi", label: "Dhangadhi" },
  { id: "dolakha", label: "Dolakha & Kalinchowk" },
  { id: "rara", label: "Rara & Jumla" },
];

const CITY_IDS = new Set(CITIES.map((city) => city.id));

function text(value) {
  if (typeof value !== "string") return null;
  const clean = value.trim();
  return !clean || /^[—–-]$/.test(clean) ? null : clean;
}

function list(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];
}

function cityOf(row) {
  const destination = String(row.destination ?? "");
  if (CITY_IDS.has(destination)) return destination;
  const city = String(row.city ?? "");
  const town = String(row.town ?? "");
  if (CITY_IDS.has(city)) return city;
  if (city === "Pokhara" || town === "Pokhara") return "pokhara";
  if (city === "Kathmandu Valley" || city === "Kathmandu") return "kathmandu";
  throw new Error(`Unknown destination for ${row.id}: ${row.destination ?? row.city}`);
}

const EAT_ORDER = ["momo", "thakali", "local", "coffee", "food"];

function eatKinds(row) {
  const kinds = new Set(list(row.category));
  if (/mo:?\s?mo/.test(`${row.name} ${row.known_for ?? ""}`.toLowerCase())) kinds.add("momo");
  return EAT_ORDER.filter((kind) => kinds.has(kind));
}

function toSpot(bucket, row, extra = {}) {
  return {
    id: String(row.id),
    bucket,
    name: String(row.name),
    kinds: list(row.kinds),
    city: cityOf(row),
    area: text(row.area),
    lat: Number(row.lat),
    lng: Number(row.lng),
    approx: row.approx === true,
    hours: text(row.hours),
    website: text(row.website),
    line: text(row.line),
    knownFor: null,
    perks: list(row.perks),
    mapsUrl: text(row.google_maps_url),
    ...extra,
  };
}

function loadJson(name) {
  return JSON.parse(readFileSync(join(DATA, name), "utf8"));
}

function catalog() {
  const eat = loadJson("cafes-food.json").map((row) =>
    toSpot("eat", row, {
      kinds: eatKinds(row),
      area: text(row.area) ?? text(row.town),
      hours: text(row.opening_hours),
      line: text(row.description),
      knownFor: text(row.known_for),
    }),
  );
  const hangout = loadJson("places-hangout.json").places.map((row) => toSpot("hangout", row));
  const live = loadJson("places-live.json").places.map((row) => toSpot("live", row));
  const play = loadJson("places-play.json").places.map((row) => toSpot("play", row));
  const spots = [...eat, ...hangout, ...live, ...play];
  const ids = new Set();
  for (const spot of spots) {
    if (!spot.id || !spot.name || !Number.isFinite(spot.lat) || !Number.isFinite(spot.lng) || spot.kinds.length === 0) {
      throw new Error(`Incomplete place: ${spot.id || spot.name}`);
    }
    if (ids.has(spot.id)) throw new Error(`Duplicate place id: ${spot.id}`);
    ids.add(spot.id);
  }
  return {
    source: "src/data/nepal",
    buckets: BUCKETS,
    cities: CITIES,
    spots,
  };
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", ...options });
  if (result.status !== 0) throw new Error(`${command} ${args.join(" ")} failed`);
}

function zipUnpacked() {
  mkdirSync(DIST, { recursive: true });
  const zipPath = join(DIST, ZIP_NAME);
  rmSync(zipPath, { force: true });
  const files = [
    "manifest.json",
    "background.js",
    "popup.html",
    "popup.css",
    "popup.js",
    "theme.js",
    "flyers.js",
    "sound.js",
    "icon.svg",
    "icons/icon-16.png",
    "icons/icon-32.png",
    "icons/icon-48.png",
    "icons/icon-128.png",
    "data/places.json",
    "fonts/BagelFatOne-Regular.ttf",
    "fonts/Figtree-Variable.ttf",
    "fonts/OFL-BagelFatOne.txt",
    "fonts/OFL-Figtree.txt",
  ];
  run("zip", ["-X", "-q", zipPath, ...files], { cwd: EXT });
  if (existsSync(ARTIFACTS)) {
    copyFileSync(zipPath, join(ARTIFACTS, ZIP_NAME));
  }
  return zipPath;
}

function main() {
  mkdirSync(join(EXT, "data"), { recursive: true });
  mkdirSync(join(EXT, "icons"), { recursive: true });
  const data = catalog();
  writeFileSync(join(EXT, "data/places.json"), `${JSON.stringify(data)}\n`);
  console.log(`bundled ${data.spots.length} places`);
  run("python3", [join(EXT, "make_icons.py")]);
  const zipPath = zipUnpacked();
  console.log(`wrote ${zipPath}`);
}

main();
