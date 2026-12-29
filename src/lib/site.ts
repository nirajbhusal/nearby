import type { Metadata } from "next";

export const SITE_URL = "https://nirajbhusal.github.io/nearby";
export const SITE_NAME = "Nearby";
export const SITE_TAGLINE = "Go where it's happening.";
export const SITE_TITLE = "Nearby · Go where it's happening";
/** Search and share text. */
export const SITE_DESCRIPTION =
  "Places to eat, hang out, live and have fun near you, from Kathmandu and Pokhara to towns across the country. Close the laptop, text the group, get out there.";

/** Bump when the brand images change, so browsers fetch them again. */
export const ART = "marigold-5";

export function brandAsset(path: string): string {
  return `/nearby/${path}?v=${ART}`;
}

export function shareAsset(path: string): string {
  return `${SITE_URL}/${path}?v=${ART}`;
}

export function pageMeta(title: string, description: string, path = "/", image = "share.png"): Metadata {
  const url = `${SITE_URL}${path.endsWith("/") ? path : `${path}/`}`;
  const picture = shareAsset(image);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: SITE_NAME,
      type: "website",
      images: [{ url: picture, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [picture],
    },
  };
}
