"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MessageCircleQuestion, Navigation } from "lucide-react";
import { EmptyState } from "@/components/nepal/EmptyState";
import { googleMapsDir, googleMapsSearch } from "@/components/nepal/NavigateLinks";
import { DestinationPicker } from "@/components/spots/DestinationPicker";
import { Flyer, Glyph } from "@/components/spots/Flyer";
import { cityInfo, isExplorerCity } from "@/lib/spots/buckets";
import type { ExplorerCity } from "@/lib/spots/types";
import {
  WEEKLY_KINDS,
  checkedLabel,
  isOverToday,
  isWeekday,
  needsRecheck,
  weekFrom,
  weekdayLabel,
  weeklyCities,
  weeklyHref,
  weeklyOn,
  weeklyPlace,
  weeklyTime,
  type Weekday,
  type WeeklyEvent,
} from "@/lib/weekly";

/** What comes round every week, one day at a time. */
export function WeeklyScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const [now, setNow] = useState<Date | null>(null);

  // The prebuilt page has no "today", so the days wait for the phone's clock.
  useEffect(() => {
    const timer = window.setTimeout(() => setNow(new Date()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const cityParam = params.get("city");
  const city: ExplorerCity = isExplorerCity(cityParam) ? cityParam : "all";
  const dayParam = params.get("day");

  return (
    <main className="page-wrap cm-page">
      <header className="page-hero section-hero">
        <div className="section-banner">
          <div className="section-hero-copy">
            <h1 className="shout page-title">On this week</h1>
            <p className="lede">The gigs, markets and runs that come round every week. Pick a day and turn up.</p>
          </div>
          <Glyph id="disco" className="page-art" />
        </div>
      </header>
      {now ? (
        <WeeklyDays
          now={now}
          city={city}
          picked={isWeekday(dayParam) ? dayParam : null}
          go={(day, next) => router.replace(weeklyHref(day, next), { scroll: false })}
        />
      ) : (
        <div aria-hidden>
          <div className="skeleton-block" />
          <div className="skeleton-block" />
        </div>
      )}
    </main>
  );
}

function WeeklyDays({ now, city, picked, go }: { now: Date; city: ExplorerCity; picked: Weekday | null; go: (day: Weekday, city: ExplorerCity) => void }) {
  const week = weekFrom(now);
  const today = week[0].id;
  const day = picked ?? today;
  const { weekly, daily } = weeklyOn(day, now, city);
  const over = (item: WeeklyEvent) => day === today && isOverToday(item, now);
  const rows = [...weekly.filter((item) => !over(item)), ...weekly.filter(over)];

  return (
    <>
      <DestinationPicker value={city} includeAll cities={weeklyCities(now)} onChange={(next) => go(day, next)} />
      <div className="week-row" role="group" aria-label="Day">
        {week.map((item) => {
          const count = weeklyOn(item.id, now, city).weekly.length;
          return (
            <button key={item.id} type="button" aria-pressed={item.id === day} aria-label={`${item.label} ${item.date}, ${count} on`} onClick={() => go(item.id, city)}>
              <span>{item.id === today ? "Today" : item.short}</span>
              <strong>{item.date}</strong>
              <small>{count > 0 ? `${count} on` : "Quiet"}</small>
            </button>
          );
        })}
      </div>

      <section className="settings-group" aria-labelledby="weekly-day">
        <h2 id="weekly-day">
          Every {weekdayLabel(day)}
          {city === "all" ? "" : ` in ${cityInfo(city).label}`}
        </h2>
        {rows.length > 0 ? (
          <ul className="weekly-list">
            {rows.map((item) => (
              <WeeklyCard key={item.id} item={item} now={now} over={over(item)} showCity={city === "all"} />
            ))}
          </ul>
        ) : (
          <EmptyState title="Nothing regular yet" body="No weekly plans on our list for this day. Try another day, or another town." />
        )}
      </section>

      {daily.length > 0 ? (
        <section className="settings-group" aria-labelledby="weekly-daily">
          <h2 id="weekly-daily">And every evening</h2>
          <ul className="weekly-list">
            {daily.map((item) => (
              <WeeklyCard key={item.id} item={item} now={now} over={over(item)} showCity={city === "all"} />
            ))}
          </ul>
        </section>
      ) : null}

      <p className="fine">
        We read these on the organisers&rsquo; own pages and on event listings, not at the door. Nights get moved and skipped, most of all around
        festivals, so check with them first. All times are Nepal time.
      </p>
    </>
  );
}

function WeeklyCard({ item, now, over, showCity }: { item: WeeklyEvent; now: Date; over: boolean; showCity: boolean }) {
  const kind = WEEKLY_KINDS[item.kind];
  const maps = item.lat != null && item.lng != null ? googleMapsDir(item.lat, item.lng) : googleMapsSearch(`${item.where} ${cityInfo(item.city).label}`);
  return (
    <li className={over ? "weekly-card is-over" : "weekly-card"}>
      <Flyer glyph={kind.glyph} bucket={kind.bucket} look={item.id.length} className="is-thumb" />
      <div className="weekly-copy">
        <p className="weekly-time">
          {weeklyTime(item)}
          {over ? <span> · done for today</span> : null}
        </p>
        <h3>{item.name}</h3>
        <p>{item.line}</p>
        <p className="weekly-where">{showCity ? weeklyPlace(item) : item.where}</p>
        <p className="tag-row">
          <span className="tag">{kind.label}</span>
          {item.price || item.kind !== "ritual" ? <span className="tag">{item.price ?? "Ask about entry"}</span> : null}
        </p>
        {item.note ? <p className="weekly-note">{item.note}</p> : null}
        <p className="weekly-links">
          {item.roaming ? null : (
            <a className="text-btn" href={maps} target="_blank" rel="noopener noreferrer">
              <Navigation size={16} strokeWidth={2.4} aria-hidden />
              Take me there
            </a>
          )}
          {item.ask ? (
            <a className="text-btn" href={item.ask} target="_blank" rel="noopener noreferrer">
              <MessageCircleQuestion size={16} strokeWidth={2.4} aria-hidden />
              Check with them
            </a>
          ) : null}
        </p>
        <p className={needsRecheck(item, now) ? "fine weekly-checked is-old" : "fine weekly-checked"}>
          {checkedLabel(item, now)} · Source:{" "}
          <a href={item.source.url} target="_blank" rel="noopener noreferrer">
            {item.source.name}
          </a>
        </p>
      </div>
    </li>
  );
}
