"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Glyph } from "@/components/spots/Flyer";
import { countdown, dateTile, happeningDates, happeningsAt, type Happening } from "@/lib/happenings";
import type { ExplorerCity } from "@/lib/spots/types";

/** The time on this phone, once the page runs there. The prebuilt page has no "now". */
function useToday(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setNow(new Date()), 0);
    return () => window.clearTimeout(timer);
  }, []);
  return now;
}

function inCity(item: Happening, city: ExplorerCity | undefined): boolean {
  return !city || city === "all" || item.city === "both" || item.city === city;
}

/** The big ticket on Home: what is on today, or the next thing to look forward to. */
export function HappeningNow() {
  const now = useToday();
  if (!now) return <div className="ticket is-waiting" aria-hidden />;
  const { on, next } = happeningsAt(now);
  const item = on[0] ?? next[0];
  if (!item) return null;
  return (
    <a className="ticket" href={item.source} target="_blank" rel="noopener noreferrer">
      <span className="ticket-stub">
        <Glyph id="party" />
        <strong>{on[0] ? "On now" : countdown(item, now)}</strong>
      </span>
      <span className="ticket-body">
        <span className="shout">{item.name}</span>
        <span>{item.line}</span>
        <small>
          {happeningDates(item)} · {item.where}
          <ArrowUpRight size={16} strokeWidth={2.4} aria-hidden />
        </small>
      </span>
    </a>
  );
}

/** Festivals on now or coming up, soonest first. */
export function HappeningList({ city, limit = 3, skipFirst = false }: { city?: ExplorerCity; limit?: number; skipFirst?: boolean }) {
  const now = useToday();
  if (!now) return null;
  const { on, next } = happeningsAt(now);
  const rows = [...on, ...next].slice(skipFirst ? 1 : 0).filter((item) => inCity(item, city)).slice(0, limit);
  if (rows.length === 0) return null;
  return (
    <section className="happenings" aria-label="Festivals coming up">
      <h2 className="shout">Save the date</h2>
      <ul>
        {rows.map((item) => {
          const tile = dateTile(item.start);
          return (
            <li key={item.id}>
              <a href={item.source} target="_blank" rel="noopener noreferrer">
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
        })}
      </ul>
    </section>
  );
}
