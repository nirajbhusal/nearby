"use client";

import { useMemo } from "react";
import { Star } from "lucide-react";
import { SaveButton } from "@/components/SaveButton";
import { VerifiedMark } from "@/components/business/VerifiedMark";
import { SwipeHint, SwipeRow } from "@/components/motion/SwipeRow";
import { SpotFlyer } from "@/components/spots/Flyer";
import { useVerified } from "@/lib/business/store";
import { scorePlaces } from "@/lib/community/logic";
import { useCommunity } from "@/lib/community/store";
import { formatDistance, type DistanceUnit, type SavedRecord } from "@/lib/local-profile";
import { kindLabels } from "@/lib/spots/data";
import { spotHref } from "@/lib/spots/query";
import type { NearSpot, Spot } from "@/lib/spots/types";

export function savedRecord(spot: Spot): SavedRecord {
  return {
    id: spot.id,
    kind: spot.bucket,
    title: spot.name,
    subtitle: [kindLabels(spot)[0], spot.area].filter(Boolean).join(" · "),
    href: spotHref(spot),
  };
}

export function spotDistance(spot: NearSpot, unit: DistanceUnit): string {
  return `${spot.approx ? "about " : ""}${formatDistance(spot.distanceKm, unit)}`;
}

export function SpotList({
  spots,
  unit,
  selectedId,
  onSelect,
}: {
  spots: NearSpot[];
  unit: DistanceUnit;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const community = useCommunity();
  const scores = useMemo(() => scorePlaces(community), [community]);
  const verified = useVerified();
  return (
    <>
      <SwipeHint />
      <ul className="spot-list">
        {spots.map((spot) => {
          const saved = savedRecord(spot);
          const score = scores.get(spot.id);
          return (
            <li key={spot.id} className={spot.id === selectedId ? "is-selected" : undefined}>
              <SwipeRow item={saved} share={{ title: spot.name, text: spot.name, url: saved.href }}>
                <div className="spot-row">
                  <button type="button" className="spot-open" onClick={() => onSelect(spot.id)}>
                    <SpotFlyer spot={spot} />
                    <span className="spot-copy">
                      <span className="spot-name">
                        {spot.name}
                        {verified.has(spot.id) ? <VerifiedMark /> : null}
                      </span>
                      <span className="spot-meta">
                        {[kindLabels(spot)[0], spot.area, spotDistance(spot, unit)].filter(Boolean).join(" · ")}
                      </span>
                      {score?.average != null ? (
                        <span className="spot-score">
                          <Star size={14} strokeWidth={2} className="cm-star is-on" aria-hidden />
                          <strong className="tabular">{score.average.toFixed(1)}</strong>
                          <span>
                            {score.count} {score.count === 1 ? "review" : "reviews"}
                          </span>
                        </span>
                      ) : null}
                      {spot.line ? <span className="spot-line">{spot.line}</span> : null}
                    </span>
                  </button>
                  <SaveButton item={saved} />
                </div>
              </SwipeRow>
            </li>
          );
        })}
      </ul>
    </>
  );
}
