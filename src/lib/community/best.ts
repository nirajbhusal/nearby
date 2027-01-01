import { groupForPoint, type NearbyGroup } from "@/lib/community/groups";
import type { CityId } from "@/lib/spots/types";
import type { PlaceScore } from "@/lib/community/logic";
import { SPOTS } from "@/lib/spots/data";
import type { Spot } from "@/lib/spots/types";

export type BestListId = "momo" | "coffee" | "thakali" | "newari" | "hangout" | "live" | "play";

export type BestList = {
  id: BestListId;
  title: string;
  /** Short label for the chip. */
  short: string;
  blurb: string;
  /** Places that can appear in this list at all. */
  candidate: (place: Spot) => boolean;
};

function text(place: Spot): string {
  return `${place.name} ${place.knownFor ?? ""} ${place.line ?? ""}`.toLowerCase();
}

const eats = (place: Spot) => place.bucket === "eat";

export const BEST_LISTS: BestList[] = [
  {
    id: "momo",
    title: "Best momo",
    short: "Momo",
    blurb: "Steamed, fried, jhol or kothey. Friendships have ended over this list.",
    candidate: (place) => eats(place) && place.kinds.includes("momo"),
  },
  {
    id: "coffee",
    title: "Best coffee",
    short: "Coffee",
    blurb: "Where the good cups are.",
    candidate: (place) => eats(place) && place.kinds.includes("coffee"),
  },
  {
    id: "thakali",
    title: "Best Thakali",
    short: "Thakali",
    blurb: "Dal bhat worth crossing town for.",
    candidate: (place) => eats(place) && (place.kinds.includes("thakali") || /thakali/.test(text(place))),
  },
  {
    id: "newari",
    title: "Best Newari",
    short: "Newari",
    blurb: "Bara, chatamari, chhoila and something strong on the side.",
    candidate: (place) => eats(place) && /newa|newari|chhoila|chatamari|\bbara\b|samay baji|juju dhau|yomari/.test(text(place)),
  },
  {
    id: "hangout",
    title: "Best hangouts",
    short: "Hangouts",
    blurb: "Bars, rooftops, parks and sunsets, plus anywhere people tagged a great hangout.",
    candidate: () => true,
  },
  {
    id: "live",
    title: "Best places to live",
    short: "Living",
    blurb: "Neighbourhoods and homes with the best company.",
    candidate: (place) => place.bucket === "live",
  },
  {
    id: "play",
    title: "Best fun",
    short: "Fun",
    blurb: "The ones you'll still be talking about next week.",
    candidate: (place) => place.bucket === "play",
  },
];

export function bestList(id: string | null | undefined): BestList {
  return BEST_LISTS.find((list) => list.id === id) ?? BEST_LISTS[0];
}

export type RankedPlace = {
  place: Spot;
  group: NearbyGroup;
  score: PlaceScore | null;
  rank: number | null;
};

export function placeGroup(place: Spot): NearbyGroup {
  return groupForPoint(place.lat, place.lng, place.city);
}

/** Outside the hang-out bucket, a place makes the hangout list only through review tags. */
function isRated(list: BestList, place: Spot, score: PlaceScore | null): boolean {
  if (!score) return false;
  if (list.id === "hangout" && place.bucket !== "hangout") return score.hangout > 0;
  return score.count > 0;
}

/**
 * Rated places first, best first. Places with no reviews follow in name order
 * with no rank, so the list never invents a winner.
 */
export function rankList(
  list: BestList,
  city: CityId,
  scores: Map<string, PlaceScore>,
  added: Spot[] = [],
): { ranked: RankedPlace[]; unrated: RankedPlace[] } {
  const pool = [...SPOTS, ...added].filter((place) => place.city === city && list.candidate(place));
  const rows = pool.map((place) => ({ place, group: placeGroup(place), score: scores.get(place.id) ?? null }));
  const rated = rows
    .filter((row) => isRated(list, row.place, row.score))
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
  const unrated = rows
    .filter((row) => !ratedIds.has(row.place.id) && (list.id !== "hangout" || row.place.bucket === "hangout"))
    .sort((a, b) => a.place.name.localeCompare(b.place.name))
    .map((row) => ({ ...row, rank: null }));
  return { ranked: rated, unrated };
}
