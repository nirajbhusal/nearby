"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, List, Map as MapIcon, Share } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { MapBoundary } from "@/components/MapBoundary";
import { SaveButton } from "@/components/SaveButton";
import { PlaceReviews, RateLine } from "@/components/community/PlaceReviews";
import { VerifiedMark } from "@/components/business/VerifiedMark";
import { HappeningList } from "@/components/home/Happenings";
import { DirectionsLink, googleMapsSearch } from "@/components/nepal/NavigateLinks";
import { SiteLink as Link } from "@/components/SiteLink";
import { Peek, PeekEmpty, PeekLoading } from "@/components/peek/Peek";
import { DestinationPicker } from "@/components/spots/DestinationPicker";
import { SpotFlyer } from "@/components/spots/Flyer";
import { SpotList, savedRecord, spotDistance } from "@/components/spots/SpotList";
import type { MapFrame } from "@/components/spots/SpotMap";
import { BUSINESS_ON } from "@/lib/business/backend";
import { canClaim, isAdded, withOwnerDetails } from "@/lib/business/logic";
import { useAddedSpots, useVerified } from "@/lib/business/store";
import { haversineKm } from "@/lib/geo";
import { shareOrCopy } from "@/lib/item-link";
import { homeCityId, type DistanceUnit } from "@/lib/local-profile";
import { effectiveMapScope, readMapScope, subscribeMapScope, writeMapScope } from "@/lib/map-scope";
import { formatUpdated, phoneHref, readableHours } from "@/lib/nepal/format";
import { useProfile, useUnits } from "@/lib/profile-store";
import { bucketInfo, cityInfo, countNoun } from "@/lib/spots/buckets";
import { kindLabels, kmToNearestCity, nearestCity, spotById, spotsNear } from "@/lib/spots/data";
import { readExplorerState, spotHref, writeExplorerSearch, type ExplorerState, type SheetSnap } from "@/lib/spots/query";
import type { Bucket, ExplorerCity, NearSpot, Spot } from "@/lib/spots/types";
import { playSound } from "@/lib/sound";
import { showToast } from "@/lib/toast";

const SpotMap = dynamic(() => import("@/components/spots/SpotMap"), {
  ssr: false,
  loading: () => (
    <div className="spot-map">
      <PeekLoading label="Loading the map" />
    </div>
  ),
});

const SNAPS: SheetSnap[] = ["peek", "half", "full"];

