"use client";

import { useSyncExternalStore } from "react";
import { HOSTED } from "@/lib/community/config";
import { currentMember, parseCommunity } from "@/lib/community/logic";
import { EMPTY_COMMUNITY, type CommunityState, type Member } from "@/lib/community/types";

/**
 * The copy of the community data the screens read from.
 * Today it is filled from this device. With a hosted backend it becomes the
 * local cache of what the server returns, and the screens stay the same.
 */

/** Shared data is cached under its own key, so what was made on this device is left alone. */
export const COMMUNITY_KEY = HOSTED ? "nearby-community-cloud" : "nearby-community";
const COMMUNITY_EVENT = "nearby-community";

let cache: CommunityState = EMPTY_COMMUNITY;
let cacheRaw: string | null = null;

function readRaw(): string | null {
  try {
    return localStorage.getItem(COMMUNITY_KEY);
  } catch {
    return null;
  }
}

export function readCommunity(): CommunityState {
  if (typeof window === "undefined") return EMPTY_COMMUNITY;
  const raw = readRaw();
  if (raw === cacheRaw) return cache;
  cacheRaw = raw;
  cache = parseCommunity(raw);
  return cache;
}

/** Returns false when the browser refuses storage, so the caller can say so. */
export function writeCommunity(next: CommunityState): boolean {
  const raw = JSON.stringify(next);
  try {
    localStorage.setItem(COMMUNITY_KEY, raw);
  } catch {
    return false;
  }
  cacheRaw = raw;
  cache = next;
  window.dispatchEvent(new Event(COMMUNITY_EVENT));
  return true;
}

function subscribe(onChange: () => void) {
  window.addEventListener(COMMUNITY_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(COMMUNITY_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useCommunity(): CommunityState {
  return useSyncExternalStore(subscribe, readCommunity, () => EMPTY_COMMUNITY);
}

export function useMember(): Member | null {
  return currentMember(useCommunity());
}

function subscribeNever() {
  return () => {};
}

/** False while the page is still the prebuilt HTML, true once it runs on the device. */
export function useOnDevice(): boolean {
  return useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
}
