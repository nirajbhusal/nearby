import type {
  BusinessState,
  Claim,
  ClaimInput,
  ClaimRole,
  DeclineReason,
  Listing,
  ListingInput,
  OwnerDetails,
  OwnerInput,
  VerifiedPlace,
} from "@/lib/business/types";
import { cleanLine, cleanText } from "@/lib/community/logic";
import type { Result } from "@/lib/community/types";
import { bucketInfo, cityInfo, isBucket, isCityId } from "@/lib/spots/buckets";
import type { Bucket, Spot } from "@/lib/spots/types";

/** Pure rules for business listings and claims. The database checks the same things again. */

export const LISTING_NAME_MAX = 80;
export const AREA_MAX = 60;
export const LINE_MAX = 140;
export const HOURS_MAX = 80;
export const WEBSITE_MAX = 200;
export const CONTACT_MAX = 60;
export const PROOF_MAX = 300;

export const ROLES: { id: ClaimRole; label: string }[] = [
  { id: "owner", label: "I own it" },
  { id: "manager", label: "I manage it" },
  { id: "staff", label: "I work there" },
];

export const DECLINE_REASONS: { id: DeclineReason; label: string; told: string }[] = [
  { id: "no_answer", label: "No answer", told: "We called and nobody picked up. Send it again and we'll have another go." },
  { id: "wrong_code", label: "Wrong code", told: "The code didn't match when we called. Send a new claim to get a fresh one." },
  { id: "not_business", label: "Not a business", told: "This spot isn't a business anyone can claim." },
  { id: "duplicate", label: "Duplicate", told: "We already have this one." },
  { id: "other", label: "Something else", told: "We couldn't confirm this one." },
];

/** Kinds a person can pick for a new place. Neighbourhoods, squares and sunsets have no owner. */
const NOT_A_BUSINESS = new Set(["area", "park", "sunset"]);

export function kindsFor(bucket: Bucket): { id: string; label: string }[] {
  return bucketInfo(bucket).filters.filter((filter) => !NOT_A_BUSINESS.has(filter.id));
}

/** A park or a neighbourhood cannot be claimed. A rooftop bar with a sunset can. */
export function canClaim(spot: Pick<Spot, "kinds">): boolean {
  return spot.kinds.some((kind) => !NOT_A_BUSINESS.has(kind));
}

export const LISTING_PREFIX = "b-";

export function isAdded(placeId: string): boolean {
  return placeId.startsWith(LISTING_PREFIX);
}

function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

function fail<T>(error: string): Result<T> {
  return { ok: false, error };
}

const PHONE = /^\+?[0-9][0-9 ()-]{5,18}$/;

export function phoneProblem(value: string): string | null {
  const digits = value.replace(/\D/g, "");
  return PHONE.test(value) && digits.length >= 7 && digits.length <= 15 ? null : "That phone number doesn't look right.";
}

