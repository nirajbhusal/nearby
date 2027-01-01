import type { Bucket, CityId } from "@/lib/spots/types";

/** Shapes for places people add, claims on a place, and what a verified owner keeps up to date. */

export type ListingStatus = "pending" | "live" | "declined";

export type Listing = {
  id: string;
  bucket: Bucket;
  kind: string;
  name: string;
  city: CityId;
  area: string | null;
  lat: number;
  lng: number;
  /** The point marks the town or neighbourhood, not the door. */
  approx: boolean;
  line: string | null;
  hours: string | null;
  phone: string | null;
  website: string | null;
  instagram: string | null;
  status: ListingStatus;
  createdAt: string;
};

export type ClaimRole = "owner" | "manager" | "staff";
export type ClaimStatus = "pending" | "verified" | "declined";
export type DeclineReason = "no_answer" | "wrong_code" | "not_business" | "duplicate" | "other";

export type Claim = {
  id: string;
  /** A place from the guide, or `b-` and the id of an added listing. */
  placeId: string;
  memberId: string;
  /** Username of the person who sent it. Only reviewers need it. */
  handle: string;
  role: ClaimRole;
  contactName: string;
  contactPhone: string;
  proof: string;
  /** Shown to the sender and the reviewer. Gone once the claim is answered. */
  code: string;
  status: ClaimStatus;
  reason: DeclineReason | null;
  createdAt: string;
};

/** What a verified owner can keep right. Nulls leave the guide's own details showing. */
export type OwnerDetails = {
  hours: string | null;
  phone: string | null;
  website: string | null;
  instagram: string | null;
};

export type VerifiedPlace = OwnerDetails & { placeId: string; verifiedAt: string };

export type ListingInput = {
  bucket: Bucket;
  kind: string;
  name: string;
  city: CityId;
  area: string;
  /** Null when the person did not share a point: the middle of the town is used. */
  point: { lat: number; lng: number } | null;
  line: string;
  hours: string;
  phone: string;
  website: string;
  instagram: string;
};

export type ClaimInput = { placeId: string; role: ClaimRole; contactName: string; contactPhone: string; proof: string };

export type OwnerInput = { hours: string; phone: string; website: string; instagram: string };

export type BusinessState = {
  /** Live listings, seen by everyone. */
  listings: Listing[];
  verified: VerifiedPlace[];
  /** What this person sent. Kept in memory only, never in the browser's storage. */
  myListings: Listing[];
  myClaims: Claim[];
  reviewer: boolean;
  /** Waiting for an answer. Filled for reviewers only, in memory only. */
  queueListings: Listing[];
  queueClaims: Claim[];
  /** "off" when the database has no business tables yet. */
  status: "idle" | "ready" | "off" | "offline";
};

export const EMPTY_BUSINESS: BusinessState = {
  listings: [],
  verified: [],
  myListings: [],
  myClaims: [],
  reviewer: false,
  queueListings: [],
  queueClaims: [],
  status: "idle",
};
