import { ArrowRight } from "lucide-react";
import { HappeningList, HappeningNow } from "@/components/home/Happenings";
import { NepalClock } from "@/components/home/NepalClock";
import { NewYearBanner } from "@/components/home/NewYear";
import { PlanDealer } from "@/components/home/PlanDealer";
import { VibeLine } from "@/components/home/VibeLine";
import { WeeklyToday } from "@/components/home/WeeklyToday";
import { toHref } from "@/components/SiteLink";
import { Glyph } from "@/components/spots/Flyer";
import type { GlyphId } from "@/components/spots/glyphs";
import { SITE_DESCRIPTION, SITE_TITLE, pageMeta } from "@/lib/site";
import { BUCKETS } from "@/lib/spots/buckets";
import { BUCKET_COUNTS } from "@/lib/spots/data";
import type { Bucket } from "@/lib/spots/types";

export const metadata = pageMeta(SITE_TITLE, SITE_DESCRIPTION, "/");

const ART: Record<Bucket, [GlyphId, GlyphId, GlyphId]> = {
  eat: ["momo", "cup", "pizza"],
  hangout: ["disco", "beer", "vinyl"],
  live: ["house", "key", "sofa"],
  play: ["glider", "boat", "popcorn"],
};

export default function HomePage() {
  return (
    <main className="home">
      <NewYearBanner />
      <header className="hero">
        <VibeLine />
        <h1 className="shout">Go where it&rsquo;s happening.</h1>
        <p>Eat, hang out, live and play around Kathmandu, Pokhara and towns across the country. Text the group. We&rsquo;ll handle the where.</p>
        <NepalClock />
      </header>

      <nav className="tiles" aria-label="What are you up for?">
        {BUCKETS.map((bucket) => (
          <a key={bucket.id} className="tile" data-bucket={bucket.id} href={toHref(bucket.href)}>
            <span className="tile-art" aria-hidden>
              {ART[bucket.id].map((glyph) => (
                <Glyph key={glyph} id={glyph} />
              ))}
            </span>
            <span className="shout">{bucket.label}</span>
            <span className="tile-line">{bucket.tile}</span>
            <span className="tile-count">
              {BUCKET_COUNTS[bucket.id]} spots
              <ArrowRight size={18} strokeWidth={2.6} aria-hidden />
            </span>
          </a>
        ))}
      </nav>

      <HappeningNow />
      <WeeklyToday />
      <PlanDealer />
      <HappeningList skipFirst limit={8} />

      <section className="home-social" aria-label="From people nearby">
        <a href={toHref("/feed")}>
          <Glyph id="vinyl" />
          <span>
            <strong className="shout">The buzz</strong>
            <span>What people around you are up to right now.</span>
          </span>
        </a>
        <a href={toHref("/best")}>
          <Glyph id="momo" />
          <span>
            <strong className="shout">Top picks</strong>
            <span>Best momo, best hangouts, best everything. You vote.</span>
          </span>
        </a>
      </section>
    </main>
  );
}
