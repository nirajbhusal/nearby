import { formatKm } from "@/lib/nepal/format";
import { CITIES, isBucket, isCityId } from "@/lib/spots/buckets";
import { spotHref } from "@/lib/spots/query";
import type { Bucket, CityId } from "@/lib/spots/types";

export type SavedKind = Bucket | "event";

export const PROFILE_KEY = "nearby-profile";
export const SAVED_KEY = "nearby-saved";
export const UNITS_KEY = "nearby-units";
export const THEME_CHOICE_KEY = "nearby-theme-choice";
export const THEME_KEY = "nearby-theme";

export const LOCAL_DATA_KEYS = [
  PROFILE_KEY,
  SAVED_KEY,
  UNITS_KEY,
  THEME_CHOICE_KEY,
  THEME_KEY,
  "nearby-recent-places",
  "nearby-community",
  "nearby-community-cloud",
  "nearby-auth",
  "nearby-business",
  "nearby-map-scope",
  "nearby-install-dismissed",
  "nearby-sound",
] as const;

export type ThemeChoice = "auto" | "system" | "light" | "dark";
export type DistanceUnit = "km" | "mi";

export type Profile = {
  name: string;
  color: string;
  homeCity: string | null;
};

export type SavedRecord = {
  id: string;
  kind: SavedKind;
  title: string;
  subtitle: string;
  href: string;
};

export const AVATAR_COLORS = ["#e0431a", "#d6317f", "#7a3ff2", "#2563d9", "#3d7a1f", "#a85d00", "#0b6e56", "#5b4b8a"] as const;

export const HOME_CITY_OPTIONS = CITIES.map((city) => city.label);

export const EMPTY_PROFILE: Profile = {
  name: "",
  color: AVATAR_COLORS[0],
  homeCity: null,
};

export function profileInitial(name: string): string {
  const letter = name.trim().replace(/[^A-Za-z0-9]/g, "").charAt(0);
  return letter ? letter.toUpperCase() : "";
}

/** The city a screen opens on when the link does not name one. */
export function homeCityId(profile: Profile): CityId {
  const match = CITIES.find((city) => city.label === profile.homeCity);
  return match?.id ?? "kathmandu";
}

export function parseProfile(raw: string | null): Profile {
  if (!raw) return EMPTY_PROFILE;
  try {
    const data = JSON.parse(raw) as Partial<Profile>;
    const color = AVATAR_COLORS.includes(data.color as (typeof AVATAR_COLORS)[number])
      ? (data.color as string)
      : EMPTY_PROFILE.color;
    // Lalitpur was its own choice before the valley became one city here.
    const stored = data.homeCity === "Lalitpur" ? "Kathmandu" : data.homeCity;
    const homeCity = HOME_CITY_OPTIONS.find((city) => city === stored) ?? null;
    return { name: typeof data.name === "string" ? data.name.slice(0, 80) : "", color, homeCity };
  } catch {
    return EMPTY_PROFILE;
  }
}

/** Names used before places were sorted into four buckets. */
const OLD_KINDS: Record<string, Bucket> = { food: "eat", stay: "live" };

/** Rows from sections that no longer exist are dropped. */
export function parseSaved(raw: string | null): SavedRecord[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as unknown;
    if (!Array.isArray(data)) return [];
    return data.flatMap((item): SavedRecord[] => {
      if (!item || typeof item !== "object") return [];
      const row = item as Record<string, unknown>;
      const { id, title, href } = row;
      const old = typeof row.kind === "string" ? OLD_KINDS[row.kind] : undefined;
      const kind = old ?? row.kind;
      if (typeof id !== "string" || typeof title !== "string" || typeof href !== "string" || !(isBucket(kind) || kind === "event")) return [];
      const cityMatch = href.match(/[?&]city=([^&]+)/);
      const city = cityMatch && isCityId(cityMatch[1]) ? cityMatch[1] : href.includes("pokhara") ? "pokhara" : "kathmandu";
      return [
        {
          id,
          kind,
          title,
          subtitle: typeof row.subtitle === "string" ? row.subtitle : "",
          href: old ? spotHref({ id, bucket: old, city }) : href,
        },
      ];
    });
  } catch {
    return [];
  }
}

export function formatDistance(km: number, unit: DistanceUnit): string {
  if (!Number.isFinite(km)) return "";
  if (unit === "mi") {
    const miles = km * 0.621371;
    if (miles < 10) return `${miles.toFixed(1)} mi`;
    return `${Math.round(miles)} mi`;
  }
  return formatKm(km);
}

export function readThemeChoice(): ThemeChoice {
  if (typeof window === "undefined") return "light";
  try {
    const choice = localStorage.getItem(THEME_CHOICE_KEY);
    if (choice === "light" || choice === "dark") return choice;
    if (choice === "auto" || choice === "system") return "system";
  } catch {
    /* private mode */
  }
  return "light";
}

export function resolveTheme(choice: ThemeChoice): "light" | "dark" {
  if (choice === "light" || choice === "dark") return choice;
  if (choice === "system" || choice === "auto") {
    if (typeof window === "undefined") return "light";
    return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  }
  return "light";
}
