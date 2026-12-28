import type { Metadata } from "next";

export const SITE_URL = "https://nirajbhusal.github.io/nearby";
export const SITE_NAME = "Nearby";
export const SITE_TAGLINE = "Go where it's happening.";
export const SITE_TITLE = "Nearby · Go where it's happening";
/** Search and share text. */
export const SITE_DESCRIPTION =
  "Places to eat, hang out, live and have fun near you, from Kathmandu and Pokhara to towns across the country. Close the laptop, text the group, get out there.";

/** Bump when the brand images change, so browsers fetch them again. */
const ART = "marigold-3";
const OG_IMAGE = `${SITE_URL}/og.png?v=${ART}`;

export function brandAsset(path: string): string {
  return `/nearby/${path}?v=${ART}`;
}

export function pageMeta(title: string, description: string, path = "/"): Metadata {
  const url = `${SITE_URL}${path.endsWith("/") ? path : `${path}/`}`;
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
      images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: SITE_TITLE }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [OG_IMAGE],
    },
  };
}
