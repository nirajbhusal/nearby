import eatJson from "@/data/nepal/cafes-food.json";
import hangoutJson from "@/data/nepal/places-hangout.json";
import liveJson from "@/data/nepal/places-live.json";
import playJson from "@/data/nepal/places-play.json";
import { haversineKm } from "@/lib/geo";
import { BUCKETS, CITIES, bucketInfo, cityInfo, isCityId } from "@/lib/spots/buckets";
import type { Bucket, CityId, ExplorerCity, NearSpot, Spot } from "@/lib/spots/types";

type Row = Record<string, unknown>;

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const clean = value.trim();
  return !clean || /^[—–-]$/.test(clean) ? null : clean;
}

function list(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

/** Map a data-file city or destination onto a CityId. Never guess Kathmandu. */
function cityOf(row: Row): CityId {
  const destination = text(row.destination);
  if (destination && isCityId(destination)) return destination;
  const city = text(row.city);
  if (city && isCityId(city)) return city;
  if (city === "Pokhara" || text(row.town) === "Pokhara") return "pokhara";
  if (city === "Kathmandu Valley" || city === "Kathmandu") return "kathmandu";
  throw new Error(`Unknown destination for ${String(row.id)}: ${String(row.destination ?? row.city)}`);
}

function toSpot(bucket: Bucket, row: Row, extra: Partial<Spot> = {}): Spot {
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
    instagram: text(row.instagram),
    phone: text(row.phone),
    line: text(row.line),
    knownFor: null,
    perks: list(row.perks),
    price: text(row.price),
    priceAsOf: text(row.price_as_of),
    ...extra,
  };
}

const EAT_ORDER = ["momo", "thakali", "local", "coffee", "food"];

/** Most telling first: a Thakali kitchen reads as Thakali before it reads as food. */
function eatKinds(row: Row): string[] {
  const kinds = new Set(list(row.category));
  if (/mo:?\s?mo/.test(`${row.name} ${row.known_for ?? ""}`.toLowerCase())) kinds.add("momo");
  return EAT_ORDER.filter((kind) => kinds.has(kind));
}

const eat = (eatJson as Row[]).map((row) =>
  toSpot("eat", row, {
    kinds: eatKinds(row),
    area: text(row.area) ?? text(row.town),
    hours: text(row.opening_hours),
    line: text(row.description),
    knownFor: text(row.known_for),
  }),
);

export const SPOTS: Spot[] = [
  ...eat,
  ...(hangoutJson.places as Row[]).map((row) => toSpot("hangout", row)),
  ...(liveJson.places as Row[]).map((row) => toSpot("live", row)),
  ...(playJson.places as Row[]).map((row) => toSpot("play", row)),
];

const BY_ID = new Map(SPOTS.map((spot) => [spot.id, spot]));

export function spotById(id: string | null | undefined): Spot | null {
  return id ? (BY_ID.get(id) ?? null) : null;
}

export function spotsInBucket(bucket: Bucket): Spot[] {
  return SPOTS.filter((spot) => spot.bucket === bucket);
}

export function kindLabels(spot: Spot): string[] {
  const { filters } = bucketInfo(spot.bucket);
  const labels = spot.kinds.flatMap((kind) => filters.filter((filter) => filter.id === kind));
  // "Everything else" only makes sense as a chip on the filter row.
  return labels.filter((filter) => filter.id !== "food").map((filter) => filter.label);
}

function matches(spot: Spot, filter: string): boolean {
  if (filter === "all") return true;
  if (spot.bucket === "eat" && filter === "food") return !spot.kinds.some((kind) => kind !== "food");
  return spot.kinds.includes(filter);
}

/** Closest first. Pass `"all"` to list every destination. */
export function spotsNear(bucket: Bucket, city: ExplorerCity, origin: { lat: number; lng: number }, filter = "all"): NearSpot[] {
  return SPOTS.filter((spot) => spot.bucket === bucket && (city === "all" || spot.city === city) && matches(spot, filter))
    .map((spot) => ({ ...spot, distanceKm: haversineKm(origin.lat, origin.lng, spot.lat, spot.lng) }))
    .sort((a, b) => a.distanceKm - b.distanceKm || a.name.localeCompare(b.name));
}

export function nearestCity(lat: number, lng: number): CityId {
  return [...CITIES].sort((a, b) => haversineKm(lat, lng, a.lat, a.lng) - haversineKm(lat, lng, b.lat, b.lng))[0].id;
}

