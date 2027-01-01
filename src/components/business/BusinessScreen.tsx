"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { AddPlaceForm, ClaimForm, OwnerForm } from "@/components/business/forms";
import { ReviewQueue } from "@/components/business/ReviewQueue";
import { VerifiedMark } from "@/components/business/VerifiedMark";
import { JoinPrompt } from "@/components/community/parts";
import { toHref } from "@/components/SiteLink";
import { Glyph, SpotFlyer } from "@/components/spots/Flyer";
import { BUSINESS_ON, business, refreshBusiness } from "@/lib/business/backend";
import { DECLINE_REASONS, canClaim } from "@/lib/business/logic";
import { findPlace, useAddedSpots, useBusiness, useVerified } from "@/lib/business/store";
import type { Claim, Listing } from "@/lib/business/types";
import { useMember, useOnDevice } from "@/lib/community/store";
import type { Result } from "@/lib/community/types";
import { cityInfo } from "@/lib/spots/buckets";
import { kindLabels, searchSpots } from "@/lib/spots/data";
import { spotHref } from "@/lib/spots/query";
import type { Spot } from "@/lib/spots/types";
import { showToast } from "@/lib/toast";

const STEPS = [
  { glyph: "shop", title: "Add it or claim it", text: "Not on Nearby yet? Add it. Already here? Find it and say it's yours." },
  { glyph: "phone", title: "We call the place", text: "On the number from its own sign or page. Read us the six numbers from your screen." },
  { glyph: "badge", title: "You get the badge", text: "Then keep your hours, phone and links right, whenever they change." },
] as const;

/** For people who run a place: add it, claim it, get verified. Reviewers answer from here too. */
export function BusinessScreen() {
  const state = useBusiness();
  const member = useMember();
  const onDevice = useOnDevice();
  const params = useSearchParams();
  const wanted = params.get("claim");
  const [mode, setMode] = useState<"claim" | "add">(params.get("add") === "1" ? "add" : "claim");
  const memberId = member?.id ?? null;
  const on = BUSINESS_ON && state.status !== "off";

  useEffect(() => {
    void refreshBusiness();
  }, [memberId]);

  return (
    <main className="page-wrap cm-page">
      <header className="page-hero section-hero">
        <div className="section-banner">
          <div className="section-hero-copy">
            <h1 className="shout page-title">Run a place?</h1>
            <p className="lede">Get it on Nearby, make it yours and keep it right.</p>
          </div>
          <Glyph id="shop" className="page-art biz-art" />
        </div>
      </header>

      {onDevice && !on ? (
        <p className="cm-note" role="note">
          <strong>Opening soon.</strong> Adding and claiming a place starts once Nearby accounts switch on. Here&rsquo;s how it will go.
        </p>
      ) : null}

      {onDevice && on && state.reviewer ? <ReviewQueue /> : null}
      {onDevice && on && member ? <MyPlaces /> : null}

      {onDevice && on ? (
        <>
          <div className="seg seg-fill" role="group" aria-label="Claim or add">
            <button type="button" aria-pressed={mode === "claim"} onClick={() => setMode("claim")}>
              It&rsquo;s on Nearby
            </button>
            <button type="button" aria-pressed={mode === "add"} onClick={() => setMode("add")}>
              It&rsquo;s missing
            </button>
          </div>
          {!member ? (
            <JoinPrompt
              action={mode === "add" ? "add a place" : "claim a place"}
              next={mode === "add" ? "/business?add=1" : `/business${wanted ? `?claim=${encodeURIComponent(wanted)}` : ""}`}
            />
          ) : mode === "add" ? (
            <AddPlaceForm onDone={() => window.scrollTo({ top: 0 })} />
          ) : (
            <ClaimPicker wanted={wanted} />
          )}
        </>
      ) : null}

      <section className="settings-group" aria-labelledby="biz-how">
        <h2 id="biz-how">How it goes</h2>
        <ol className="biz-steps">
          {STEPS.map((step) => (
            <li key={step.title}>
              <Glyph id={step.glyph} />
              <span>
                <strong>{step.title}</strong>
                <small>{step.text}</small>
              </span>
            </li>
          ))}
        </ol>
      </section>
      <p className="fine">
        It&rsquo;s free. Your name and phone stay between you and the Nearby team. <a href={toHref("/privacy")}>Privacy</a>
      </p>
    </main>
  );
}

function ClaimPicker({ wanted }: { wanted: string | null }) {
  const state = useBusiness();
  const added = useAddedSpots();
  const verified = useVerified();
  const [pickedId, setPickedId] = useState<string | null>(wanted);
  const [query, setQuery] = useState("");
  const place = findPlace(state, pickedId);
  const hits = query.trim().length >= 2 ? searchSpots(query, 24, added).filter(canClaim).slice(0, 6) : [];

  if (place) {
    const open = state.myClaims.some((claim) => claim.placeId === place.id && claim.status !== "declined");
    return (
      <>
        <PlaceRow place={place}>
          <button type="button" className="text-btn" onClick={() => setPickedId(null)}>
            Change
          </button>
        </PlaceRow>
        {open ? (
          <p className="cm-note">You&rsquo;ve claimed this one. It&rsquo;s under your places.</p>
        ) : verified.has(place.id) ? (
          <p className="cm-note">This place already has a verified owner.</p>
        ) : !canClaim(place) ? (
          <p className="cm-note">This one belongs to everybody, so nobody can claim it.</p>
        ) : (
          <ClaimForm place={place} onDone={() => { setPickedId(null); setQuery(""); window.scrollTo({ top: 0 }); }} />
        )}
      </>
    );
  }

  return (
    <div className="cm-form">
      <label className="cm-field">
        <span>Find your place</span>
        <span className="biz-search">
          <Search size={20} strokeWidth={2.4} aria-hidden />
          <input
            className="cm-input"
            type="search"
            value={query}
            autoComplete="off"
            placeholder="Its name, or the neighbourhood"
            onChange={(event) => setQuery(event.target.value)}
          />
        </span>
      </label>
      {hits.length > 0 ? (
        <div className="settings-list biz-hits">
          {hits.map((spot) => (
            <button key={spot.id} type="button" className="settings-row" onClick={() => setPickedId(spot.id)}>
              <SpotFlyer spot={spot} className="is-thumb" />
              <span className="settings-copy">
                <strong>{spot.name}</strong>
                <small>{[kindLabels(spot)[0], spot.area, cityInfo(spot.city).label].filter(Boolean).join(" · ")}</small>
              </span>
              {verified.has(spot.id) ? <VerifiedMark /> : null}
            </button>
          ))}
        </div>
      ) : query.trim().length >= 2 ? (
        <p className="fine">Can&rsquo;t find it? Tap &ldquo;It&rsquo;s missing&rdquo; and add it.</p>
      ) : null}
    </div>
  );
}

