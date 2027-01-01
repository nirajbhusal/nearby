"use client";

import { useState } from "react";
import { LocateFixed } from "lucide-react";
import { DestinationPicker } from "@/components/spots/DestinationPicker";
import { business } from "@/lib/business/backend";
import {
  AREA_MAX,
  CONTACT_MAX,
  HOURS_MAX,
  LINE_MAX,
  LISTING_NAME_MAX,
  PROOF_MAX,
  ROLES,
  WEBSITE_MAX,
  checkClaim,
  inNepal,
  kindsFor,
  parsePoint,
} from "@/lib/business/logic";
import type { ClaimRole, OwnerDetails } from "@/lib/business/types";
import { homeCityId } from "@/lib/local-profile";
import { useProfile } from "@/lib/profile-store";
import { BUCKETS } from "@/lib/spots/buckets";
import { nearestCity } from "@/lib/spots/data";
import type { Bucket, CityId, Spot } from "@/lib/spots/types";
import { showToast } from "@/lib/toast";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="cm-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function FormError({ error }: { error: string | null }) {
  return error ? (
    <p className="cm-error" role="alert">
      {error}
    </p>
  ) : null;
}

type ContactDraft = { role: ClaimRole | null; contactName: string; contactPhone: string; proof: string };
const NO_CONTACT: ContactDraft = { role: null, contactName: "", contactPhone: "", proof: "" };

/** The private half: who you are and how to check. Used by both forms. */
function ContactFields({ value, onChange }: { value: ContactDraft; onChange: (next: ContactDraft) => void }) {
  return (
    <div className="biz-private">
      <p className="biz-private-note">Only the Nearby team sees this part. It never shows on the place.</p>
      <div className="chip-wrap" role="group" aria-label="How you're connected to the place">
        {ROLES.map((role) => (
          <button
            key={role.id}
            type="button"
            className="chip"
            aria-pressed={value.role === role.id}
            onClick={() => onChange({ ...value, role: role.id })}
          >
            {role.label}
          </button>
        ))}
      </div>
      <Field label="Your name">
        <input
          className="cm-input"
          value={value.contactName}
          maxLength={CONTACT_MAX}
          autoComplete="name"
          onChange={(event) => onChange({ ...value, contactName: event.target.value })}
        />
      </Field>
      <Field label="Your phone">
        <input
          className="cm-input"
          type="tel"
          value={value.contactPhone}
          maxLength={20}
          autoComplete="tel"
          placeholder="In case we need you"
          onChange={(event) => onChange({ ...value, contactPhone: event.target.value })}
        />
      </Field>
      <Field label="Where can we find the place's own number? (optional)">
        <textarea
          className="cm-input cm-textarea"
          rows={2}
          value={value.proof}
          maxLength={PROOF_MAX}
          placeholder="Its website, its Facebook or Instagram page, or the sign out front"
          onChange={(event) => onChange({ ...value, proof: event.target.value })}
        />
      </Field>
    </div>
  );
}

/** Claim a place that is already on Nearby. */
export function ClaimForm({ place, onDone }: { place: Spot; onDone: () => void }) {
  const [contact, setContact] = useState<ContactDraft>(NO_CONTACT);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!contact.role) {
      setError("Tell us how you're connected to the place.");
      return;
    }
    setBusy(true);
    const result = await business.claim({ ...contact, role: contact.role, placeId: place.id });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    showToast("Claim sent. Your code is ready.");
    onDone();
  }

  return (
    <form className="cm-form" onSubmit={submit} aria-label={`Claim ${place.name}`}>
      <p className="cm-form-title">So {place.name} is yours?</p>
      <ContactFields value={contact} onChange={setContact} />
      <p className="fine">Once you&rsquo;re verified you can&rsquo;t rate your own place, and any rating you already gave it comes off.</p>
      <FormError error={error} />
      <div className="cm-form-foot">
        <button type="submit" className="btn-primary" disabled={busy}>
          Claim it
        </button>
      </div>
    </form>
  );
}

