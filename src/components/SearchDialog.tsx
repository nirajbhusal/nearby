"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { Peek, PeekEmpty, type PeekState } from "@/components/peek/Peek";
import { toHref } from "@/components/SiteLink";
import { Flyer, SpotFlyer } from "@/components/spots/Flyer";
import { happeningDates, happeningHref, searchHappenings } from "@/lib/happenings";
import { BUCKETS, cityInfo } from "@/lib/spots/buckets";
import { kindLabels, searchSpots } from "@/lib/spots/data";
import { spotHref } from "@/lib/spots/query";
import { playSound } from "@/lib/sound";

const OPEN_EVENT = "nearby-search";

export function openSearch() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

const IDEAS: { label: string; href: string }[] = [
  { label: "On this week", href: "/weekly" },
  { label: "Festivals", href: "/festivals" },
  { label: "Live music tonight", href: "/hangout?cat=live" },
  { label: "Momo near me", href: "/eat?cat=momo&near=1" },
  { label: "Sunset in Pokhara", href: "/hangout?city=pokhara&cat=sunset" },
  { label: "Jump off a hill", href: "/play?city=pokhara&cat=adrenaline" },
  { label: "Hostels with good company", href: "/live?cat=hostel" },
  { label: "Movie night", href: "/play?cat=screen" },
];

/** Search across all four buckets. Opens from the header, the sidebar, or Ctrl/⌘ K. */
export function SearchDialog() {
  const [open, setOpen] = useState(false);
  const back = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const show = () => {
      back.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setOpen(true);
      playSound("sheet");
    };
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        show();
      }
      if (event.key === "Escape") {
        setOpen((was) => {
          if (was) playSound("sheet");
          return false;
        });
      }
    };
    window.addEventListener(OPEN_EVENT, show);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(OPEN_EVENT, show);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    if (!open) back.current?.focus();
  }, [open]);

  if (!open) return null;
  return (
    <div className="search-layer">
      <button type="button" className="scrim" aria-label="Close search" tabIndex={-1} data-sound="own" onClick={() => { playSound("sheet"); setOpen(false); }} />
      <div className="search-sheet" role="dialog" aria-modal="true" aria-label="Search">
        <SearchBox onClose={() => setOpen(false)} />
      </div>
    </div>
  );
}

function SearchBox({ onClose }: { onClose: () => void }) {
  const [draft, setDraft] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const hits = useMemo(() => searchSpots(draft), [draft]);
  const events = useMemo(() => searchHappenings(draft, new Date()), [draft]);
  const found = hits.length + events.length;
  const asking = draft.trim().length >= 2;
  const mood: PeekState = !asking ? "idle" : found > 0 ? "found" : "empty";

  useEffect(() => {
    field.current?.focus();
  }, []);

  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        if (hits[0]) window.location.assign(toHref(spotHref(hits[0])));
        else if (events[0]) window.location.assign(toHref(happeningHref(events[0].id)));
      }}
    >
      <div className="search-bar">
        <Search size={22} strokeWidth={2.4} aria-hidden />
        <input
          ref={field}
          value={draft}
          aria-label="Search places and festivals"
          placeholder="What are you up for?"
          autoComplete="off"
          enterKeyHint="search"
          onChange={(event) => setDraft(event.target.value)}
        />
        <button type="button" className="icon-btn" aria-label="Close search" data-sound="own" onClick={() => { playSound("sheet"); onClose(); }}>
          <X size={20} strokeWidth={2.4} aria-hidden />
        </button>
      </div>
      {asking ? (
        <div className="search-hits" aria-live="polite">
          {found === 0 ? (
            <PeekEmpty>
              <p>No luck with &ldquo;{draft.trim()}&rdquo;. Try &ldquo;momo&rdquo;, &ldquo;rooftop&rdquo; or a neighbourhood.</p>
            </PeekEmpty>
          ) : (
            <>
              {BUCKETS.map((bucket) => {
                const rows = hits.filter((spot) => spot.bucket === bucket.id).slice(0, 5);
                if (rows.length === 0) return null;
                return (
                  <section key={bucket.id}>
                    <h2>{bucket.title}</h2>
                    <ul>
                      {rows.map((spot) => (
                        <li key={spot.id}>
                          <a className="spot-open" href={toHref(spotHref(spot))}>
                            <SpotFlyer spot={spot} className="is-small" />
                            <span className="spot-copy">
                              <span className="spot-name">{spot.name}</span>
                              <span className="spot-meta">
                                {[kindLabels(spot)[0], spot.area, cityInfo(spot.city).label].filter(Boolean).join(" · ")}
                              </span>
                            </span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
              {events.length > 0 ? (
                <section>
                  <h2>Festivals and events</h2>
                  <ul>
                    {events.map((item) => (
                      <li key={item.id}>
                        <a className="spot-open" href={toHref(happeningHref(item.id))}>
                          <Flyer glyph="party" bucket="play" look={item.id.length} className="is-small" />
                          <span className="spot-copy">
                            <span className="spot-name">{item.name}</span>
                            <span className="spot-meta">{`${happeningDates(item)} · ${item.where}`}</span>
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </>
          )}
        </div>
      ) : (
        <div className="search-ideas">
          <Peek size={72} state={mood} />
          <ul aria-label="Ideas">
            {IDEAS.map((idea) => (
              <li key={idea.href}>
                <a className="chip" href={toHref(idea.href)}>
                  {idea.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}
