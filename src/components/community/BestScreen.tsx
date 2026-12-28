"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Glyph } from "@/components/spots/Flyer";
import { EmptyState } from "@/components/nepal/EmptyState";
import { toHref } from "@/components/SiteLink";
import { DeviceNote, Stars } from "@/components/community/parts";
import { BEST_LISTS, bestList, rankList, type RankedPlace } from "@/lib/community/best";
import { GROUP_CITY_LABEL, type GroupCity } from "@/lib/community/groups";
import { scorePlaces } from "@/lib/community/logic";
import { useCommunity } from "@/lib/community/store";
import { SpotFlyer } from "@/components/spots/Flyer";
import { kindLabels } from "@/lib/spots/data";
import { spotHref } from "@/lib/spots/query";

const CITIES: GroupCity[] = ["kathmandu", "pokhara"];

/** Best-of lists across the four buckets, ranked by reviews. */
export function BestScreen() {
  const state = useCommunity();
  const params = useSearchParams();
  const router = useRouter();
  const list = bestList(params.get("list"));
  const city: GroupCity = params.get("city") === "pokhara" ? "pokhara" : "kathmandu";
  const { ranked, unrated } = rankList(list, city, scorePlaces(state));

  function go(next: { list: string; city: GroupCity }) {
    const sp = new URLSearchParams();
    if (next.list !== BEST_LISTS[0].id) sp.set("list", next.list);
    if (next.city !== "kathmandu") sp.set("city", next.city);
    const query = sp.toString();
    router.replace(`/best${query ? `?${query}` : ""}`, { scroll: false });
  }

  return (
    <main className="page-wrap cm-page">
      <header className="page-hero section-hero">
        <div className="section-banner">
          <div className="section-hero-copy">
            <h1 className="shout page-title">Top picks</h1>
            <p className="lede">The best of everything nearby, ranked by people who actually went.</p>
          </div>
          <Glyph id="stupa" className="page-art" />
        </div>
      </header>

      <div className="seg" role="group" aria-label="City">
        {CITIES.map((id) => (
          <button key={id} type="button" aria-pressed={city === id} onClick={() => go({ list: list.id, city: id })}>
            {GROUP_CITY_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="chip-row cm-groups" role="group" aria-label="Lists">
        {BEST_LISTS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={list.id === item.id}
            className="chip"
            onClick={() => go({ list: item.id, city })}
          >
            {item.short}
          </button>
        ))}
      </div>

      <section className="settings-group" aria-labelledby="best-title">
        <h2 id="best-title">
          {list.title} in {GROUP_CITY_LABEL[city]}
        </h2>
        <p className="fine cm-group-blurb">{list.blurb}</p>

        {ranked.length > 0 ? (
          <ol className="cm-best">
            {ranked.map((row) => (
              <BestRow key={row.place.id} row={row} />
            ))}
          </ol>
        ) : (
          <EmptyState
            title="No winner yet"
            body="Someone has to go first. Pick a place below and give it your verdict."
          />
        )}
      </section>

      {unrated.length > 0 ? (
        <section className="settings-group" aria-labelledby="best-unrated">
          <h2 id="best-unrated">Up for the crown</h2>
          <ol className="cm-best">
            {unrated.map((row) => (
              <BestRow key={row.place.id} row={row} />
            ))}
          </ol>
        </section>
      ) : null}

      <DeviceNote />
    </main>
  );
}

function BestRow({ row }: { row: RankedPlace }) {
  const { place, score, rank, group } = row;
  const labels = kindLabels(place).slice(0, 2).join(" · ");
  return (
    <li>
      <a className="cm-best-row" href={toHref(spotHref(place))}>
        <SpotFlyer spot={place} className="is-small" />
        <span className="cm-best-copy">
          <strong>
            {rank ? <span className="cm-rank tabular">{rank}</span> : null}
            {place.name}
          </strong>
          <small>{[group.name, labels].filter(Boolean).join(" · ")}</small>
          {place.line ? <small className="cm-best-line">{place.line}</small> : null}
        </span>
        {score?.average != null ? (
          <span className="cm-best-score">
            <strong className="tabular">{score.average.toFixed(1)}</strong>
            <Stars value={score.average} size={12} />
            <small>
              {score.count} {score.count === 1 ? "review" : "reviews"}
            </small>
          </span>
        ) : (
          <span className="cm-best-score">
            <small>Rate it</small>
          </span>
        )}
      </a>
    </li>
  );
}
