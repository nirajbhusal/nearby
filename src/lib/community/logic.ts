import { groupById } from "@/lib/community/groups";
import {
  EMPTY_COMMUNITY,
  type CommunityState,
  type Member,
  type Post,
  type PostKind,
  type Report,
  type ReportReason,
  type Result,
  type Review,
  type ReviewTag,
  type Target,
} from "@/lib/community/types";

/** Pure rules for the community data. No storage and no clock of its own. */

export const POST_MAX = 280;
export const POST_MIN = 3;
export const REVIEW_MAX = 500;
export const DISH_MAX = 40;
export const NAME_MAX = 40;
export const HANDLE_MIN = 3;
export const HANDLE_MAX = 20;
/** At most this many posts inside the window, to slow down flooding. */
export const POST_LIMIT = 5;
export const POST_WINDOW_MS = 10 * 60 * 1000;

export const POST_KINDS: { id: PostKind; label: string; hint: string }[] = [
  { id: "update", label: "Update", hint: "What is happening around you right now?" },
  { id: "food", label: "Food find", hint: "What did you eat, and where?" },
  { id: "event", label: "Event", hint: "What is on, where and when?" },
  { id: "question", label: "Question", hint: "Ask people nearby." },
];

export const REVIEW_TAGS: { id: ReviewTag; label: string }[] = [
  { id: "hangout", label: "Good to hang out" },
  { id: "work", label: "Good for work" },
  { id: "family", label: "Family friendly" },
  { id: "budget", label: "Easy on the wallet" },
  { id: "date", label: "Date spot" },
];

export const REPORT_REASONS: { id: ReportReason; label: string }[] = [
  { id: "spam", label: "Spam or advert" },
  { id: "rude", label: "Rude or hateful" },
  { id: "wrong", label: "Wrong or misleading" },
  { id: "other", label: "Something else" },
];

const POST_KIND_IDS = new Set<string>(POST_KINDS.map((kind) => kind.id));
const TAG_IDS = new Set<string>(REVIEW_TAGS.map((tag) => tag.id));
const REASON_IDS = new Set<string>(REPORT_REASONS.map((reason) => reason.id));

function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

function fail<T>(error: string): Result<T> {
  return { ok: false, error };
}

