"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Glyph } from "@/components/spots/Flyer";
import { toHref } from "@/components/SiteLink";
import { countdown, dateTile, happeningDates, happeningHref, happeningInCity, happeningsAt, type Happening } from "@/lib/happenings";
import type { ExplorerCity } from "@/lib/spots/types";

/** The time on this phone, once the page runs there. The prebuilt page has no "now". */
export function useToday(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setNow(new Date()), 0);
    return () => window.clearTimeout(timer);
  }, []);
  return now;
}

/** The big ticket on Home: what is on today, or the next thing to look forward to. */
export function HappeningNow() {
  const now = useToday();
  if (!now) return <div className="ticket is-waiting" aria-hidden />;
  const { on, next } = happeningsAt(now);
  const item = on[0] ?? next[0];
  if (!item) return null;
  return (
    <a className="ticket" href={toHref(happeningHref(item.id))}>
      <span className="ticket-stub">
        <Glyph id="party" />
        <strong>{on[0] ? "On now" : countdown(item, now)}</strong>
      </span>
      <span className="ticket-body">
        <span className="shout">{item.name}</span>
        <span>{item.line}</span>
        <small>
          {happeningDates(item)} · {item.where}
        </small>
      </span>
    </a>
  );
}

/** One festival or event in a list. */
export function HappeningRow({ item, now }: { item: Happening; now: Date }) {
  const tile = dateTile(item.start);
  return (
    <li>
      <a href={toHref(happeningHref(item.id))}>
        <span className="date-tile">
          <span>{tile.month}</span>
          <strong>{tile.date}</strong>
        </span>
        <span className="happening-copy">
          <strong>{item.name}</strong>
          <span>{item.line}</span>
          <small>
            {item.where} · {countdown(item, now)}
            {item.certain ? "" : " · date to be confirmed"}
          </small>
        </span>
      </a>
    </li>
  );
}

/** Festivals on now or coming up, soonest first. */
export function HappeningList({ city, limit = 3, skipFirst = false }: { city?: ExplorerCity; limit?: number; skipFirst?: boolean }) {
  const now = useToday();
  if (!now) return null;
  const { on, next } = happeningsAt(now);
  const all = [...on, ...next].slice(skipFirst ? 1 : 0).filter((item) => happeningInCity(item, city));
  const rows = all.slice(0, limit);
  if (rows.length === 0) return null;
  return (
    <section className="happenings" aria-label="Festivals coming up">
      <h2 className="shout">Save the date</h2>
      <ul>
        {rows.map((item) => (
          <HappeningRow key={item.id} item={item} now={now} />
        ))}
      </ul>
      {all.length > rows.length ? (
        <a className="weekly-more" href={toHref(city && city !== "all" ? `/festivals?city=${city}` : "/festivals")}>
          All festivals and events
          <ArrowRight size={18} strokeWidth={2.6} aria-hidden />
        </a>
      ) : null}
    </section>
  );
}