function subscribeDesktop(onChange: () => void) {
  const query = window.matchMedia("(min-width: 1024px)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function frameFor(spots: NearSpot[], scope: "nearby" | "all", city: { lat: number; lng: number }): MapFrame {
  const shown = scope === "nearby" ? spots.slice(0, 12) : spots;
  if (shown.length === 0) return { mode: "point", lng: city.lng, lat: city.lat, zoom: 12 };
  const lats = shown.map((spot) => spot.lat);
  const lngs = shown.map((spot) => spot.lng);
  const pad = 0.002;
  return {
    mode: "bounds",
    bbox: [Math.min(...lngs) - pad, Math.min(...lats) - pad, Math.max(...lngs) + pad, Math.max(...lats) + pad],
    maxZoom: scope === "nearby" ? 15.5 : 14,
  };
}

/** The bucket's places in one city, all of them and the filtered ones, closest first. */
function useSpotsNear(bucket: Bucket, city: ExplorerCity, lat: number, lng: number, filter: string, added: Spot[]) {
  const origin = useMemo(() => ({ lat, lng }), [lat, lng]);
  const everything = useMemo(() => spotsNear(bucket, city, origin, "all", added), [bucket, city, origin, added]);
  const spots = useMemo(() => spotsNear(bucket, city, origin, filter, added), [bucket, city, origin, filter, added]);
  return { origin, everything, spots };
}

/** One bucket on a map and in a list. Every bucket uses this screen. */
export function SpotExplorer({ bucket }: { bucket: Bucket }) {
  const info = bucketInfo(bucket);
  const router = useRouter();
  const searchParams = useSearchParams();
  const state = useMemo(() => readExplorerState(bucket, searchParams), [bucket, searchParams]);
  const profile = useProfile();
  const unit = useUnits();
  const savedScope = useSyncExternalStore(subscribeMapScope, readMapScope, () => "nearby" as const);
  const scope = effectiveMapScope(searchParams.has("scope"), state.scope, savedScope);
  const desktop = useSyncExternalStore(subscribeDesktop, () => window.matchMedia("(min-width: 1024px)").matches, () => false);

  const added = useAddedSpots();
  const picked = spotById(state.id) ?? added.find((spot) => spot.id === state.id) ?? null;
  const selected = picked?.bucket === bucket ? picked : null;
  const cityId = selected?.city ?? state.city ?? homeCityId(profile);
  const city = cityInfo(cityId);
  const originLat = state.lat ?? city.lat;
  const originLng = state.lng ?? city.lng;
  const { origin, everything, spots } = useSpotsNear(bucket, cityId, originLat, originLng, state.filter, added);
  const selectedSpot: NearSpot | null = selected
    ? { ...selected, distanceKm: haversineKm(origin.lat, origin.lng, selected.lat, selected.lng) }
    : null;
  const mapSpots = selected && !spots.some((spot) => spot.id === selected.id) ? everything : spots;

  const sheet: SheetSnap = state.sheet ?? "half";
  const [dragged, setDragged] = useState<{ id: string | null; snap: SheetSnap } | null>(null);
  const snap = dragged && dragged.id === state.id ? dragged.snap : sheet;
  const panelRef = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ y: number; snap: SheetSnap; height: number; t: number } | null>(null);
  const movedRef = useRef(false);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [state.id, state.filter, cityId]);

  function replace(partial: Partial<ExplorerState>) {
    // Read the address bar, not this render: a location answer can arrive much later.
    const next = { ...readExplorerState(bucket, new URLSearchParams(window.location.search)), ...partial };
    if (partial.sheet !== undefined || partial.id !== undefined) setDragged(null);
    router.replace(`${info.href}${writeExplorerSearch(next)}`, { scroll: false });
  }

  function locate() {
    if (!navigator.geolocation) {
      showToast("This browser can't share a location. Pick a destination instead.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const { latitude: lat, longitude: lng } = coords;
        if (kmToNearestCity(lat, lng) > 60) {
          showToast("You're a road trip away. Pick a destination for now.");
          replace({ near: false });
          return;
        }
        replace({ lat, lng, near: true, city: nearestCity(lat, lng), scope: "nearby", id: null, sheet: "half" });
      },
      () => {
        showToast("Couldn't find you. Pick a destination and we'll start there.");
        replace({ near: false });
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  }

  useEffect(() => {
    if (state.near && state.lat == null) locate();
    // Only when the link itself asks for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function open(id: string) {
    replace({ id, sheet: desktop || state.view === "map" ? "half" : null });
  }

  function onHandleDown(event: React.PointerEvent<HTMLButtonElement>) {
    const panel = panelRef.current;
    dragRef.current = { y: event.clientY, snap, height: panel?.getBoundingClientRect().height ?? 0, t: performance.now() };
    movedRef.current = false;
    panel?.classList.add("is-dragging");
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onHandleMove(event: React.PointerEvent<HTMLButtonElement>) {
    const start = dragRef.current;
    if (!start || !panelRef.current) return;
    panelRef.current.style.height = `${Math.min(window.innerHeight - 96, Math.max(96, start.height + start.y - event.clientY))}px`;
  }

  function settle(next: SheetSnap) {
    replace({ sheet: next });
    setDragged({ id: state.id, snap: next });
  }

  function onHandleUp(event: React.PointerEvent<HTMLButtonElement>) {
    const start = dragRef.current;
    dragRef.current = null;
    panelRef.current?.classList.remove("is-dragging");
    if (panelRef.current) panelRef.current.style.height = "";
    if (!start) return;
    const dy = start.y - event.clientY;
    const velocity = dy / Math.max(1, performance.now() - start.t);
    const index = SNAPS.indexOf(start.snap);
    // A plain tap is handled by onClick, which the keyboard also reaches.
    if (Math.abs(dy) < 12 && Math.abs(velocity) < 0.2) return;
    movedRef.current = true;
    if (dy > 28 || velocity > 0.45) settle(SNAPS[Math.min(2, index + 1)]);
    else if (dy < -28 || velocity < -0.45) settle(SNAPS[Math.max(0, index - 1)]);
  }

  const mobileMap = !desktop && state.view === "map";
  const listPage = !desktop && !mobileMap && !selectedSpot;
  const listDetail = !desktop && !mobileMap && Boolean(selectedSpot);

  const viewSwitch = (
    <button
      type="button"
      className="view-switch"
      onClick={() => replace({ view: mobileMap ? "list" : "map", sheet: mobileMap ? null : selectedSpot ? "half" : null })}
    >
      {mobileMap ? <List size={18} strokeWidth={2.2} aria-hidden /> : <MapIcon size={18} strokeWidth={2.2} aria-hidden />}
      {mobileMap ? "List" : "Map"}
    </button>
  );

  const head = (
    <div className="spot-head">
      <div className="spot-shout">
        <h1 className="shout">{info.shout}</h1>
        <p>
          {countNoun(info, spots.length)} {state.near && state.lat != null ? "around you" : cityId === "all" ? "across every destination" : `in ${city.label}`}, closest first
        </p>
      </div>
      <DestinationPicker
        includeAll
        value={cityId}
        onChange={(city) => replace({ city, id: null, lat: null, lng: null, near: false })}
      />
      <div className="spot-controls">{viewSwitch}</div>
    </div>
  );

  const filters = (
    <div className="chip-row" role="group" aria-label={`Kinds of ${info.title.toLowerCase()}`}>
      {[{ id: "all", label: "All" }, ...info.filters].map((item) => {
        const on = state.filter === item.id;
        const count = item.id === "all" ? everything.length : spotsNear(bucket, cityId, origin, item.id, added).length;
        if (count === 0 && !on) return null;
        return (
          <button key={item.id} type="button" className="chip" aria-pressed={on} onClick={() => replace({ filter: item.id, id: null })}>
            {item.label} <span className="chip-count">{count}</span>
          </button>
        );
      })}
    </div>
  );

  const results = (
    <>
      {bucket === "play" && state.filter === "all" ? <HappeningList city={cityId} limit={2} /> : null}
      {spots.length === 0 ? (
        <PeekEmpty>
          <p>{info.empty}</p>
        </PeekEmpty>
      ) : (
        <SpotList spots={spots} unit={unit} selectedId={state.id} onSelect={open} />
      )}
      {BUSINESS_ON ? (
        <p className="biz-ask">
          Know a good one we missed? <Link href="/business?add=1">Add a place</Link>
        </p>
      ) : null}
      <MapCredit />
    </>
  );

  if (listPage) {
    return (
      <main className="spot-page" data-bucket={bucket}>
        {head}
        {filters}
        {results}
      </main>
    );
  }

  if (listDetail && selectedSpot) {
    return (
      <main className="spot-page spot-page-detail" data-bucket={bucket}>
        <div className="spot-detail-bar">
          {viewSwitch}
        </div>
        <SpotDetail
          spot={selectedSpot}
          unit={unit}
          backLabel={info.title}
          onBack={() => replace({ id: null, sheet: null })}
        />
      </main>
    );
  }

  const mapOnly = mobileMap && !selectedSpot;

  return (
    <main className={`spot-stage${mobileMap ? " is-map" : ""}`} data-bucket={bucket}>
      <MapBoundary onList={() => replace({ view: "list", id: null, sheet: null })}>
        <SpotMap
          bucket={bucket}
          spots={mapSpots}
          origin={origin}
          frame={frameFor(spots, scope, city)}
          selectedId={selectedSpot?.id ?? null}
          showYou={state.near && state.lat != null}
          scope={scope}
          onScope={(next) => {
            writeMapScope(next);
            replace({ scope: next, id: null });
          }}
          onSelect={open}
          onLocate={locate}
        />
      </MapBoundary>
      {mobileMap ? <div className="map-list-switch">{viewSwitch}</div> : null}
      {mapOnly ? null : (
        <section ref={panelRef} className="spot-panel" data-snap={snap} data-mode={selectedSpot ? "place" : "list"} aria-label={selectedSpot?.name ?? info.title}>
          <button
            type="button"
            className="sheet-handle"
            aria-label={snap === "full" ? "Shrink the list" : "Pull the list up"}
            onPointerDown={onHandleDown}
            onPointerMove={onHandleMove}
            onPointerUp={onHandleUp}
            onClick={() => {
              // The browser sends a click after a drag too. That drag already settled the sheet.
              if (movedRef.current) {
                movedRef.current = false;
                return;
              }
              playSound("sheet");
              settle(SNAPS[(SNAPS.indexOf(snap) + 1) % SNAPS.length]);
            }}
          >
            <span className="sheet-grab" />
          </button>
          {selectedSpot ? (
            <div className="sheet-body" ref={bodyRef}>
              <SpotDetail
                spot={selectedSpot}
                unit={unit}
                backLabel={mobileMap ? "Map" : info.title}
                onBack={() => replace({ id: null, sheet: mobileMap ? "peek" : "half" })}
              />
            </div>
          ) : (
            <>
              {head}
              {filters}
              <div className="sheet-body" ref={bodyRef}>
                {results}
              </div>
            </>
          )}
        </section>
      )}
    </main>
  );
}

function MapCredit() {
  return (
    <p className="fine credit">
      Places from{" "}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">
        OpenStreetMap contributors
      </a>{" "}
      and venue sites. Things change, so give them a ring before a big night out.
    </p>
  );
}

function siteLabel(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url.replace(/^https?:\/\//, "");
  }
}

function SpotDetail({ spot: listed, unit, backLabel, onBack }: { spot: NearSpot; unit: DistanceUnit; backLabel: string; onBack: () => void }) {
  const verified = useVerified().get(listed.id) ?? null;
  const spot = withOwnerDetails(listed, verified);
  const saved = savedRecord(spot);
  const phone = spot.phone?.split(";")[0].trim() ?? null;
  const call = phoneHref(phone);
  const where = `${spot.name} ${spot.area ?? ""} ${cityInfo(spot.city).label}`;
  const isArea = spot.kinds[0] === "area";
  return (
    <article className="spot-detail">
      <div className="spot-detail-top">
        <button type="button" className="text-btn" onClick={onBack}>
          <ArrowLeft size={18} strokeWidth={2.4} aria-hidden />
          {backLabel}
        </button>
        <button type="button" className="text-btn" onClick={() => void shareOrCopy({ title: spot.name, url: saved.href })}>
          <Share size={17} strokeWidth={2.2} aria-hidden />
          Send to friends
        </button>
      </div>
      <div className="spot-poster">
        <SpotFlyer spot={spot} className="is-big" />
        <div>
          <h2 className="shout">{spot.name}</h2>
          <p>{[spot.area, spotDistance(spot, unit)].filter(Boolean).join(" · ")}</p>
          <RateLine placeId={spot.id} />
        </div>
      </div>
      {spot.line ? <p className="spot-say">{spot.line}</p> : null}
      <p className="tag-row">
        {verified ? <VerifiedMark label /> : null}
        {[...kindLabels(spot), ...spot.perks].map((label) => (
          <span className="tag" key={label}>
            {label}
          </span>
        ))}
        {spot.knownFor ? <span className="tag">Known for {spot.knownFor}</span> : null}
      </p>
      <div className="spot-actions">
        <SaveButton item={saved} full />
        <DirectionsLink lat={spot.lat} lng={spot.lng} name={spot.name} search={spot.approx ? where : null} />
      </div>
      <dl className="spot-facts">
        {spot.hours ? (
          <div>
            <dt>Hours</dt>
            <dd>{readableHours(spot.hours)}</dd>
          </div>
        ) : null}
        {spot.price ? (
          <div>
            <dt>Price</dt>
            <dd>
              {spot.price}
              {spot.priceAsOf ? <small> as of {formatUpdated(spot.priceAsOf)}</small> : null}
            </dd>
          </div>
        ) : null}
        {call ? (
          <div>
            <dt>Call</dt>
            <dd>
              <a href={call}>{phone}</a>
            </dd>
          </div>
        ) : null}
        {spot.website ? (
          <div>
            <dt>Website</dt>
            <dd>
              <a href={spot.website} target="_blank" rel="noopener noreferrer">
                {siteLabel(spot.website)}
              </a>
            </dd>
          </div>
        ) : null}
        {spot.instagram ? (
          <div>
            <dt>Instagram</dt>
            <dd>
              <a href={/^https?:/i.test(spot.instagram) ? spot.instagram : `https://instagram.com/${spot.instagram.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer">
                See the feed
              </a>
            </dd>
          </div>
        ) : null}
        <div>
          <dt>{isArea ? "Explore" : "Photos"}</dt>
          <dd>
            <a href={googleMapsSearch(where)} target="_blank" rel="noopener noreferrer">
              Look it up on Google Maps
            </a>
          </dd>
        </div>
      </dl>
      {spot.approx && !isArea ? <p className="fine">The pin marks the {isAdded(spot.id) ? "town" : "neighbourhood"}, not the front door.</p> : null}
      <PlaceReviews placeId={spot.id} placeName={spot.name} bucket={spot.bucket} next={spotHref(spot)} />
      {BUSINESS_ON && !verified && canClaim(spot) ? (
        <p className="biz-ask">
          Is this your place? <Link href={`/business?claim=${encodeURIComponent(spot.id)}`}>Claim it</Link>
        </p>
      ) : null}
      <MapCredit />
    </article>
  );
}

export function ExplorerFallback({ bucket }: { bucket: Bucket }) {
  const info = bucketInfo(bucket);
  return (
    <main className="spot-page" data-bucket={bucket}>
      <h1 className="sr-only">{info.title}</h1>
      <div className="spot-list-fallback peek-stage" role="status" aria-label={`Loading ${info.title.toLowerCase()}`}>
        <Peek size={84} state="looking" />
      </div>
    </main>
  );
}