/** Add a place that is missing. Someone who runs it can claim it in the same go. */
export function AddPlaceForm({ onDone }: { onDone: () => void }) {
  const home = homeCityId(useProfile());
  const [bucket, setBucket] = useState<Bucket>("eat");
  const [kind, setKind] = useState("");
  const [name, setName] = useState("");
  const [pickedCity, setCity] = useState<CityId | null>(null);
  const city = pickedCity ?? home;
  const [area, setArea] = useState("");
  const [pointText, setPointText] = useState("");
  const [locating, setLocating] = useState(false);
  const [line, setLine] = useState("");
  const [details, setDetails] = useState({ hours: "", phone: "", website: "", instagram: "" });
  const [mine, setMine] = useState(false);
  const [contact, setContact] = useState<ContactDraft>(NO_CONTACT);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function locate() {
    if (!("geolocation" in navigator)) {
      showToast("This browser can't share a location.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        if (!inNepal(coords.latitude, coords.longitude)) {
          showToast("That point isn't in Nepal.");
          return;
        }
        setPointText(`${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`);
        setCity(nearestCity(coords.latitude, coords.longitude));
      },
      () => {
        setLocating(false);
        showToast("Couldn't find you. You can leave the point out.");
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const point = pointText.trim() ? parsePoint(pointText) : null;
    if (pointText.trim() && !point) {
      setError("The map point should look like 27.71539, 85.31234.");
      return;
    }
    // The private half is checked first, so a place is never added with a claim that cannot be sent.
    if (mine) {
      if (!contact.role) {
        setError("Tell us how you're connected to the place.");
        return;
      }
      const draft = checkClaim({ ...contact, role: contact.role, placeId: "new" });
      if (!draft.ok) {
        setError(draft.error);
        return;
      }
    }
    setBusy(true);
    const added = await business.addListing({ bucket, kind, name, city, area, point, line, ...details });
    if (!added.ok) {
      setBusy(false);
      setError(added.error);
      return;
    }
    const claimed = mine && contact.role ? await business.claim({ ...contact, role: contact.role, placeId: added.value }) : null;
    setBusy(false);
    setError(null);
    if (claimed && !claimed.ok) showToast(`The place is in, but the claim isn't: ${claimed.error}`);
    else showToast(claimed ? "Sent. Your code is ready." : "Sent. It goes live once we've had a look.");
    onDone();
  }

  const detail = (key: keyof typeof details) => ({
    className: "cm-input",
    value: details[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => setDetails({ ...details, [key]: event.target.value }),
  });

  return (
    <form className="cm-form" onSubmit={submit} aria-label="Add a place">
      <p className="cm-form-title">What are we missing?</p>
      <Field label="Name of the place">
        <input className="cm-input" value={name} maxLength={LISTING_NAME_MAX} autoComplete="off" onChange={(event) => setName(event.target.value)} />
      </Field>
      <div className="cm-field">
        <span id="add-bucket">People go there to</span>
        <div className="chip-wrap" role="group" aria-labelledby="add-bucket">
          {BUCKETS.map((item) => (
            <button
              key={item.id}
              type="button"
              className="chip"
              aria-pressed={bucket === item.id}
              onClick={() => {
                setBucket(item.id);
                setKind("");
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <div className="cm-field">
        <span id="add-kind">What kind of place?</span>
        <div className="chip-wrap" role="group" aria-labelledby="add-kind">
          {kindsFor(bucket).map((item) => (
            <button key={item.id} type="button" className="chip" aria-pressed={kind === item.id} onClick={() => setKind(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <div className="cm-field">
        <span>Town</span>
        <DestinationPicker label="Town" value={city} onChange={(next) => next !== "all" && setCity(next)} />
      </div>
      <Field label="Neighbourhood or street">
        <input className="cm-input" value={area} maxLength={AREA_MAX} autoComplete="off" onChange={(event) => setArea(event.target.value)} />
      </Field>
      <div className="cm-field">
        <span id="add-point">Point on the map (optional)</span>
        <div className="cm-row">
          <input
            className="cm-input biz-point"
            aria-labelledby="add-point"
            value={pointText}
            maxLength={60}
            inputMode="text"
            autoComplete="off"
            placeholder="27.71539, 85.31234"
            onChange={(event) => setPointText(event.target.value)}
          />
          <button type="button" className="btn-secondary cm-locate" onClick={locate} disabled={locating}>
            <LocateFixed size={16} strokeWidth={2.2} aria-hidden />
            {locating ? "Finding" : "I'm there now"}
          </button>
        </div>
      </div>
      <Field label="Sell it in one line (optional)">
        <input className="cm-input" value={line} maxLength={LINE_MAX} autoComplete="off" onChange={(event) => setLine(event.target.value)} />
      </Field>
      <Field label="Hours (optional)">
        <input {...detail("hours")} maxLength={HOURS_MAX} placeholder="Daily 10:00 to 21:00" autoComplete="off" />
      </Field>
      <Field label="Phone people can call (optional, public)">
        <input {...detail("phone")} type="tel" maxLength={20} autoComplete="off" />
      </Field>
      <Field label="Website (optional)">
        <input {...detail("website")} inputMode="url" maxLength={WEBSITE_MAX} autoCapitalize="none" autoComplete="off" spellCheck={false} />
      </Field>
      <Field label="Instagram (optional)">
        <input {...detail("instagram")} maxLength={80} placeholder="@name" autoCapitalize="none" autoComplete="off" spellCheck={false} />
      </Field>
      <label className="cm-check">
        <input type="checkbox" checked={mine} onChange={(event) => setMine(event.target.checked)} />
        <span>I run this place. Claim it for me too.</span>
      </label>
      {mine ? <ContactFields value={contact} onChange={setContact} /> : null}
      <FormError error={error} />
      <div className="cm-form-foot">
        <button type="submit" className="btn-primary" disabled={busy}>
          Send it in
        </button>
      </div>
    </form>
  );
}

/** What a verified owner keeps right. Empty boxes leave the guide's own details showing. */
export function OwnerForm({ placeId, details, onDone }: { placeId: string; details: OwnerDetails; onDone: () => void }) {
  const [draft, setDraft] = useState({
    hours: details.hours ?? "",
    phone: details.phone ?? "",
    website: details.website ?? "",
    instagram: details.instagram ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const bind = (key: keyof typeof draft) => ({
    className: "cm-input",
    value: draft[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, [key]: event.target.value }),
  });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await business.saveDetails(placeId, draft);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    showToast("Saved. Everyone sees it now.");
    onDone();
  }

  return (
    <form className="biz-owner" onSubmit={submit} aria-label="Your place's details">
      <Field label="Hours">
        <input {...bind("hours")} maxLength={HOURS_MAX} placeholder="Daily 10:00 to 21:00" autoComplete="off" />
      </Field>
      <Field label="Phone people can call">
        <input {...bind("phone")} type="tel" maxLength={20} autoComplete="off" />
      </Field>
      <Field label="Website">
        <input {...bind("website")} inputMode="url" maxLength={WEBSITE_MAX} autoCapitalize="none" autoComplete="off" spellCheck={false} />
      </Field>
      <Field label="Instagram">
        <input {...bind("instagram")} maxLength={80} placeholder="@name" autoCapitalize="none" autoComplete="off" spellCheck={false} />
      </Field>
      <FormError error={error} />
      <div className="cm-form-foot">
        <button type="button" className="btn-secondary" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="btn-primary" disabled={busy}>
          Save
        </button>
      </div>
    </form>
  );
}
