"use client";

import { useMemo, useSyncExternalStore } from "react";
import { listingSpot, parsePublic } from "@/lib/business/logic";
import { EMPTY_BUSINESS, type BusinessState, type VerifiedPlace } from "@/lib/business/types";
import { spotById } from "@/lib/spots/data";
import type { Spot } from "@/lib/spots/types";

/**
 * Listings and verified places for the screens to read. The public part is kept in
 * the browser, so places show at once on the next visit. Claims, names and phone
 * numbers stay in memory and are gone when the page closes.
 */
export const BUSINESS_KEY = "nearby-business";
const BUSINESS_EVENT = "nearby-business";

let state: BusinessState = EMPTY_BUSINESS;
let hydrated = false;

export function readBusiness(): BusinessState {
  if (typeof window === "undefined") return EMPTY_BUSINESS;
  if (!hydrated) {
    hydrated = true;
    try {
      state = { ...state, ...parsePublic(localStorage.getItem(BUSINESS_KEY)) };
    } catch {
      /* private mode */
    }
  }
  return state;
}

export function writeBusiness(partial: Partial<BusinessState>): void {
  state = { ...readBusiness(), ...partial };
  if (partial.listings || partial.verified) {
    try {
      localStorage.setItem(BUSINESS_KEY, JSON.stringify({ listings: state.listings, verified: state.verified }));
    } catch {
      /* The screens still have it in memory. */
    }
  }
  window.dispatchEvent(new Event(BUSINESS_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(BUSINESS_EVENT, onChange);
  return () => window.removeEventListener(BUSINESS_EVENT, onChange);
}

export function useBusiness(): BusinessState {
  return useSyncExternalStore(subscribe, readBusiness, () => EMPTY_BUSINESS);
}

/** Live places that people added, ready to sit beside the guide's own. */
export function useAddedSpots(): Spot[] {
  const { listings } = useBusiness();
  return useMemo(() => listings.map(listingSpot), [listings]);
}

export function useVerified(): Map<string, VerifiedPlace> {
  const { verified } = useBusiness();
  return useMemo(() => new Map(verified.map((row) => [row.placeId, row])), [verified]);
}

/** A guide place, a live listing, or one this person or a reviewer can already see. */
export function findPlace(business: BusinessState, placeId: string | null): Spot | null {
  const own = spotById(placeId);
  if (own || !placeId) return own;
  const all = [...business.listings, ...business.myListings, ...business.queueListings];
  const row = all.find((listing) => `b-${listing.id}` === placeId);
  return row ? listingSpot(row) : null;
}
