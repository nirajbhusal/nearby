/**
 * Shapes for what people add to Nearby: members, posts, reviews, likes and reports.
 * These are the same rows a hosted backend would store, so the screens do not
 * change when the device backend is swapped for a remote one.
 */

export type Member = {
  id: string;
  name: string;
  /** Lowercase, 3 to 20 characters: letters, digits, underscore. */
  handle: string;
  /** Home group id from `groups.ts`. */
  groupId: string;
  color: string;
  joinedAt: string;
};

export type PostKind = "update" | "food" | "event" | "question";

export type Post = {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorColor: string;
  groupId: string;
  kind: PostKind;
  text: string;
  /** Optional link to a place from the food list. */
  placeId: string | null;
  createdAt: string;
};

export type ReviewTag = "hangout" | "work" | "family" | "budget" | "date";

export type Review = {
  id: string;
  placeId: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorColor: string;
  stars: 1 | 2 | 3 | 4 | 5;
  /** What they ate or drank, optional. */
  dish: string;
  text: string;
  tags: ReviewTag[];
  createdAt: string;
  updatedAt: string;
};

export type TargetType = "post" | "review";

export type Target = { type: TargetType; id: string };

export type ReportReason = "spam" | "rude" | "wrong" | "other";

export type Report = {
  target: Target;
  memberId: string | null;
  reason: ReportReason;
  createdAt: string;
};

export type CommunityState = {
  version: 1;
  members: Member[];
  /** Member signed in on this device, if any. */
  sessionId: string | null;
  posts: Post[];
  reviews: Review[];
  /** Keys of the form `post:<id>:<memberId>` or `review:<id>:<memberId>`. */
  likes: string[];
  reports: Report[];
};

export const EMPTY_COMMUNITY: CommunityState = {
  version: 1,
  members: [],
  sessionId: null,
  posts: [],
  reviews: [],
  likes: [],
  reports: [],
};

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
