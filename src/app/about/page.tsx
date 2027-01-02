import { SiteLink as Link } from "@/components/SiteLink";
import { BrandMark } from "@/components/brand/Logo";
import { pageMeta } from "@/lib/site";
import { BUCKETS } from "@/lib/spots/buckets";
import { SPOTS } from "@/lib/spots/data";

export const metadata = pageMeta(
  "About · Nearby",
  "Nearby is the going-out guide to Kathmandu, Pokhara and towns across the country: where to eat, hang out, live and have fun.",
  "/about",
);

export default function AboutPage() {
  return (
    <main className="page-wrap about-wrap">
      <header>
        <BrandMark className="is-hero" title="Nearby" />
        <h1 className="shout page-title">Less scrolling. More going.</h1>
      </header>
      <div className="prose">
        <p>
          Nearby is for the bit where someone texts &ldquo;what are we doing?&rdquo; and nobody answers. It&rsquo;s {SPOTS.length} places
          across Kathmandu, Pokhara and towns across the country, sorted by what you&rsquo;re up for: eat, hang out, live or play.
        </p>
        <p>
          The face is a marigold. It&rsquo;s the flower Nepal strings up over doors, cars and dogs whenever there&rsquo;s something to
          celebrate, which is often.
        </p>
        <h2 className="shout">Where it all comes from</h2>
        <p>
          We picked the places by hand, from OpenStreetMap and, for places to live, mostly from their own websites. The hangouts and
          fun were last pulled on 28 December 2026, the food and places to live in September 2026. The newest towns, and the places that came
          with them, were read on 1 and 2 January 2027. We haven&rsquo;t knocked on every door, so check before a big trip. The flyers are drawings, not photos of the venue.
        </p>
        <p>
          Festival dates come from organisers, news reports and published calendars. Each event opens inside Nearby, with a small link back to the original note. Some follow the moon and get confirmed late, so
          we say when a date could still move.
        </p>
        <p>
          Maps are © OpenStreetMap contributors, served by OpenFreeMap. The country outline and province lines follow the Survey Department
          of Nepal map issued on 18 May 2020, including Lipulekh, Kalapani and Limpiyadhura.
        </p>
        <p>
          The Chrome extension keeps saved places on your device. Read the <Link href="/privacy">privacy note</Link>.
        </p>
      </div>
      <p className="lost-links">
        {BUCKETS.map((bucket) => (
          <Link key={bucket.id} className="chip" data-bucket={bucket.id} href={bucket.href}>
            {bucket.label}
          </Link>
        ))}
      </p>
    </main>
  );
}