export function cleanText(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function cleanLine(value: string): string {
  return cleanText(value).replace(/\s*\n\s*/g, " ");
}

export function normalizeHandle(value: string): string {
  return value.trim().replace(/^@+/, "").toLowerCase();
}

export function handleProblem(value: string, taken: string[]): string | null {
  const handle = normalizeHandle(value);
  if (handle.length < HANDLE_MIN) return `Pick a username with at least ${HANDLE_MIN} characters.`;
  if (handle.length > HANDLE_MAX) return `Keep the username to ${HANDLE_MAX} characters.`;
  if (!/^[a-z0-9_]+$/.test(handle)) return "Use only letters, numbers and underscores.";
  if (taken.includes(handle)) return "That username is already used on this phone.";
  return null;
}

export function likeKey(target: Target, memberId: string): string {
  return `${target.type}:${target.id}:${memberId}`;
}

export function currentMember(state: CommunityState): Member | null {
  if (!state.sessionId) return null;
  return state.members.find((member) => member.id === state.sessionId) ?? null;
}

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;

/** Email and password are used only when accounts are shared between phones. */
export type SignUpInput = { name: string; handle: string; groupId: string; color: string; email?: string; password?: string };

/** On the device an account is picked from the list. With shared accounts it is email and password. */
export type SignInInput = { memberId: string } | { email: string; password: string };

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function emailProblem(value: string): string | null {
  const email = normalizeEmail(value);
  if (!email) return "Add your email.";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return "That email does not look right.";
  return null;
}

export function passwordProblem(value: string): string | null {
  if (value.length < PASSWORD_MIN) return `Choose a password with at least ${PASSWORD_MIN} characters.`;
  if (value.length > PASSWORD_MAX) return `Keep the password to ${PASSWORD_MAX} characters.`;
  return null;
}

export function signUp(
  state: CommunityState,
  input: SignUpInput,
  id: string,
  now: Date,
): Result<{ state: CommunityState; member: Member }> {
  const name = cleanLine(input.name).slice(0, NAME_MAX);
  if (name.length < 2) return fail("Add your name, at least 2 characters.");
  const problem = handleProblem(
    input.handle,
    state.members.map((member) => member.handle),
  );
  if (problem) return fail(problem);
  if (!groupById(input.groupId)) return fail("Choose your home area.");
  const member: Member = {
    id,
    name,
    handle: normalizeHandle(input.handle),
    groupId: input.groupId,
    color: input.color,
    joinedAt: now.toISOString(),
  };
  return ok({ state: { ...state, members: [...state.members, member], sessionId: id }, member });
}

export function signIn(state: CommunityState, memberId: string): Result<CommunityState> {
  if (!state.members.some((member) => member.id === memberId)) return fail("That account is not on this phone.");
  return ok({ ...state, sessionId: memberId });
}

export function signOut(state: CommunityState): CommunityState {
  return { ...state, sessionId: null };
}

export type PostInput = { text: string; kind: PostKind; groupId: string; placeId?: string | null };

export function addPost(state: CommunityState, input: PostInput, id: string, now: Date): Result<{ state: CommunityState; post: Post }> {
  const member = currentMember(state);
  if (!member) return fail("Sign up to post.");
  const text = cleanText(input.text);
  if (text.length < POST_MIN) return fail("Write a little more before you post.");
  if (text.length > POST_MAX) return fail(`Keep it to ${POST_MAX} characters.`);
  if (!POST_KIND_IDS.has(input.kind)) return fail("Choose what kind of post this is.");
  if (!groupById(input.groupId)) return fail("Choose an area for this post.");
  const since = now.getTime() - POST_WINDOW_MS;
  const recent = state.posts.filter((post) => post.authorId === member.id && new Date(post.createdAt).getTime() > since);
  if (recent.length >= POST_LIMIT) return fail("That is a lot of posts in a few minutes. Try again shortly.");
  if (recent.some((post) => post.text === text)) return fail("You already posted that.");
  const post: Post = {
    id,
    authorId: member.id,
    authorName: member.name,
    authorHandle: member.handle,
    authorColor: member.color,
    groupId: input.groupId,
    kind: input.kind,
    text,
    placeId: input.placeId ?? null,
    createdAt: now.toISOString(),
  };
  return ok({ state: { ...state, posts: [post, ...state.posts] }, post });
}

export function removePost(state: CommunityState, postId: string): Result<CommunityState> {
  const member = currentMember(state);
  const post = state.posts.find((row) => row.id === postId);
  if (!post) return fail("That post is gone.");
  if (!member || post.authorId !== member.id) return fail("You can only delete your own posts.");
  return ok({
    ...state,
    posts: state.posts.filter((row) => row.id !== postId),
    likes: state.likes.filter((key) => !key.startsWith(`post:${postId}:`)),
  });
}

export type ReviewInput = { placeId: string; stars: number; dish?: string; text?: string; tags?: ReviewTag[] };

/** One review per member per place. Saving again edits it. */
export function saveReview(
  state: CommunityState,
  input: ReviewInput,
  id: string,
  now: Date,
): Result<{ state: CommunityState; review: Review }> {
  const member = currentMember(state);
  if (!member) return fail("Sign up to review.");
  if (!input.placeId) return fail("Choose a place to review.");
  const stars = Math.round(input.stars);
  if (!(stars >= 1 && stars <= 5)) return fail("Tap a star rating from 1 to 5.");
  const text = cleanText(input.text ?? "");
  if (text.length > REVIEW_MAX) return fail(`Keep the review to ${REVIEW_MAX} characters.`);
  const dish = cleanLine(input.dish ?? "").slice(0, DISH_MAX);
  const tags = [...new Set((input.tags ?? []).filter((tag) => TAG_IDS.has(tag)))];
  const existing = state.reviews.find((row) => row.placeId === input.placeId && row.authorId === member.id);
  const stamp = now.toISOString();
  const review: Review = {
    id: existing?.id ?? id,
    placeId: input.placeId,
    authorId: member.id,
    authorName: member.name,
    authorHandle: member.handle,
    authorColor: member.color,
    stars: stars as Review["stars"],
    dish,
    text,
    tags,
    createdAt: existing?.createdAt ?? stamp,
    updatedAt: stamp,
  };
  const others = state.reviews.filter((row) => row.id !== review.id);
  return ok({ state: { ...state, reviews: [review, ...others] }, review });
}

export function removeReview(state: CommunityState, reviewId: string): Result<CommunityState> {
  const member = currentMember(state);
  const review = state.reviews.find((row) => row.id === reviewId);
  if (!review) return fail("That review is gone.");
  if (!member || review.authorId !== member.id) return fail("You can only delete your own review.");
  return ok({
    ...state,
    reviews: state.reviews.filter((row) => row.id !== reviewId),
    likes: state.likes.filter((key) => !key.startsWith(`review:${reviewId}:`)),
  });
}

export function toggleLike(state: CommunityState, target: Target): Result<{ state: CommunityState; liked: boolean }> {
  const member = currentMember(state);
  if (!member) return fail("Sign up to like.");
  const exists =
    target.type === "post"
      ? state.posts.some((post) => post.id === target.id)
      : state.reviews.some((review) => review.id === target.id);
  if (!exists) return fail("That is no longer here.");
  const key = likeKey(target, member.id);
  const liked = !state.likes.includes(key);
  const likes = liked ? [...state.likes, key] : state.likes.filter((row) => row !== key);
  return ok({ state: { ...state, likes }, liked });
}

export function likeCount(state: CommunityState, target: Target): number {
  const prefix = `${target.type}:${target.id}:`;
  return state.likes.reduce((sum, key) => (key.startsWith(prefix) ? sum + 1 : sum), 0);
}

export function hasLiked(state: CommunityState, target: Target): boolean {
  const member = currentMember(state);
  return member ? state.likes.includes(likeKey(target, member.id)) : false;
}

/** A report hides the item for the person who sent it, and is kept for moderators. */
export function addReport(state: CommunityState, target: Target, reason: ReportReason, now: Date): Result<CommunityState> {
  if (!REASON_IDS.has(reason)) return fail("Choose a reason.");
  const memberId = state.sessionId;
  if (state.reports.some((row) => row.target.type === target.type && row.target.id === target.id && row.memberId === memberId)) {
    return ok(state);
  }
  const report: Report = { target, memberId, reason, createdAt: now.toISOString() };
  return ok({ ...state, reports: [...state.reports, report] });
}

export function isHidden(state: CommunityState, target: Target): boolean {
  return state.reports.some(
    (row) => row.target.type === target.type && row.target.id === target.id && row.memberId === state.sessionId,
  );
}

export type FeedScope = { groupId: string | null; city: "kathmandu" | "pokhara" | null };

/** Newest first, minus anything this person reported. */
export function feedPosts(state: CommunityState, scope: FeedScope): Post[] {
  return state.posts
    .filter((post) => !isHidden(state, { type: "post", id: post.id }))
    .filter((post) => {
      if (scope.groupId) return post.groupId === scope.groupId;
      if (scope.city) return groupById(post.groupId)?.city === scope.city;
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function placeReviews(state: CommunityState, placeId: string): Review[] {
  return state.reviews
    .filter((review) => review.placeId === placeId && !isHidden(state, { type: "review", id: review.id }))
    .sort((a, b) => {
      const likes = likeCount(state, { type: "review", id: b.id }) - likeCount(state, { type: "review", id: a.id });
      return likes || b.updatedAt.localeCompare(a.updatedAt);
    });
}

export type PlaceScore = {
  placeId: string;
  count: number;
  /** Plain average, one decimal. Null with no reviews. */
  average: number | null;
  /** Average pulled toward the middle when there are few reviews, used for ranking. */
  ranked: number;
  hangout: number;
};

const PRIOR_MEAN = 3.5;
const PRIOR_WEIGHT = 3;

export function scorePlaces(state: CommunityState): Map<string, PlaceScore> {
  const scores = new Map<string, { sum: number; count: number; hangout: number }>();
  for (const review of state.reviews) {
    const row = scores.get(review.placeId) ?? { sum: 0, count: 0, hangout: 0 };
    row.sum += review.stars;
    row.count += 1;
    if (review.tags.includes("hangout")) row.hangout += 1;
    scores.set(review.placeId, row);
  }
  const out = new Map<string, PlaceScore>();
  for (const [placeId, row] of scores) {
    out.set(placeId, {
      placeId,
      count: row.count,
      average: row.count ? Math.round((row.sum / row.count) * 10) / 10 : null,
      ranked: (PRIOR_MEAN * PRIOR_WEIGHT + row.sum) / (PRIOR_WEIGHT + row.count),
      hangout: row.hangout,
    });
  }
  return out;
}

export function timeAgo(iso: string, now: Date): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "";
  const seconds = Math.max(0, Math.round((now.getTime() - then) / 1000));
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return days === 1 ? "yesterday" : `${days} days ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kathmandu" });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** Read stored JSON defensively. Bad rows are dropped, never trusted. */
export function parseCommunity(raw: string | null): CommunityState {
  if (!raw) return EMPTY_COMMUNITY;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return EMPTY_COMMUNITY;
  }
  if (!isRecord(data)) return EMPTY_COMMUNITY;
  const members: Member[] = (Array.isArray(data.members) ? data.members : []).filter(isRecord).flatMap((row) => {
    const id = str(row.id);
    const handle = str(row.handle);
    if (!id || !handle || !groupById(str(row.groupId))) return [];
    return [{ id, name: str(row.name) || handle, handle, groupId: str(row.groupId), color: str(row.color), joinedAt: str(row.joinedAt) }];
  });
  const posts: Post[] = (Array.isArray(data.posts) ? data.posts : []).filter(isRecord).flatMap((row) => {
    const id = str(row.id);
    const text = cleanText(str(row.text)).slice(0, POST_MAX);
    const kind = str(row.kind);
    if (!id || !text || !POST_KIND_IDS.has(kind) || !groupById(str(row.groupId))) return [];
    return [
      {
        id,
        authorId: str(row.authorId),
        authorName: str(row.authorName),
        authorHandle: str(row.authorHandle),
        authorColor: str(row.authorColor),
        groupId: str(row.groupId),
        kind: kind as PostKind,
        text,
        placeId: str(row.placeId) || null,
        createdAt: str(row.createdAt),
      },
    ];
  });
  const reviews: Review[] = (Array.isArray(data.reviews) ? data.reviews : []).filter(isRecord).flatMap((row) => {
    const id = str(row.id);
    const stars = Number(row.stars);
    if (!id || !str(row.placeId) || !(stars >= 1 && stars <= 5)) return [];
    return [
      {
        id,
        placeId: str(row.placeId),
        authorId: str(row.authorId),
        authorName: str(row.authorName),
        authorHandle: str(row.authorHandle),
        authorColor: str(row.authorColor),
        stars: Math.round(stars) as Review["stars"],
        dish: cleanLine(str(row.dish)).slice(0, DISH_MAX),
        text: cleanText(str(row.text)).slice(0, REVIEW_MAX),
        tags: (Array.isArray(row.tags) ? row.tags : []).filter((tag): tag is ReviewTag => typeof tag === "string" && TAG_IDS.has(tag)),
        createdAt: str(row.createdAt),
        updatedAt: str(row.updatedAt) || str(row.createdAt),
      },
    ];
  });
  const likes = (Array.isArray(data.likes) ? data.likes : []).filter((key): key is string => typeof key === "string");
  const reports: Report[] = (Array.isArray(data.reports) ? data.reports : []).filter(isRecord).flatMap((row) => {
    const target = row.target;
    if (!isRecord(target)) return [];
    const type = str(target.type);
    const reason = str(row.reason);
    if ((type !== "post" && type !== "review") || !str(target.id) || !REASON_IDS.has(reason)) return [];
    return [
      {
        target: { type, id: str(target.id) },
        memberId: str(row.memberId) || null,
        reason: reason as ReportReason,
        createdAt: str(row.createdAt),
      },
    ];
  });
  const sessionId = members.some((member) => member.id === data.sessionId) ? str(data.sessionId) : null;
  return { version: 1, members, sessionId, posts, reviews, likes, reports };
}
