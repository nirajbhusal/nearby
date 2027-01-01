import { parseCommunity } from "@/lib/community/logic";
import type { CommunityState, Report } from "@/lib/community/types";

/**
 * Turns rows from the hosted database into the state the screens read.
 * Pure: no network and no storage. Every row is treated as untrusted and
 * passes through the same checks as data read from the device.
 */

type Row = Record<string, unknown>;

function isRow(value: unknown): value is Row {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/** A joined profile arrives as one object, or as a list holding one. */
function authorOf(row: Row): Row | null {
  const author = Array.isArray(row.author) ? row.author[0] : row.author;
  return isRow(author) ? author : null;
}

/** Only a plain hex colour is used. Anything else falls back to the default avatar colour. */
function color(value: unknown): string {
  const raw = text(value).toLowerCase();
  return /^#[0-9a-f]{6}$/.test(raw) ? raw : "";
}

/** One time format for everything, so sorting by text matches sorting by time. */
function stamp(value: unknown): string {
  const time = new Date(text(value)).getTime();
  return Number.isFinite(time) ? new Date(time).toISOString() : "";
}

function memberFrom(id: string, profile: Row) {
  return {
    id,
    name: text(profile.name),
    handle: text(profile.handle),
    groupId: text(profile.group_id),
    color: color(profile.color),
    joinedAt: stamp(profile.joined_at),
  };
}

export type HostedRows = {
  /** The signed-in person's own profile row, if any. */
  me: unknown;
  posts: unknown[];
  reviews: unknown[];
  likes: unknown[];
  /** Reports this person sent, which keep those items hidden for them. */
  reports: unknown[];
  /** Reports made on this device while signed out. */
  localReports: Report[];
};

export function buildHostedState(rows: HostedRows): CommunityState {
  const members = new Map<string, ReturnType<typeof memberFrom>>();
  const me = isRow(rows.me) && text(rows.me.id) ? memberFrom(text(rows.me.id), rows.me) : null;

  const posts = rows.posts.filter(isRow).map((row) => {
    const author = authorOf(row);
    const authorId = text(row.author_id);
    if (author && authorId) members.set(authorId, memberFrom(authorId, author));
    return {
      id: text(row.id),
      authorId,
      authorName: text(author?.name),
      authorHandle: text(author?.handle),
      authorColor: color(author?.color),
      groupId: text(row.group_id),
      kind: text(row.kind),
      text: text(row.text),
      placeId: text(row.place_id) || null,
      createdAt: stamp(row.created_at),
    };
  });

  const reviews = rows.reviews.filter(isRow).map((row) => {
    const author = authorOf(row);
    const authorId = text(row.author_id);
    if (author && authorId) members.set(authorId, memberFrom(authorId, author));
    return {
      id: text(row.id),
      placeId: text(row.place_id),
      authorId,
      authorName: text(author?.name),
      authorHandle: text(author?.handle),
      authorColor: color(author?.color),
      stars: Number(row.stars),
      dish: text(row.dish),
      text: text(row.text),
      tags: Array.isArray(row.tags) ? row.tags : [],
      createdAt: stamp(row.created_at),
      updatedAt: stamp(row.updated_at),
    };
  });

  const likes = rows.likes.filter(isRow).flatMap((row) => {
    const type = text(row.target_type);
    const id = text(row.target_id);
    const memberId = text(row.member_id);
    return (type === "post" || type === "review") && id && memberId ? [`${type}:${id}:${memberId}`] : [];
  });

  const sent = rows.reports.filter(isRow).map((row) => ({
    target: { type: text(row.target_type), id: text(row.target_id) },
    memberId: me?.id ?? null,
    reason: text(row.reason),
    createdAt: stamp(row.created_at),
  }));
  const local = rows.localReports.filter((row) => row.memberId === null);

  if (me) members.set(me.id, me);

  return parseCommunity(
    JSON.stringify({
      version: 1,
      members: [...members.values()],
      sessionId: me?.id ?? null,
      posts,
      reviews,
      likes,
      reports: [...sent, ...local],
    }),
  );
}

/** Plain words for what the server said. Unknown problems get a general line. */
export function hostedMessage(error: { message?: string; code?: string } | null | undefined, fallback: string): string {
  const message = (error?.message ?? "").toLowerCase();
  const code = error?.code ?? "";
  if (message.includes("failed to fetch") || message.includes("networkerror") || message.includes("load failed")) {
    return "Could not reach Nearby. Check your connection and try again.";
  }
  if (message.includes("invalid login credentials")) return "That email and password do not match.";
  if (message.includes("email not confirmed")) return "Confirm your email first. The link is in your inbox.";
  if (message.includes("already registered")) return "That email already has an account. Log in instead.";
  if (message.includes("rate limit") || message.includes("too many requests")) return "Too many tries. Wait a minute and try again.";
  if (message.includes("password")) return "Choose a longer password, at least 8 characters.";
  if (message.includes("too many posts")) return "That is a lot of posts in a few minutes. Try again shortly.";
  if (message.includes("duplicate post")) return "You already posted that.";
  if (message.includes("own place review")) return "You run this place, so you can't rate it.";
  if (message.includes("profiles_handle") || message.includes("database error saving new user")) {
    return "That username is taken or not allowed. Try another.";
  }
  if (code === "42501" || message.includes("row-level security") || message.includes("permission denied")) {
    return "Log in again to do that.";
  }
  return fallback;
}
