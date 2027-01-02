import type { Bucket, CityId, ExplorerCity } from "@/lib/spots/types";

export type BucketFilter = { id: string; label: string };

export type BucketInfo = {
  id: Bucket;
  href: string;
  /** Tab and sidebar label. */
  label: string;
  /** Page title and share title. */
  title: string;
  /** Big line at the top of the list. */
  shout: string;
  /** Poster line on the home tile. */
  tile: string;
  description: string;
  noun: [one: string, many: string];
  filters: BucketFilter[];
  empty: string;
};

export const BUCKETS: BucketInfo[] = [
  {
    id: "eat",
    href: "/eat",
    label: "Eat",
    title: "Places to eat",
    shout: "Let's eat",
    tile: "Momo o'clock is any time.",
    description: "Momo, coffee, Thakali and Newari feasts near you, from the valley to the hills and the plains. Come hungry.",
    noun: ["spot to eat", "spots to eat"],
    filters: [
      { id: "coffee", label: "Coffee" },
      { id: "momo", label: "Momo" },
      { id: "local", label: "Local flavours" },
      { id: "thakali", label: "Thakali" },
      { id: "food", label: "Everything else" },
    ],
    empty: "Nothing cooking here. Try another craving.",
  },
  {
    id: "hangout",
    href: "/hangout",
    label: "Hang out",
    title: "Places to hang out",
    shout: "Who's around?",
    tile: "Rooftops, gigs, sunsets, repeat.",
    description: "Live music, bars, rooftops, parks and sunset spots near you, wherever the evening is going.",
    noun: ["place to hang", "places to hang"],
    filters: [
      { id: "live", label: "Live music" },
      { id: "bar", label: "Bars" },
      { id: "club", label: "Dance floors" },
      { id: "park", label: "Parks & squares" },
      { id: "sunset", label: "Sunset spots" },
    ],
    empty: "Quiet over here. Switch the vibe.",
  },
  {
    id: "live",
    href: "/live",
    label: "Live",
    title: "Places to live",
    shout: "Find your people",
    tile: "Pick a neighbourhood with a pulse.",
    description: "Neighbourhoods, hostels and homes with good company near you, in cities and hill towns alike.",
    noun: ["place to live", "places to live"],
    filters: [
      { id: "area", label: "Neighbourhoods" },
      { id: "hostel", label: "Hostels" },
      { id: "coliving", label: "Coliving" },
      { id: "apartment", label: "Apartments" },
      { id: "guesthouse", label: "Guesthouses" },
      { id: "hotel", label: "Hotels" },
    ],
    empty: "No keys here yet. Try another kind of home.",
  },
  {
    id: "play",
    href: "/play",
    label: "Play",
    title: "Fun activities",
    shout: "Do something fun",
    tile: "Climb it, paddle it, jump off it.",
    description: "Paragliding, climbing, water parks, movies, museums and festivals near you, from lakeside towns to jungle trails.",
    noun: ["fun thing to do", "fun things to do"],
    filters: [
      { id: "adrenaline", label: "Adrenaline" },
      { id: "splash", label: "Splash" },
      { id: "games", label: "Games & rides" },
      { id: "screen", label: "Movies & stage" },
      { id: "wonder", label: "Museums & wonders" },
    ],
    empty: "Nothing to play with here. Pick another kind of fun.",
  },
];

export const BUCKET_IDS: Bucket[] = BUCKETS.map((bucket) => bucket.id);

export const CITIES: { id: CityId; label: string; lat: number; lng: number }[] = [
  { id: "kathmandu", label: "Kathmandu", lat: 27.7061, lng: 85.3148 },
  { id: "pokhara", label: "Pokhara", lat: 28.2096, lng: 83.9556 },
  { id: "chitwan", label: "Chitwan & Sauraha", lat: 27.5785, lng: 84.4945 },
  { id: "lumbini", label: "Lumbini", lat: 27.47, lng: 83.28 },
  { id: "bandipur", label: "Bandipur", lat: 27.9378, lng: 84.4063 },
  { id: "biratnagar", label: "Biratnagar", lat: 26.46, lng: 87.279 },
  { id: "mustang", label: "Mustang", lat: 28.7838, lng: 83.7305 },
  { id: "janakpur", label: "Janakpur", lat: 26.7304, lng: 85.9257 },
  { id: "butwal", label: "Butwal", lat: 27.69, lng: 83.465 },
  { id: "dharan", label: "Dharan & Bhedetar", lat: 26.812, lng: 87.284 },
  { id: "ilam", label: "Ilam & Kanyam", lat: 26.909, lng: 87.926 },
  { id: "nagarkot", label: "Nagarkot", lat: 27.7185, lng: 85.5197 },
  { id: "dhulikhel", label: "Dhulikhel", lat: 27.6207, lng: 85.5528 },
  { id: "bhairahawa", label: "Bhairahawa", lat: 27.506, lng: 83.453 },
  { id: "bardiya", label: "Bardiya", lat: 28.4499, lng: 81.2433 },
  { id: "everest", label: "Everest & Namche", lat: 27.8042, lng: 86.7098 },
  { id: "annapurna", label: "Annapurna & Manang", lat: 28.3769, lng: 83.8078 },
  { id: "gorkha", label: "Gorkha", lat: 27.996, lng: 84.6251 },
  { id: "hetauda", label: "Hetauda & Daman", lat: 27.4231, lng: 85.0335 },
  { id: "tansen", label: "Tansen", lat: 27.8685, lng: 83.5456 },
  { id: "dang", label: "Dang", lat: 28.0399, lng: 82.4852 },
  { id: "nepalgunj", label: "Nepalgunj", lat: 28.0593, lng: 81.6258 },
  { id: "birgunj", label: "Birgunj", lat: 27.0135, lng: 84.8764 },
  { id: "itahari", label: "Itahari", lat: 26.6631, lng: 87.2773 },
  { id: "jhapa", label: "Jhapa & Birtamod", lat: 26.6432, lng: 87.9908 },
  { id: "surkhet", label: "Surkhet", lat: 28.5974, lng: 81.6204 },
  { id: "dhangadhi", label: "Dhangadhi", lat: 28.7038, lng: 80.5819 },
  { id: "dolakha", label: "Dolakha & Kalinchowk", lat: 27.6695, lng: 86.0401 },
  { id: "rara", label: "Rara & Jumla", lat: 29.5293, lng: 82.0926 },
];

export const CITY_IDS: CityId[] = CITIES.map((city) => city.id);

/** Map centre used when the explorer is showing every destination. */
export const ALL_DESTINATIONS = { id: "all" as const, label: "All", lat: 28.2, lng: 84.1 };

export function isCityId(value: unknown): value is CityId {
  return typeof value === "string" && (CITY_IDS as string[]).includes(value);
}

export function isExplorerCity(value: unknown): value is ExplorerCity {
  return value === "all" || isCityId(value);
}

export function isBucket(value: unknown): value is Bucket {
  return typeof value === "string" && (BUCKET_IDS as string[]).includes(value);
}

export function bucketInfo(id: Bucket): BucketInfo {
  return BUCKETS.find((bucket) => bucket.id === id) ?? BUCKETS[0];
}

export function cityInfo(id: ExplorerCity) {
  if (id === "all") return ALL_DESTINATIONS;
  return CITIES.find((city) => city.id === id) ?? CITIES[0];
}

export function countNoun(info: BucketInfo, count: number): string {
  return `${count} ${count === 1 ? info.noun[0] : info.noun[1]}`;
}
