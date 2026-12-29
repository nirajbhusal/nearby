"use client";

import { useState } from "react";
import { Dices, Share } from "lucide-react";
import { toHref } from "@/components/SiteLink";
import { SpotFlyer } from "@/components/spots/Flyer";
import { shareOrCopy } from "@/lib/item-link";
import { playSound } from "@/lib/sound";
import { homeCityId } from "@/lib/local-profile";
import { useProfile } from "@/lib/profile-store";
import { DestinationPicker } from "@/components/spots/DestinationPicker";
import { dealPlan, PLAN_CITIES } from "@/lib/spots/data";
import { spotHref } from "@/lib/spots/query";
import type { CityId } from "@/lib/spots/types";

const STEPS = ["First, eat", "Then, hang out", "Then, play"];

/** Fixed picks for the prebuilt page, so the first plan matches on the phone. */
function opening(city: CityId) {
  const picks = city === "pokhara" ? [0.1, 0.2, 0.3] : [0.45, 0.05, 0.1];
  let index = 0;
  return dealPlan(city, () => picks[index++ % picks.length]);
}

/** Deals a three-stop plan. Each stop is close to the one before it. */
export function PlanDealer() {
  const home = homeCityId(useProfile());
  const [picked, setPicked] = useState<CityId | null>(null);
  const [dealt, setDealt] = useState<{ round: number; plan: ReturnType<typeof dealPlan> } | null>(null);
  const fallback = PLAN_CITIES.some((city) => city.id === home) ? home : "kathmandu";
  const city = picked ?? fallback;
  const plan = dealt?.plan[0].city === city ? dealt.plan : opening(city);
  const round = dealt?.round ?? 0;

  return (
    <section className="dealer" aria-labelledby="dealer-title">
      <div className="dealer-head">
        <div>
          <h2 id="dealer-title" className="shout">
            Can&rsquo;t decide?
          </h2>
          <p>We&rsquo;ll deal you a plan. Three stops, all close together.</p>
        </div>
        <DestinationPicker layout="wrap" cities={PLAN_CITIES} label="Destination for the plan" value={city} onChange={(next) => next !== "all" && setPicked(next)} />
      </div>
      <ol className="dealer-cards" key={`${city}-${round}`} aria-live="polite">
        {plan.map((spot, index) => (
          <li key={spot.id}>
            <a href={toHref(spotHref(spot))} data-bucket={spot.bucket}>
              <SpotFlyer spot={spot} className="is-big" />
              <span className="dealer-step">{STEPS[index]}</span>
              <strong>{spot.name}</strong>
              <small>{spot.area}</small>
            </a>
          </li>
        ))}
      </ol>
      <div className="dealer-actions">
        <button
          type="button"
          className="btn-primary"
          data-sound="own"
          onClick={() => {
            playSound("deal");
            setDealt({ round: round + 1, plan: dealPlan(city, Math.random) });
          }}
        >
          <Dices size={20} strokeWidth={2.2} aria-hidden />
          Deal again
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() =>
            void shareOrCopy({
              title: "Tonight's plan",
              text: `Tonight: ${plan.map((spot) => spot.name).join(", then ")}. You in?`,
              url: spotHref(plan[0]),
            })
          }
        >
          <Share size={18} strokeWidth={2.2} aria-hidden />
          Send to the group
        </button>
      </div>
    </section>
  );
}
