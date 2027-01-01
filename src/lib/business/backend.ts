"use client";

import {
  businessMessage,
  checkClaim,
  checkDetails,
  checkListing,
  isMissing,
  readClaims,
  readListings,
  readVerified,
} from "@/lib/business/logic";
import { writeBusiness } from "@/lib/business/store";
import type { ClaimInput, DeclineReason, ListingInput, OwnerInput } from "@/lib/business/types";
import { HOSTED } from "@/lib/community/config";
import { getClient } from "@/lib/community/hosted";
import type { Result } from "@/lib/community/types";

/**
 * Adding, claiming and verifying a business. This needs the shared database: a claim
 * that stays on one phone reaches nobody, so without it these calls are switched off.
 * Who may read and change what is decided by `supabase/business.sql`.
 */
export const BUSINESS_ON = HOSTED;

const LISTING_COLUMNS = "id, bucket, kind, name, city, area, lat, lng, approx, line, hours, phone, website, instagram, status, created_at";
const CLAIM_COLUMNS =
  "id, place_id, member_id, role, contact_name, contact_phone, proof, code, status, reason, created_at, sender:profiles!business_claims_member_id_fkey(handle)";
/** Enough for an early guide. Supabase returns at most 1000 rows for one request. */
const MOST = 1000;

type ServerError = { message?: string; code?: string };

function fail<T>(error: unknown, fallback: string): Result<T> {
  const known = typeof error === "object" && error !== null ? (error as ServerError) : { message: String(error) };
  return { ok: false, error: businessMessage(known, fallback) };
}

/** Each load gets a number, so a slow older answer never replaces a newer one. */
let turn = 0;

async function loadPublic(): Promise<void> {
  const supabase = await getClient();
  const [listings, verified] = await Promise.all([
    supabase.from("business_listings").select(LISTING_COLUMNS).eq("status", "live").order("created_at", { ascending: false }).limit(MOST),
    supabase
      .from("verified_places")
      .select("place_id, verified_at, hours, phone, website, instagram")
      .order("verified_at", { ascending: false })
      .limit(MOST),
  ]);
  const error = listings.error ?? verified.error;
  if (error) throw error;
  writeBusiness({ listings: readListings(listings.data), verified: readVerified(verified.data), status: "ready" });
}

const NOTHING_PRIVATE = { myListings: [], myClaims: [], reviewer: false, queueListings: [], queueClaims: [] };

/** What this person sent, and the waiting list when they are a reviewer. */
async function loadPrivate(): Promise<void> {
  const mine = ++turn;
  const supabase = await getClient();
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth.session?.user.id ?? null;
  if (!userId) {
    writeBusiness(NOTHING_PRIVATE);
    return;
  }
  const [listings, ids, claims, reviewer] = await Promise.all([
    supabase.from("business_listings").select(LISTING_COLUMNS).order("created_at", { ascending: false }).limit(MOST),
    supabase.rpc("my_business_listings"),
    supabase.from("business_claims").select(CLAIM_COLUMNS).order("created_at", { ascending: false }).limit(MOST),
    supabase.rpc("is_reviewer"),
  ]);
  const error = listings.error ?? ids.error ?? claims.error ?? reviewer.error;
  if (error) throw error;
  if (mine !== turn) return;
  const sent = new Set(Array.isArray(ids.data) ? ids.data.map(String) : []);
  const allListings = readListings(listings.data);
  const allClaims = readClaims(claims.data);
  const isReviewer = reviewer.data === true;
  writeBusiness({
    myListings: allListings.filter((row) => sent.has(row.id)),
    myClaims: allClaims.filter((row) => row.memberId === userId),
    reviewer: isReviewer,
    // Oldest first, so nobody waits behind a newer one.
    queueListings: isReviewer ? allListings.filter((row) => row.status === "pending").reverse() : [],
    queueClaims: isReviewer ? allClaims.filter((row) => row.status === "pending").reverse() : [],
  });
}

async function guarded(work: () => Promise<void>): Promise<void> {
  if (!BUSINESS_ON) return;
  try {
    await work();
  } catch (error) {
    // Offline keeps the last saved places. Missing tables switch this part off.
    const missing = typeof error === "object" && error !== null && isMissing(error as ServerError);
    writeBusiness({ status: missing ? "off" : "offline" });
  }
}

/** Runs on every page: the places people added and the verified marks. */
export function startBusiness(): void {
  void guarded(loadPublic);
}

/** Runs on the business page, and after every change. */
export async function refreshBusiness(): Promise<void> {
  await guarded(async () => {
    await Promise.all([loadPublic(), loadPrivate()]);
  });
}

async function send(
  work: () => PromiseLike<{ error: ServerError | null }>,
  fallback: string,
): Promise<Result<null>> {
  if (!BUSINESS_ON) return { ok: false, error: "Business listings aren't switched on yet." };
  try {
    const { error } = await work();
    if (error) return fail(error, fallback);
    await refreshBusiness();
    return { ok: true, value: null };
  } catch (error) {
    return fail(error, fallback);
  }
}

export const business = {
  /** Returns the new place's id, so the person who runs it can claim it in the next step. */
  async addListing(input: ListingInput): Promise<Result<string>> {
    const draft = checkListing(input);
    if (!draft.ok) return draft;
    if (!BUSINESS_ON) return { ok: false, error: "Business listings aren't switched on yet." };
    try {
      const supabase = await getClient();
      const { data, error } = await supabase.from("business_listings").insert(draft.value).select("id").single();
      if (error || !data) return fail(error, "Could not add that place. Try again.");
      await refreshBusiness();
      return { ok: true, value: `b-${String(data.id)}` };
    } catch (error) {
      return fail(error, "Could not add that place. Try again.");
    }
  },

  async claim(input: ClaimInput): Promise<Result<null>> {
    const draft = checkClaim(input);
    if (!draft.ok) return draft;
    const { placeId, role, contactName, contactPhone, proof } = draft.value;
    return send(async () => {
      const supabase = await getClient();
      return supabase
        .from("business_claims")
        .insert({ place_id: placeId, role, contact_name: contactName, contact_phone: contactPhone, proof: proof || null });
    }, "Could not send that claim. Try again.");
  },

  /** Takes back a claim. On a verified place this also takes the badge down. */
  async dropClaim(claimId: string): Promise<Result<null>> {
    return send(async () => (await getClient()).from("business_claims").delete().eq("id", claimId), "Could not take that back. Try again.");
  },

  async dropListing(listingId: string): Promise<Result<null>> {
    return send(async () => (await getClient()).from("business_listings").delete().eq("id", listingId), "Could not take that back. Try again.");
  },

  async saveDetails(placeId: string, input: OwnerInput): Promise<Result<null>> {
    const draft = checkDetails(input);
    if (!draft.ok) return draft;
    return send(
      async () => (await getClient()).from("verified_places").update(draft.value).eq("place_id", placeId),
      "Could not save that. Try again.",
    );
  },

  async answerListing(listingId: string, verdict: "live" | "declined"): Promise<Result<null>> {
    return send(
      async () => (await getClient()).rpc("review_listing", { listing_id: listingId, verdict }),
      "Could not save that answer. Try again.",
    );
  },

  async answerClaim(claimId: string, verdict: "verified" | "declined", why: DeclineReason | null = null): Promise<Result<null>> {
    return send(
      async () => (await getClient()).rpc("review_claim", { claim_id: claimId, verdict, why }),
      "Could not save that answer. Try again.",
    );
  },
};
