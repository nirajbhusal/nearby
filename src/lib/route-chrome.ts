import { BASE_PATH } from "@/lib/base-path";
import { BUCKETS } from "@/lib/spots/buckets";
import type { Bucket } from "@/lib/spots/types";

/** Pathname without the GitHub Pages base, query, or trailing slash. */
export function normalizeRoute(pathname: string): string {
  let path = pathname.split("?")[0]?.split("#")[0] ?? "/";
  if (path === BASE_PATH || path.startsWith(`${BASE_PATH}/`)) path = path.slice(BASE_PATH.length) || "/";
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  if (!path.startsWith("/")) path = `/${path}`;
  return path || "/";
}

export function tabActive(pathname: string, href: string): boolean {
  const path = normalizeRoute(pathname);
  if (href === "/") return path === "/";
  return path === href || path.startsWith(`${href}/`);
}

/** The bucket a route belongs to. These screens fill the frame with a map. */
export function routeBucket(pathname: string): Bucket | null {
  return BUCKETS.find((bucket) => tabActive(pathname, bucket.href))?.id ?? null;
}

const TITLES: [href: string, title: string][] = [
  ["/feed", "The buzz"],
  ["/weekly", "On this week"],
  ["/best", "Top picks"],
  ["/join", "Join in"],
  ["/profile", "You"],
  ["/about", "About"],
  ["/privacy", "Privacy"],
  ["/business", "Run a place?"],
  ["/happening", "Event"],
];

export function pageTitle(pathname: string): string {
  const bucket = BUCKETS.find((item) => tabActive(pathname, item.href));
  if (bucket) return bucket.title;
  return TITLES.find(([href]) => tabActive(pathname, href))?.[1] ?? "Nearby";
}
