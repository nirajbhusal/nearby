import { haversineKm } from "@/lib/geo";
import { cityInfo } from "@/lib/spots/buckets";
import type { CityId } from "@/lib/spots/types";

export type GroupCity = "kathmandu" | "pokhara";

export function isGroupCity(value: unknown): value is GroupCity {
  return value === "kathmandu" || value === "pokhara";
}

export type NearbyGroup = {
  id: string;
  name: string;
  city: CityId;
  /** Short line shown under the name. */
  blurb: string;
  lat: number;
  lng: number;
};

/**
 * Nearby groups are neighbourhoods. A post belongs to one group, and a place is
 * matched to the closest group in its city. Centres are approximate and only
 * used to sort places and people into a neighbourhood.
 */
export const NEARBY_GROUPS: NearbyGroup[] = [
  { id: "thamel", name: "Thamel", city: "kathmandu", blurb: "Thamel, Chhetrapati, Jyatha", lat: 27.7154, lng: 85.3123 },
  { id: "lazimpat", name: "Lazimpat & Durbar Marg", city: "kathmandu", blurb: "Lazimpat, Naxal, Durbar Marg, Kamaladi", lat: 27.7165, lng: 85.3215 },
  { id: "boudha", name: "Boudha", city: "kathmandu", blurb: "Boudha, Chabahil, Jorpati", lat: 27.7215, lng: 85.362 },
  { id: "baneshwor", name: "Baneshwor", city: "kathmandu", blurb: "Baneshwor, Anamnagar, Babar Mahal", lat: 27.693, lng: 85.335 },
  { id: "jhamsikhel", name: "Jhamsikhel & Sanepa", city: "kathmandu", blurb: "Jhamsikhel, Sanepa, Pulchowk", lat: 27.6795, lng: 85.3105 },
  { id: "patan", name: "Patan", city: "kathmandu", blurb: "Patan Durbar Square, Swotha, Mangal Bazaar", lat: 27.6727, lng: 85.325 },
  { id: "bhaktapur", name: "Bhaktapur", city: "kathmandu", blurb: "Old town, Taumadhi, Changunarayan", lat: 27.6722, lng: 85.4279 },
  { id: "kirtipur", name: "Kirtipur", city: "kathmandu", blurb: "Kirtipur and the university side", lat: 27.679, lng: 85.2775 },
  { id: "lakeside", name: "Lakeside", city: "pokhara", blurb: "Lakeside, Khahare, Damside", lat: 28.2096, lng: 83.959 },
  { id: "pokhara-city", name: "Pokhara city", city: "pokhara", blurb: "Mahendrapul, Chipledhunga, New Road", lat: 28.2269, lng: 83.9889 },
];

export const GROUP_CITY_LABEL: Record<GroupCity, string> = {
  kathmandu: "Kathmandu Valley",
  pokhara: "Pokhara",
};

export function groupById(id: string | null | undefined): NearbyGroup | null {
  if (!id) return null;
  return NEARBY_GROUPS.find((group) => group.id === id) ?? null;
}

export function groupsInCity(city: GroupCity): NearbyGroup[] {
  return NEARBY_GROUPS.filter((group) => group.city === city);
}

/** Closest group in the same city. Destinations without neighbourhood groups use the destination itself. */
export function groupForPoint(lat: number, lng: number, city: CityId): NearbyGroup {
  const pool = NEARBY_GROUPS.filter((group) => group.city === city);
  if (pool.length === 0) {
    const info = cityInfo(city);
    return { id: `dest-${city}`, name: info.label, city, blurb: info.label, lat: info.lat, lng: info.lng };
  }
  let best = pool[0];
  let bestKm = Number.POSITIVE_INFINITY;
  for (const group of pool) {
    const km = haversineKm(lat, lng, group.lat, group.lng);
    if (km < bestKm) {
      best = group;
      bestKm = km;
    }
  }
  return best;
}

/** Closest group anywhere, for "use my location". */
export function nearestGroup(lat: number, lng: number): { group: NearbyGroup; km: number } {
  let best = NEARBY_GROUPS[0];
  let bestKm = Number.POSITIVE_INFINITY;
  for (const group of NEARBY_GROUPS) {
    const km = haversineKm(lat, lng, group.lat, group.lng);
    if (km < bestKm) {
      best = group;
      bestKm = km;
    }
  }
  return { group: best, km: bestKm };
}
