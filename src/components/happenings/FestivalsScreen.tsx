"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { HappeningRow, useToday } from "@/components/home/Happenings";
import { EmptyState } from "@/components/nepal/EmptyState";
import { DestinationPicker } from "@/components/spots/DestinationPicker";
import { Glyph } from "@/components/spots/Flyer";
import { byMonth, happeningCities, happeningInCity, happeningsAt, type Happening } from "@/lib/happenings";
import { isExplorerCity } from "@/lib/spots/buckets";
import type { ExplorerCity } from "@/lib/spots/types";

/** Every festival and event still to come, a month at a time. */
export function FestivalsScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const now = useToday();
  const cityParam = params.get("city");
  const city: ExplorerCity = isExplorerCity(cityParam) ? cityParam : "all";

  return (
    <main className="page-wrap cm-page">
      <header className="page-hero section-hero">
        <div className="section-banner">
          <div className="section-hero-copy">
            <h1 className="shout page-title">Festivals</h1>
            <p className="lede">Jatras, melas, street parties, gigs and races, all over the country. Pick a town or scroll the year.</p>
          </div>
          <Glyph id="party" className="page-art" />
        </div>
      </header>
      {now ? (
        <Months now={now} city={city} go={(next) => router.replace(next === "all" ? "/festivals" : `/festivals?city=${next}`, { scroll: false })} />
      ) : (
        <div aria-hidden>
          <div className="skeleton-block" />
          <div className="skeleton-block" />
        </div>
      )}
    </main>
  );
}

function Months({ now, city, go }: { now: Date; city: ExplorerCity; go: (city: ExplorerCity) => void }) {
  const here = (items: Happening[]) => items.filter((item) => happeningInCity(item, city));
  const { on, next } = happeningsAt(now);
  const groups = [{ id: "now", label: "On now", items: here(on) }, ...byMonth(here(next))].filter((group) => group.items.length > 0);

  return (
    <>
      <DestinationPicker value={city} includeAll cities={happeningCities(now)} onChange={go} />
      {groups.length === 0 ? <EmptyState title="Nothing on the calendar yet" body="No festivals on our list for this town. Try another one." /> : null}
      {groups.map((group) => (
        <section key={group.id} className="happenings" aria-labelledby={`month-${group.id}`}>
          <h2 id={`month-${group.id}`} className="shout">
            {group.label}
          </h2>
          <ul>
            {group.items.map((item) => (
              <HappeningRow key={item.id} item={item} now={now} />
            ))}
          </ul>
        </section>
      ))}
      <p className="fine">
        Dates come from organisers, news reports and published calendars. Many festivals follow the moon and get fixed late, so the ones marked
        &ldquo;date to be confirmed&rdquo; could still move. Open any of them to see where the date came from.
      </p>
    </>
  );
}
