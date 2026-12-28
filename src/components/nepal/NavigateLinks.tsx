"use client";

import { useSyncExternalStore } from "react";
import { Navigation } from "lucide-react";

type Platform = "ios" | "android" | "desktop";

function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent || "";
  if (/Android/i.test(ua)) return "android";
  if (/iPhone|iPad|iPod/.test(ua)) return "ios";
  const nav = navigator as Navigator & { platform?: string };
  if (nav.platform === "MacIntel" && navigator.maxTouchPoints > 1) return "ios";
  return "desktop";
}

function subscribe() {
  return () => {};
}

export function googleMapsDir(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export function googleMapsSearch(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function directionsHref(lat: number, lng: number, name: string, platform: Platform): string {
  const q = encodeURIComponent(name);
  if (platform === "android") return `geo:${lat},${lng}?q=${lat},${lng}(${q})`;
  if (platform === "ios") return `maps://?daddr=${lat},${lng}&q=${q}`;
  return googleMapsDir(lat, lng);
}

/** Town-only records search by name, not the town-centre coordinate. */
export function directionsSearchHref(query: string, platform: Platform): string {
  const q = encodeURIComponent(query);
  if (platform === "android") return `geo:0,0?q=${q}`;
  if (platform === "ios") return `maps://?q=${q}`;
  return googleMapsSearch(query);
}

export function DirectionsLink({
  lat,
  lng,
  name = "Destination",
  search = null,
}: {
  lat: number;
  lng: number;
  name?: string;
  /** When set, directions search for this place instead of routing to coordinates. */
  search?: string | null;
}) {
  const platform = useSyncExternalStore(subscribe, detectPlatform, () => "desktop" as Platform);
  const href = search ? directionsSearchHref(search, platform) : directionsHref(lat, lng, name, platform);
  const google = search ? googleMapsSearch(search) : googleMapsDir(lat, lng);
  const external = platform === "desktop";
  return (
    <div className="directions">
      <a
        className="btn-secondary"
        href={href}
        target={external ? "_blank" : undefined}
        rel={external ? "noopener noreferrer" : undefined}
      >
        <Navigation size={18} strokeWidth={2.4} aria-hidden />
        Take me there
      </a>
      {platform !== "desktop" ? (
        <a className="btn-secondary" href={google} target="_blank" rel="noopener noreferrer">
          Google Maps
        </a>
      ) : null}
    </div>
  );
}
