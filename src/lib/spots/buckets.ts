import type { Bucket, CityId } from "@/lib/spots/types";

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
    description: "Momo, coffee, Thakali and Newari feasts near you in Kathmandu and Pokhara. Come hungry.",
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
    description: "Live music, bars, rooftops, parks and sunset spots near you in Kathmandu and Pokhara.",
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
    description: "Neighbourhoods, hostels and homes with good company near you in Kathmandu and Pokhara.",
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
    description: "Paragliding, climbing, water parks, movies, museums and festivals near you in Kathmandu and Pokhara.",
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
];

export function isBucket(value: unknown): value is Bucket {
  return typeof value === "string" && (BUCKET_IDS as string[]).includes(value);
}

export function bucketInfo(id: Bucket): BucketInfo {
  return BUCKETS.find((bucket) => bucket.id === id) ?? BUCKETS[0];
}

export function cityInfo(id: CityId) {
  return CITIES.find((city) => city.id === id) ?? CITIES[0];
}

export function countNoun(info: BucketInfo, count: number): string {
  return `${count} ${count === 1 ? info.noun[0] : info.noun[1]}`;
}