/** Adds https:// when it is missing. Only plain web addresses pass. */
export function normalizeWebsite(value: string): string | null {
  const raw = value.trim();
  if (!raw) return null;
  const full = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(full);
    if ((url.protocol !== "https:" && url.protocol !== "http:") || !url.hostname.includes(".") || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

/** Takes a name, an @name or a profile link, and returns the bare name. */
export function normalizeInstagram(value: string): string | null {
  const raw = value
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/^(www\.)?instagram\.com\//i, "")
    .replace(/^@+/, "")
    .replace(/[/?#].*$/, "");
  return /^[A-Za-z0-9._]{1,30}$/.test(raw) ? raw : null;
}

/** The four public details, checked. Empty ones become null. */
export function checkDetails(input: OwnerInput): Result<OwnerDetails> {
  const hours = cleanLine(input.hours).slice(0, HOURS_MAX) || null;
  if (hours && hours.length < 2) return fail("Write the hours like 10:00 to 21:00.");
  const phone = cleanLine(input.phone) || null;
  if (phone) {
    const problem = phoneProblem(phone);
    if (problem) return fail(problem);
  }
  const website = normalizeWebsite(input.website);
  if (input.website.trim() && (!website || website.length > WEBSITE_MAX)) return fail("That web address doesn't look right.");
  const instagram = normalizeInstagram(input.instagram);
  if (input.instagram.trim() && !instagram) return fail("That Instagram name doesn't look right.");
  return ok({ hours, phone, website, instagram });
}

export function inNepal(lat: number, lng: number): boolean {
  return lat >= 26.3 && lat <= 30.5 && lng >= 80 && lng <= 88.3;
}

/** Reads "27.71539, 85.31234" as copied from a maps app. */
export function parsePoint(value: string): { lat: number; lng: number } | null {
  const match = value.trim().match(/^\(?\s*(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)\s*\)?$/);
  if (!match) return null;
  const point = { lat: Number(match[1]), lng: Number(match[2]) };
  return inNepal(point.lat, point.lng) ? point : null;
}

export type NewListing = Omit<Listing, "id" | "status" | "createdAt">;

export function checkListing(input: ListingInput): Result<NewListing> {
  const name = cleanLine(input.name).slice(0, LISTING_NAME_MAX);
  if (name.length < 2) return fail("What's the place called?");
  if (!isBucket(input.bucket)) return fail("Pick what people do there.");
  if (!kindsFor(input.bucket).some((kind) => kind.id === input.kind)) return fail("Pick what kind of place it is.");
  if (!isCityId(input.city)) return fail("Pick the town.");
  const area = cleanLine(input.area).slice(0, AREA_MAX) || null;
  if (!area || area.length < 2) return fail("Add the neighbourhood or street, so people can find it.");
  if (input.point && !inNepal(input.point.lat, input.point.lng)) return fail("That point isn't in Nepal.");
  const line = cleanLine(input.line).slice(0, LINE_MAX) || null;
  if (line && line.length < 2) return fail("Say a little more about the place.");
  const details = checkDetails(input);
  if (!details.ok) return details;
  const city = cityInfo(input.city);
  return ok({
    bucket: input.bucket,
    kind: input.kind,
    name,
    city: input.city,
    area,
    lat: input.point?.lat ?? city.lat,
    lng: input.point?.lng ?? city.lng,
    approx: !input.point,
    line,
    ...details.value,
  });
}

export function checkClaim(input: ClaimInput): Result<ClaimInput> {
  if (!input.placeId) return fail("Pick the place first.");
  if (!ROLES.some((role) => role.id === input.role)) return fail("Tell us how you're connected to the place.");
  const contactName = cleanLine(input.contactName).slice(0, CONTACT_MAX);
  if (contactName.length < 2) return fail("Add your name.");
  const contactPhone = cleanLine(input.contactPhone);
  if (!contactPhone) return fail("Add a phone number we can reach you on.");
  const problem = phoneProblem(contactPhone);
  if (problem) return fail(problem);
  const proof = cleanText(input.proof).slice(0, PROOF_MAX);
  return ok({ placeId: input.placeId, role: input.role, contactName, contactPhone, proof });
}

// ------------------------------------------------ rows from the database

type Row = Record<string, unknown>;

function isRow(value: unknown): value is Row {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function stamp(value: unknown): string {
  const time = new Date(str(value)).getTime();
  return Number.isFinite(time) ? new Date(time).toISOString() : "";
}

/** People typed these, so each one is checked again before it can become a link. */
function readDetails(row: Row): OwnerDetails {
  const phone = cleanLine(str(row.phone));
  return {
    hours: cleanLine(str(row.hours)).slice(0, HOURS_MAX) || null,
    phone: phone && !phoneProblem(phone) ? phone : null,
    website: normalizeWebsite(str(row.website)),
    instagram: normalizeInstagram(str(row.instagram)),
  };
}

export function readListings(rows: unknown): Listing[] {
  return (Array.isArray(rows) ? rows : []).filter(isRow).flatMap((row): Listing[] => {
    const { bucket, city } = row;
    const kind = str(row.kind);
    const status = str(row.status);
    const lat = Number(row.lat);
    const lng = Number(row.lng);
    const name = cleanLine(str(row.name)).slice(0, LISTING_NAME_MAX);
    if (!str(row.id) || !name || !isBucket(bucket) || !isCityId(city) || !inNepal(lat, lng)) return [];
    if (!bucketInfo(bucket).filters.some((filter) => filter.id === kind)) return [];
    if (status !== "pending" && status !== "live" && status !== "declined") return [];
    return [
      {
        id: str(row.id),
        bucket,
        kind,
        name,
        city,
        area: cleanLine(str(row.area)).slice(0, AREA_MAX) || null,
        lat,
        lng,
        approx: row.approx !== false,
        line: cleanLine(str(row.line)).slice(0, LINE_MAX) || null,
        ...readDetails(row),
        status,
        createdAt: stamp(row.created_at ?? row.createdAt),
      },
    ];
  });
}

export function readClaims(rows: unknown): Claim[] {
  return (Array.isArray(rows) ? rows : []).filter(isRow).flatMap((row): Claim[] => {
    const role = ROLES.find((item) => item.id === row.role)?.id;
    const status = str(row.status);
    if (!str(row.id) || !str(row.place_id) || !role) return [];
    if (status !== "pending" && status !== "verified" && status !== "declined") return [];
    const sender = Array.isArray(row.sender) ? row.sender[0] : row.sender;
    return [
      {
        id: str(row.id),
        placeId: str(row.place_id),
        memberId: str(row.member_id),
        handle: isRow(sender) ? str(sender.handle) : "",
        role,
        contactName: str(row.contact_name),
        contactPhone: str(row.contact_phone),
        proof: cleanText(str(row.proof)),
        code: str(row.code),
        status,
        reason: DECLINE_REASONS.find((item) => item.id === row.reason)?.id ?? null,
        createdAt: stamp(row.created_at),
      },
    ];
  });
}

export function readVerified(rows: unknown): VerifiedPlace[] {
  return (Array.isArray(rows) ? rows : []).filter(isRow).flatMap((row): VerifiedPlace[] => {
    const placeId = str(row.place_id ?? row.placeId);
    return placeId ? [{ placeId, verifiedAt: stamp(row.verified_at ?? row.verifiedAt), ...readDetails(row) }] : [];
  });
}

/** The public half only, for the copy kept in the browser. Claims and contact details never go there. */
export function parsePublic(raw: string | null): Pick<BusinessState, "listings" | "verified"> {
  if (!raw) return { listings: [], verified: [] };
  try {
    const data: unknown = JSON.parse(raw);
    if (!isRow(data)) return { listings: [], verified: [] };
    return { listings: readListings(data.listings).filter((row) => row.status === "live"), verified: readVerified(data.verified) };
  } catch {
    return { listings: [], verified: [] };
  }
}

// --------------------------------------------------- how places are shown

/** An added listing as an ordinary place, so every screen can show it. */
export function listingSpot(listing: Listing): Spot {
  return {
    id: `${LISTING_PREFIX}${listing.id}`,
    bucket: listing.bucket,
    name: listing.name,
    kinds: [listing.kind],
    city: listing.city,
    area: listing.area,
    lat: listing.lat,
    lng: listing.lng,
    approx: listing.approx,
    hours: listing.hours,
    website: listing.website,
    instagram: listing.instagram,
    phone: listing.phone,
    line: listing.line,
    knownFor: null,
    perks: [],
    price: null,
    priceAsOf: null,
  };
}

/** The owner's details win over the guide's, one by one. */
export function withOwnerDetails<T extends Spot>(spot: T, verified: VerifiedPlace | null | undefined): T {
  if (!verified) return spot;
  return {
    ...spot,
    hours: verified.hours ?? spot.hours,
    phone: verified.phone ?? spot.phone,
    website: verified.website ?? spot.website,
    instagram: verified.instagram ?? spot.instagram,
  };
}

/** Plain words for what the server said about a listing or a claim. */
export function businessMessage(error: { message?: string; code?: string } | null | undefined, fallback: string): string {
  const message = (error?.message ?? "").toLowerCase();
  const code = error?.code ?? "";
  if (message.includes("failed to fetch") || message.includes("networkerror") || message.includes("load failed")) {
    return "Could not reach Nearby. Check your connection and try again.";
  }
  if (message.includes("already verified")) return "This place already has a verified owner.";
  if (message.includes("too many")) return "That's plenty for one day. Try again tomorrow.";
  if (message.includes("unknown listing")) return "That place isn't live yet.";
  if (message.includes("already answered") || message.includes("gone")) return "Someone already dealt with this one.";
  if (code === "23505") return "You already have a claim on this place.";
  if (isMissing(error)) return "Business listings aren't switched on yet.";
  if (code === "42501" || message.includes("row-level security") || message.includes("permission denied")) return "Log in again to do that.";
  return fallback;
}

/** True when `supabase/business.sql` has not been run yet. */
export function isMissing(error: { message?: string; code?: string } | null | undefined): boolean {
  const code = error?.code ?? "";
  return code === "42P01" || code === "42883" || code === "PGRST205" || code === "PGRST202";
}
