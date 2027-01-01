"use client";

import { useState } from "react";
import { Check, Phone, X } from "lucide-react";
import { SpotFlyer } from "@/components/spots/Flyer";
import { googleMapsSearch } from "@/components/nepal/NavigateLinks";
import { business } from "@/lib/business/backend";
import { DECLINE_REASONS, ROLES, listingSpot } from "@/lib/business/logic";
import { findPlace, useBusiness } from "@/lib/business/store";
import type { Claim, Listing } from "@/lib/business/types";
import type { Result } from "@/lib/community/types";
import { phoneHref } from "@/lib/nepal/format";
import { cityInfo } from "@/lib/spots/buckets";
import { kindLabels } from "@/lib/spots/data";
import type { Spot } from "@/lib/spots/types";
import { showToast } from "@/lib/toast";

/** Everything waiting for an answer. The database shows these rows to reviewers only. */
export function ReviewQueue() {
  const { queueListings, queueClaims } = useBusiness();
  const count = queueListings.length + queueClaims.length;
  return (
    <section className="settings-group" aria-labelledby="biz-queue">
      <h2 id="biz-queue">
        Waiting for you <span className="chip-count">{count}</span>
      </h2>
      {count === 0 ? <p className="cm-note">All caught up. Go have a momo.</p> : null}
      <ul className="biz-cards">
        {queueListings.map((listing) => (
          <ListingCard key={listing.id} listing={listing} />
        ))}
        {queueClaims.map((claim) => (
          <ClaimCard key={claim.id} claim={claim} />
        ))}
      </ul>
    </section>
  );
}

function useAnswer() {
  const [busy, setBusy] = useState(false);
  async function answer(work: () => Promise<Result<null>>, done: string) {
    setBusy(true);
    const result = await work();
    setBusy(false);
    showToast(result.ok ? done : result.error);
  }
  return { busy, answer };
}

function where(place: Spot): string {
  return `${place.name} ${place.area ?? ""} ${cityInfo(place.city).label}`;
}

function Head({ place, what }: { place: Spot; what: string }) {
  return (
    <div className="biz-place">
      <SpotFlyer spot={place} className="is-thumb" />
      <span className="settings-copy">
        <strong>{place.name}</strong>
        <small>{[kindLabels(place)[0], place.area, cityInfo(place.city).label].filter(Boolean).join(" · ")}</small>
      </span>
      <span className="plug-pill">{what}</span>
    </div>
  );
}

function ListingCard({ listing }: { listing: Listing }) {
  const { busy, answer } = useAnswer();
  const place = listingSpot(listing);
  return (
    <li className="biz-card">
      <Head place={place} what="New place" />
      {listing.line ? <p className="biz-told">{listing.line}</p> : null}
      <dl className="biz-facts">
        {listing.hours ? <Fact label="Hours">{listing.hours}</Fact> : null}
        {listing.phone ? <Fact label="Phone">{listing.phone}</Fact> : null}
        {listing.website ? (
          <Fact label="Website">
            <a href={listing.website} target="_blank" rel="noopener noreferrer nofollow">
              {listing.website}
            </a>
          </Fact>
        ) : null}
        {listing.instagram ? <Fact label="Instagram">@{listing.instagram}</Fact> : null}
        <Fact label="Map">
          <a href={googleMapsSearch(where(place))} target="_blank" rel="noopener noreferrer">
            Look it up
          </a>
          {listing.approx ? " (no exact point given)" : ""}
        </Fact>
      </dl>
      <div className="biz-answer">
        <button type="button" className="btn-secondary biz-no" disabled={busy} onClick={() => void answer(() => business.answerListing(listing.id, "declined"), "Turned down.")}>
          <X size={18} strokeWidth={2.4} aria-hidden /> Turn down
        </button>
        <button type="button" className="btn-primary" disabled={busy} onClick={() => void answer(() => business.answerListing(listing.id, "live"), "It's live.")}>
          <Check size={18} strokeWidth={2.6} aria-hidden /> Put it live
        </button>
      </div>
    </li>
  );
}

function ClaimCard({ claim }: { claim: Claim }) {
  const state = useBusiness();
  const { busy, answer } = useAnswer();
  const [declining, setDeclining] = useState(false);
  const place = findPlace(state, claim.placeId);
  // Only the guide's own number counts. One typed in with a new place came from the same person.
  const listed = place && !claim.placeId.startsWith("b-") ? (place.phone?.split(";")[0].trim() ?? null) : null;
  const call = phoneHref(listed);
  return (
    <li className="biz-card">
      {place ? <Head place={place} what="Claim" /> : <p className="biz-told">Unknown place: {claim.placeId}</p>}
      <div className="biz-code is-reviewer">
        <p>Call the place on its own number. They should read you:</p>
        <strong className="tabular">
          {claim.code.slice(0, 3)} {claim.code.slice(3)}
        </strong>
        {call ? (
          <a className="btn-secondary" href={call}>
            <Phone size={18} strokeWidth={2.2} aria-hidden /> {listed}
          </a>
        ) : place ? (
          <a className="btn-secondary" href={googleMapsSearch(where(place))} target="_blank" rel="noopener noreferrer">
            No number in the guide. Look it up
          </a>
        ) : null}
      </div>
      <dl className="biz-facts">
        <Fact label="From">
          {claim.contactName}
          {claim.handle ? ` (@${claim.handle})` : ""}, {ROLES.find((role) => role.id === claim.role)?.label.toLowerCase().replace("i ", "says they ")}
        </Fact>
        <Fact label="Their phone">{claim.contactPhone} (don&rsquo;t use this one to check)</Fact>
        {claim.proof ? <Fact label="They say">{claim.proof}</Fact> : null}
      </dl>
      {declining ? (
        <div className="chip-wrap" role="group" aria-label="Why not?">
          {DECLINE_REASONS.map((reason) => (
            <button key={reason.id} type="button" className="chip" disabled={busy} onClick={() => void answer(() => business.answerClaim(claim.id, "declined", reason.id), "Turned down. Their contact details are gone.")}>
              {reason.label}
            </button>
          ))}
          <button type="button" className="chip" onClick={() => setDeclining(false)}>
            Back
          </button>
        </div>
      ) : (
        <div className="biz-answer">
          <button type="button" className="btn-secondary biz-no" disabled={busy} onClick={() => setDeclining(true)}>
            <X size={18} strokeWidth={2.4} aria-hidden /> Turn down
          </button>
          <button type="button" className="btn-primary" disabled={busy} onClick={() => void answer(() => business.answerClaim(claim.id, "verified"), "Verified. The badge is up.")}>
            <Check size={18} strokeWidth={2.6} aria-hidden /> Code matched
          </button>
        </div>
      )}
    </li>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
