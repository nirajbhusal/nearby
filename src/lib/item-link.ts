import { BASE_PATH } from "@/lib/base-path";
import { openShareSheet } from "@/lib/share-sheet";

export function appPath(path: string): string {
  const hashAt = path.indexOf("#");
  const hash = hashAt >= 0 ? path.slice(hashAt) : "";
  const before = hashAt >= 0 ? path.slice(0, hashAt) : path;
  const queryAt = before.indexOf("?");
  const pathname = queryAt >= 0 ? before.slice(0, queryAt) : before;
  const query = queryAt >= 0 ? before.slice(queryAt) : "";
  const normalized = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const withBase = normalized.startsWith(BASE_PATH) ? normalized : `${BASE_PATH}${normalized}`;
  return `${withBase}${query}${hash}`;
}

export function absoluteItemUrl(path: string): string {
  if (typeof window === "undefined") return appPath(path);
  return new URL(appPath(path), window.location.origin).toString();
}

export function hapticTick() {
  try {
    navigator.vibrate?.(10);
  } catch {
    /* unsupported */
  }
}

export async function shareOrCopy(payload: { title: string; text?: string; url: string }) {
  if (typeof window === "undefined") return;
  openShareSheet(payload);
}
