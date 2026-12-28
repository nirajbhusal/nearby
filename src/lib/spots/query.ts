import { bucketInfo, isExplorerCity } from "@/lib/spots/buckets";
import type { Bucket, ExplorerCity, Spot } from "@/lib/spots/types";

export type SheetSnap = "peek" | "half" | "full";

export type ExplorerState = {
  /** Null until the link names one, so the home city can fill in. */
  city: ExplorerCity | null;
  filter: string;
  id: string | null;
  view: "map" | "list";
  scope: "nearby" | "all";
  lat: number | null;
  lng: number | null;
  near: boolean;
  sheet: SheetSnap | null;
};

type SearchReader = { get(name: string): string | null };

function coord(value: string | null): number | null {
  if (value == null || value.trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function readExplorerState(bucket: Bucket, sp: SearchReader): ExplorerState {
  const city = sp.get("city");
  const filter = sp.get("cat");
  const sheet = sp.get("sheet");
  return {
    city: isExplorerCity(city) ? city : null,
    filter: filter && bucketInfo(bucket).filters.some((item) => item.id === filter) ? filter : "all",
    id: sp.get("id"),
    view: sp.get("view") === "map" ? "map" : "list",
    scope: sp.get("scope") === "all" ? "all" : "nearby",
    lat: coord(sp.get("lat")),
    lng: coord(sp.get("lng")),
    near: sp.get("near") === "1",
    sheet: sheet === "peek" || sheet === "half" || sheet === "full" ? sheet : null,
  };
}

export function writeExplorerSearch(state: ExplorerState): string {
  const sp = new URLSearchParams();
  if (state.city) sp.set("city", state.city);
  if (state.filter !== "all") sp.set("cat", state.filter);
  if (state.id) sp.set("id", state.id);
  if (state.view === "map") sp.set("view", "map");
  if (state.scope === "all") sp.set("scope", "all");
  if (state.lat != null && state.lng != null) {
    sp.set("lat", state.lat.toFixed(5));
    sp.set("lng", state.lng.toFixed(5));
  }
  if (state.near) sp.set("near", "1");
  if (state.sheet) sp.set("sheet", state.sheet);
  const query = sp.toString();
  return query ? `?${query}` : "";
}

export function spotHref(spot: Pick<Spot, "id" | "bucket" | "city">): string {
  return `${bucketInfo(spot.bucket).href}/?city=${spot.city}&id=${encodeURIComponent(spot.id)}`;
}
