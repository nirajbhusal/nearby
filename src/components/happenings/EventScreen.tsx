"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, CalendarPlus, Share } from "lucide-react";
import { DirectionsLink, googleMapsSearch } from "@/components/nepal/NavigateLinks";
import { SaveButton } from "@/components/SaveButton";
import { toHref } from "@/components/SiteLink";
import { Flyer } from "@/components/spots/Flyer";
import { SpotList } from "@/components/spots/SpotList";
import { countdown, happeningCalendar, happeningDates, happeningHref, type Happening } from "@/lib/happenings";
import { shareOrCopy } from "@/lib/item-link";
import type { SavedRecord } from "@/lib/local-profile";
import { useUnits } from "@/lib/profile-store";
import { cityInfo, isCityId } from "@/lib/spots/buckets";
import { spotsNear } from "@/lib/spots/data";
import { spotHref } from "@/lib/spots/query";

function savedEvent(item: Happening): SavedRecord {
  return {
    id: item.id,
    kind: "event",
    title: item.name,
    subtitle: `${happeningDates(item)} · ${item.where}`,
    href: happeningHref(item.id),
  };
}

function downloadCalendar(item: Happening) {
  const blob = new Blob([happeningCalendar(item)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${item.id}.ics`;
  link.click();
  URL.revokeObjectURL(url);
}

function goBack() {
  try {
    const fromHere = document.referrer.startsWith(window.location.origin);
    if (fromHere && window.history.length > 1) {
      window.history.back();
      return;
    }
  } catch {
    /* private mode */
  }
  window.location.assign(toHref("/"));
}

function nearbyFor(item: Happening) {
  if (item.lat == null || item.lng == null) return [];
  const city = isCityId(item.city) ? item.city : "all";
  return spotsNear("eat", city, { lat: item.lat, lng: item.lng }).slice(0, 4);
}

/** One festival or street event, kept inside Nearby. */
export function EventScreen({ item }: { item: Happening }) {
  const unit = useUnits();
  const [now, setNow] = useState<Date | null>(null);
  const saved = savedEvent(item);
  const nearby = nearbyFor(item);
  const cityLinks =
    item.city === "both" || item.city === "all"
      ? [
          { href: "/eat/?city=kathmandu", label: "Eat in Kathmandu" },
          { href: "/eat/?city=pokhara", label: "Eat in Pokhara" },
        ]
      : isCityId(item.city)
        ? [
            { href: `/eat/?city=${item.city}`, label: `Eat in ${cityInfo(item.city).label}` },
            { href: `/play/?city=${item.city}`, label: `Play in ${cityInfo(item.city).label}` },
          ]
        : [];
  const canDirect = item.where !== "Everywhere";

  useEffect(() => {
    const timer = window.setTimeout(() => setNow(new Date()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <main className="page-wrap event-page">
      <article className="spot-detail">
        <div className="spot-detail-top">
          <button type="button" className="text-btn" onClick={goBack}>
            <ArrowLeft size={18} strokeWidth={2.4} aria-hidden />
            Back
          </button>
          <button type="button" className="text-btn" onClick={() => void shareOrCopy({ title: item.name, text: item.line, url: saved.href })}>
            <Share size={17} strokeWidth={2.2} aria-hidden />
            Send to friends
          </button>
        </div>
        <div className="spot-poster">
          <Flyer glyph="party" bucket="play" look={item.id.length} className="is-big" />
          <div>
            <p className="event-kicker">{now ? countdown(item, now) : "Event"}</p>
            <h1 className="shout">{item.name}</h1>
            <p>
              {happeningDates(item)} · {item.where}
            </p>
          </div>
        </div>
        <p className="spot-say">{item.line}</p>
        {item.certain ? null : <p className="fine">This date could still move. Check again closer to the day.</p>}
        {item.facts && item.facts.length > 0 ? (
          <ul className="event-facts">
            {item.facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        ) : null}
        <div className="spot-actions">
          <SaveButton item={saved} full />
          <button type="button" className="btn-secondary" onClick={() => downloadCalendar(item)}>
            <CalendarPlus size={18} strokeWidth={2.4} aria-hidden />
            Add to calendar
          </button>
          {item.lat != null && item.lng != null ? (
            <DirectionsLink lat={item.lat} lng={item.lng} name={item.name} />
          ) : canDirect ? (
            <a className="btn-secondary" href={googleMapsSearch(`${item.name} ${item.where}`)} target="_blank" rel="noopener noreferrer">
              Take me there
            </a>
          ) : null}
        </div>
        <dl className="spot-facts">
          <div>
            <dt>When</dt>
            <dd>{happeningDates(item)}</dd>
          </div>
          <div>
            <dt>Where</dt>
            <dd>{item.where}</dd>
          </div>
        </dl>
        {nearby.length > 0 ? (
          <section className="event-nearby" aria-labelledby="event-nearby-title">
            <h2 id="event-nearby-title" className="shout">
              Nearby bites
            </h2>
            <SpotList spots={nearby} unit={unit} selectedId={null} onSelect={(id) => {
              const spot = nearby.find((row) => row.id === id);
              if (spot) window.location.assign(toHref(spotHref(spot)));
            }} />
          </section>
        ) : cityLinks.length > 0 ? (
          <p className="lost-links">
            {cityLinks.map((link) => (
              <a key={link.href} className="chip" href={toHref(link.href)}>
                {link.label}
              </a>
            ))}
          </p>
        ) : null}
        <p className="fine">
          Dates and details from{" "}
          <a href={item.source} target="_blank" rel="noopener noreferrer">
            the original note
          </a>
          .
        </p>
      </article>
    </main>
  );
}
