import type { MetadataRoute } from "next";
import { HAPPENINGS, happeningHref } from "@/lib/happenings";
import { SITE_URL } from "@/lib/site";
import { BUCKETS } from "@/lib/spots/buckets";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["/", ...BUCKETS.map((bucket) => `${bucket.href}/`), "/weekly/", "/festivals/", "/feed/", "/best/", "/about/", "/privacy/", ...HAPPENINGS.map((item) => happeningHref(item.id))];
  return paths.map((path) => ({ url: `${SITE_URL}${path}`, lastModified: new Date("2026-12-28") }));
}