function PlaceRow({ place, children }: { place: Spot; children?: React.ReactNode }) {
  return (
    <div className="biz-place">
      <SpotFlyer spot={place} className="is-thumb" />
      <span className="settings-copy">
        <strong>{place.name}</strong>
        <small>{[kindLabels(place)[0], place.area, cityInfo(place.city).label].filter(Boolean).join(" · ")}</small>
      </span>
      {children}
    </div>
  );
}

async function run(work: Promise<Result<null>>, done: string) {
  const result = await work;
  showToast(result.ok ? done : result.error);
}

/** What this person sent in, with the code to read out while a claim waits. */
function MyPlaces() {
  const { myClaims, myListings } = useBusiness();
  const claimed = new Set(myClaims.filter((claim) => claim.status !== "declined").map((claim) => claim.placeId));
  const alone = myListings.filter((listing) => !claimed.has(`b-${listing.id}`));
  if (myClaims.length === 0 && alone.length === 0) return null;
  return (
    <section className="settings-group" aria-labelledby="biz-mine">
      <h2 id="biz-mine">Your places</h2>
      <ul className="biz-cards">
        {myClaims.map((claim) => (
          <MyClaim key={claim.id} claim={claim} />
        ))}
        {alone.map((listing) => (
          <MyListing key={listing.id} listing={listing} />
        ))}
      </ul>
    </section>
  );
}

function MyClaim({ claim }: { claim: Claim }) {
  const state = useBusiness();
  const verified = useVerified().get(claim.placeId);
  const place = findPlace(state, claim.placeId);
  const [editing, setEditing] = useState(false);
  const [sure, setSure] = useState(false);
  const live = claim.status === "verified";

  return (
    <li className="biz-card">
      {place ? (
        <PlaceRow place={place}>{live ? <VerifiedMark label /> : <span className="plug-pill">{claim.status === "pending" ? "Waiting" : "Not this time"}</span>}</PlaceRow>
      ) : null}
      {claim.status === "pending" ? (
        <div className="biz-code">
          <p>When we call the place, read us this:</p>
          <strong className="tabular" aria-label={claim.code.split("").join(" ")}>
            {claim.code.slice(0, 3)} {claim.code.slice(3)}
          </strong>
        </div>
      ) : null}
      {claim.status === "declined" ? <p className="biz-told">{DECLINE_REASONS.find((item) => item.id === (claim.reason ?? "other"))?.told}</p> : null}
      {live && editing ? (
        <OwnerForm
          placeId={claim.placeId}
          details={verified ?? { hours: null, phone: null, website: null, instagram: null }}
          onDone={() => setEditing(false)}
        />
      ) : null}
      {sure ? (
        <div className="cm-form-foot">
          <span className="cm-count">{live ? "This takes your badge down." : "Take this claim back?"}</span>
          <button type="button" className="btn-secondary" onClick={() => setSure(false)}>
            Keep it
          </button>
          <button type="button" className="btn-secondary biz-no" onClick={() => void run(business.dropClaim(claim.id), "Gone.")}>
            {live ? "Give it up" : "Take it back"}
          </button>
        </div>
      ) : editing ? null : (
        <div className="cm-actions">
          {live ? (
            <>
              <button type="button" className="cm-action" onClick={() => setEditing(true)}>
                Update details
              </button>
              {place ? (
                <a className="cm-action" href={toHref(spotHref(place))}>
                  See it
                </a>
              ) : null}
            </>
          ) : null}
          <button
            type="button"
            className="cm-action"
            onClick={() => (claim.status === "declined" ? void run(business.dropClaim(claim.id), "Cleared.") : setSure(true))}
          >
            {live ? "Give it up" : claim.status === "pending" ? "Take it back" : "Clear"}
          </button>
        </div>
      )}
    </li>
  );
}

function MyListing({ listing }: { listing: Listing }) {
  const state = useBusiness();
  const place = findPlace(state, `b-${listing.id}`);
  if (!place) return null;
  return (
    <li className="biz-card">
      <PlaceRow place={place}>
        <span className="plug-pill">{listing.status === "live" ? "Live" : listing.status === "pending" ? "Waiting" : "Not this time"}</span>
      </PlaceRow>
      <div className="cm-actions">
        {listing.status === "live" ? (
          <a className="cm-action" href={toHref(spotHref(place))}>
            See it
          </a>
        ) : (
          <button type="button" className="cm-action" onClick={() => void run(business.dropListing(listing.id), "Gone.")}>
            {listing.status === "pending" ? "Take it back" : "Clear"}
          </button>
        )}
      </div>
    </li>
  );
}
