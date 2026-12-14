import { groupForPoint, type GroupCity, type NearbyGroup } from "@/lib/community/groups";
import type { PlaceScore } from "@/lib/community/logic";
import { cityForPlace, foodPlaces, type FoodPlace } from "@/lib/nepal/food";

export type BestListId = "momo" | "coffee" | "thakali" | "newari" | "hangout";

export type BestList = {
  id: BestListId;
  title: string;
  /** Short label for the chip. */
  short: string;
  blurb: string;
  /** Places that can appear in this list at all. Hangouts come only from review tags. */
  candidate: (place: FoodPlace) => boolean;
};

function text(place: FoodPlace): string {
  return `${place.name} ${place.known_for ?? ""} ${place.description ?? ""}`.toLowerCase();
}

export const BEST_LISTS: BestList[] = [
  {
    id: "momo",
    title: "Best momo",
    short: "Momo",
    blurb: "Steamed, fried, jhol or kothey. Ranked by people who ate there.",
    candidate: (place) => /mo:?\s?mo/.test(text(place)),
  },
  {
    id: "coffee",
    title: "Best coffee",
    short: "Coffee",
    blurb: "Cafés and roasters, ranked by reviews.",
    candidate: (place) => place.category.includes("coffee"),
  },
  {
    id: "thakali",
    title: "Best Thakali",
    short: "Thakali",
    blurb: "Dal bhat sets worth crossing town for.",
    candidate: (place) => place.category.includes("thakali") || /thakali/.test(text(place)),
  },
  {
    id: "newari",
    title: "Best Newari",
    short: "Newari",
    blurb: "Bara, chatamari, chhoila, samay baji and juju dhau.",
    candidate: (place) => /newa|newari|chhoila|chatamari|\bbara\b|samay baji|juju dhau|yomari/.test(text(place)),
  },
  {
    id: "hangout",
    title: "Best places to hang out",
    short: "Hangouts",
    blurb: "Places people marked as good to hang out in their reviews.",
    candidate: () => true,
  },
];

export function bestList(id: string | null | undefined): BestList {
  return BEST_LISTS.find((list) => list.id === id) ?? BEST_LISTS[0];
}

export type RankedPlace = {
  place: FoodPlace;
  group: NearbyGroup;
  score: PlaceScore | null;
  rank: number | null;
};

export function placeGroup(place: FoodPlace): NearbyGroup {
  return groupForPoint(place.lat, place.lng, cityForPlace(place));
}

/**
 * Rated places first, best first. Places with no reviews follow in name order
 * with no rank, so the list never invents a winner.
 */
export function rankList(
  list: BestList,
  city: GroupCity,
  scores: Map<string, PlaceScore>,
): { ranked: RankedPlace[]; unrated: RankedPlace[] } {
  const pool = foodPlaces.filter((place) => cityForPlace(place) === city && list.candidate(place));
  const rows = pool.map((place) => ({ place, group: placeGroup(place), score: scores.get(place.id) ?? null }));
  const rated = rows
    .filter((row) => (list.id === "hangout" ? (row.score?.hangout ?? 0) > 0 : (row.score?.count ?? 0) > 0))
    .sort((a, b) => {
      if (list.id === "hangout") {
        const tags = (b.score?.hangout ?? 0) - (a.score?.hangout ?? 0);
        if (tags) return tags;
      }
      return (
        (b.score?.ranked ?? 0) - (a.score?.ranked ?? 0) ||
        (b.score?.count ?? 0) - (a.score?.count ?? 0) ||
        a.place.name.localeCompare(b.place.name)
      );
    })
    .map((row, index) => ({ ...row, rank: index + 1 }));
  const ratedIds = new Set(rated.map((row) => row.place.id));
  const unrated =
    list.id === "hangout"
      ? []
      : rows
          .filter((row) => !ratedIds.has(row.place.id))
          .sort((a, b) => a.place.name.localeCompare(b.place.name))
          .map((row) => ({ ...row, rank: null }));
  return { ranked: rated, unrated };
}

export function placeById(id: string | null | undefined): FoodPlace | null {
  if (!id) return null;
  return foodPlaces.find((place) => place.id === id) ?? null;
}

/** Simple name search for linking a post to a place. */
export function searchPlaces(query: string, limit = 6): FoodPlace[] {
  const needle = query.trim().toLowerCase();
  if (needle.length < 2) return [];
  const starts: FoodPlace[] = [];
  const contains: FoodPlace[] = [];
  for (const place of foodPlaces) {
    const name = place.name.toLowerCase();
    if (name.startsWith(needle)) starts.push(place);
    else if (name.includes(needle) || (place.area ?? "").toLowerCase().includes(needle)) contains.push(place);
  }
  return [...starts, ...contains].slice(0, limit);
}
