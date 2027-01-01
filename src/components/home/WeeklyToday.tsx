"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { toHref } from "@/components/SiteLink";
import { clock, isOverToday, weekFrom, weeklyHref, weeklyOn, weeklyPlace, weeklyTime, type WeeklyEvent } from "@/lib/weekly";

const LIMIT = 3;

/** What comes round on this day every week. Once today is done, it shows tomorrow. */
export function WeeklyToday() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setNow(new Date()), 0);
    return () => window.clearTimeout(timer);
  }, []);
  if (!now) return null;

  const week = weekFrom(now);
  const left = weeklyOn(week[0].id, now).weekly.filter((item) => !isOverToday(item, now));
  const day = left.length > 0 ? week[0] : week[1];
  const rows = left.length > 0 ? left : weeklyOn(day.id, now).weekly;
  if (rows.length === 0) return null;
  return (
    <section className="happenings weekly-today" aria-labelledby="weekly-today">
      <h2 id="weekly-today" className="shout">
        {day.label} regulars
      </h2>
      <ul>
        {rows.slice(0, LIMIT).map((item) => (
          <li key={item.id}>
            <a href={toHref(weeklyHref(day.id))}>
              <TimeTile item={item} />
              <span className="happening-copy">
                <strong>{item.name}</strong>
                <span>{item.line}</span>
                <small>{weeklyPlace(item)}</small>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <a className="text-btn weekly-more" href={toHref("/weekly")}>
        See what&rsquo;s on all week
        <ArrowRight size={18} strokeWidth={2.4} aria-hidden />
      </a>
    </section>
  );
}

function TimeTile({ item }: { item: WeeklyEvent }) {
  if (!item.start) {
    return (
      <span className="date-tile">
        <span>{weeklyTime(item)}</span>
      </span>
    );
  }
  const [time, half] = clock(item.start).split(" ");
  return (
    <span className="date-tile">
      <strong>{time}</strong>
      <span>{half}</span>
    </span>
  );
}