/** Kilometres from the middle of the closest destination, to tell when someone is far from every one of them. */
export function kmToNearestCity(lat: number, lng: number): number {
  return Math.min(...CITIES.map((city) => haversineKm(lat, lng, city.lat, city.lng)));
}

/** Some destinations cover a whole valley or district, so the next stop also has to be within reach. */
const NEXT_STOP_KM = 12;

function nextStops(bucket: Bucket, city: CityId, from: { lat: number; lng: number }): Spot[] {
  return spotsNear(bucket, city, from).filter((spot) => spot.distanceKm <= NEXT_STOP_KM);
}

/** Hangouts close to this stop that also have something to play close by. */
function planHangouts(city: CityId, from: Spot): Spot[] {
  return nextStops("hangout", city, from).filter((spot) => nextStops("play", city, spot).length > 0);
}

function planStarts(city: CityId): Spot[] {
  return SPOTS.filter((spot) => spot.bucket === "eat" && spot.city === city && planHangouts(city, spot).length > 0);
}

/** Destinations that can fill a three-stop plan: eat, hang out, then play. */
export function canDealPlan(city: CityId): boolean {
  return planStarts(city).length > 0;
}

export const PLAN_CITIES = CITIES.filter((city) => canDealPlan(city.id));

export type SpotHit = { spot: Spot; labels: string[] };

const SYNONYMS: Record<string, string> = {
  cafe: "coffee",
  cafes: "coffee",
  café: "coffee",
  momos: "momo",
  music: "live music",
  gig: "live music",
  gigs: "live music",
  party: "dance floors",
  club: "dance floors",
  clubs: "dance floors",
  dance: "dance floors",
  drinks: "bars",
  beer: "bars",
  pub: "bars",
  sunset: "sunset spots",
  view: "sunset spots",
  views: "sunset spots",
  movie: "movies",
  film: "movies",
  cinema: "movies",
  hostel: "hostels",
  apartment: "apartments",
  flat: "apartments",
  swim: "splash",
  pool: "splash",
  climb: "climb",
  museum: "museums",
};

const FILLER = new Set(["in", "at", "the", "a", "an", "for", "to", "near", "me", "nearby", "best", "good", "places", "place", "spot", "spots", "of", "some"]);

function fold(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** Plain-words search over every bucket. Each word has to land somewhere on the place. */
export function searchSpots(query: string, limit = 24): Spot[] {
  const words = fold(query)
    .split(/[^a-z0-9.']+/)
    .filter((word) => word.length > 1 && !FILLER.has(word));
  if (words.length === 0) return [];
  const scored: { spot: Spot; score: number }[] = [];
  for (const spot of SPOTS) {
    const name = fold(spot.name);
    const place = fold(`${spot.area ?? ""} ${spot.city} ${cityInfo(spot.city).label}`);
    const about = fold(`${kindLabels(spot).join(" ")} ${spot.knownFor ?? ""} ${spot.perks.join(" ")} ${spot.line ?? ""} ${bucketInfo(spot.bucket).label}`);
    let score = 0;
    for (const word of words) {
      const alias = SYNONYMS[word];
      if (name.startsWith(word)) score += 6;
      else if (name.includes(word)) score += 4;
      else if (place.includes(word)) score += 2;
      else if (about.includes(word) || (alias && about.includes(alias))) score += 2;
      else {
        score = 0;
        break;
      }
    }
    if (score > 0) scored.push({ spot, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.spot.name.localeCompare(b.spot.name))
    .slice(0, limit)
    .map((row) => row.spot);
}

export const BUCKET_COUNTS: Record<Bucket, number> = Object.fromEntries(
  BUCKETS.map((bucket) => [bucket.id, spotsInBucket(bucket.id).length]),
) as Record<Bucket, number>;

/**
 * A three-stop plan: eat, then hang out, then play, each stop close to the one
 * before it. `pick` returns a number from 0 up to 1, so tests can fix it.
 */
export function dealPlan(city: CityId, pick: () => number): Spot[] {
  const choose = (pool: Spot[]) => pool[Math.min(pool.length - 1, Math.floor(pick() * pool.length))];
  const eat = choose(planStarts(city));
  const hangout = choose(planHangouts(city, eat).slice(0, 8));
  const play = choose(nextStops("play", city, hangout).slice(0, 8));
  return [eat, hangout, play];
}
