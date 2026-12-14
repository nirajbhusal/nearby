"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { HomeIllustration } from "@/components/home/HomeIllustrations";
import { EmptyState } from "@/components/nepal/EmptyState";
import { toHref } from "@/components/SiteLink";
import { DeviceNote, Stars } from "@/components/community/parts";
import { BEST_LISTS, bestList, rankList, type RankedPlace } from "@/lib/community/best";
import { GROUP_CITY_LABEL, type GroupCity } from "@/lib/community/groups";
import { scorePlaces } from "@/lib/community/logic";
import { useCommunity } from "@/lib/community/store";
import { foodHref } from "@/lib/item-link";
import { categoryLabels } from "@/lib/nepal/food";

const CITIES: GroupCity[] = ["kathmandu", "pokhara"];

/** Best-of lists: best momo, coffee, Thakali, Newari and places to hang out, ranked by reviews. */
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
            <h1 className="font-display page-title">Best of nearby</h1>
            <p className="lede">The best momo, coffee and places to hang out, ranked by people who went.</p>
          </div>
          <HomeIllustration kind="best" className="page-art" />
        </div>
      </header>

      <div className="segment cm-city" role="group" aria-label="City">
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
            className={list.id === item.id ? "chip chip-on" : "chip"}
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
              <BestRow key={row.place.id} row={row} city={city} />
            ))}
          </ol>
        ) : (
          <EmptyState
            title="No ranking yet"
            body={
              list.id === "hangout"
                ? "Review a place and mark it as good to hang out. It will show up here."
                : "This list fills in as people review. Open a place below and add the first review."
            }
          />
        )}
      </section>

      {unrated.length > 0 ? (
        <section className="settings-group" aria-labelledby="best-unrated">
          <h2 id="best-unrated">Waiting for a first review</h2>
          <ol className="cm-best">
            {unrated.map((row) => (
              <BestRow key={row.place.id} row={row} city={city} />
            ))}
          </ol>
        </section>
      ) : null}

      <DeviceNote />
    </main>
  );
}

function BestRow({ row, city }: { row: RankedPlace; city: GroupCity }) {
  const { place, score, rank, group } = row;
  const labels = categoryLabels(place).join(" · ");
  return (
    <li>
      <a className="cm-best-row" href={toHref(foodHref(place.id, city))}>
        <span className={rank ? "cm-rank tabular" : "cm-rank is-empty tabular"} aria-hidden={!rank}>
          {rank ?? "·"}
        </span>
        <span className="cm-best-copy">
          <strong>{place.name}</strong>
          <small>{[group.name, labels].filter(Boolean).join(" · ")}</small>
          {place.known_for ? <small>Known for {place.known_for}</small> : null}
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
            <small>Review it</small>
          </span>
        )}
      </a>
    </li>
  );
}
