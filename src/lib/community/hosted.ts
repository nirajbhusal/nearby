"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { BASE_PATH } from "@/lib/base-path";
import type { CommunityBackend } from "@/lib/community/backend";
import { SESSION_KEY, SUPABASE_KEY, SUPABASE_URL } from "@/lib/community/config";
import { buildHostedState, hostedMessage } from "@/lib/community/hosted-map";
import {
  addPost,
  addReport,
  currentMember,
  emailProblem,
  likeKey,
  normalizeEmail,
  passwordProblem,
  removePost,
  removeReview,
  saveReview,
  signUp,
  toggleLike,
} from "@/lib/community/logic";
import { readCommunity, writeCommunity } from "@/lib/community/store";
import { EMPTY_COMMUNITY, type CommunityState, type Post, type Result, type Review } from "@/lib/community/types";

/**
 * Accounts, posts, reviews and likes shared between people, kept in Supabase.
 *
 * The screens still read from the store. This file fills the store from the
 * server and sends each change there first. What a person may read or write
 * is decided by the database rules in `supabase/schema.sql`, not by this code.
 * Photos and videos are not part of it.
 */

/** Newest posts kept on the phone. */
const POSTS_SHOWN = 300;
/** Supabase returns at most 1000 rows for one request. */
const PAGE = 1000;
/** Reviews and likes are read in pages up to these limits, enough for an early version. */
const REVIEW_PAGES = 5;
const LIKE_PAGES = 20;
const REFRESH_MS = 60_000;
const FOCUS_GAP_MS = 20_000;

const PROFILE_COLUMNS = "name, handle, color, group_id, joined_at";

type ServerError = { message?: string; code?: string };

function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

function fail<T>(error: unknown, fallback: string): Result<T> {
  const known = typeof error === "object" && error !== null ? (error as ServerError) : { message: String(error) };
  return { ok: false, error: hostedMessage(known, fallback) };
}

let clientPromise: Promise<SupabaseClient> | null = null;

/** The Supabase library is loaded only when shared accounts are switched on. */
export function getClient(): Promise<SupabaseClient> {
  if (!clientPromise) {
    clientPromise = import("@supabase/supabase-js")
      .then(({ createClient }) =>
        createClient(SUPABASE_URL, SUPABASE_KEY, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: SESSION_KEY },
        }),
      )
      .catch((error) => {
        clientPromise = null;
        throw error;
      });
  }
  return clientPromise;
}

/** For `scripts/check-hosted.ts` only: a stand-in for the Supabase client. */
export function setTestClient(client: unknown): void {
  clientPromise = Promise.resolve(client as SupabaseClient);
}

/** Counts changes made on this phone, so an older answer from the server never overwrites a newer one. */
let epoch = 0;
let lastLoad = 0;
let running: Promise<boolean> | null = null;
let again = false;

function commit(next: CommunityState): void {
  epoch += 1;
  writeCommunity(next);
}

type PageResult = { data: unknown[] | null; error: ServerError | null };

async function readPages(read: (from: number, to: number) => PromiseLike<PageResult>, pages: number): Promise<unknown[]> {
  const rows: unknown[] = [];
  for (let page = 0; page < pages; page += 1) {
    const { data, error } = await read(page * PAGE, page * PAGE + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return rows;
}

async function load(): Promise<boolean> {
  const startedAt = epoch;
  try {
    const supabase = await getClient();
    const { data: auth } = await supabase.auth.getSession();
    const userId = auth.session?.user.id ?? null;
    const [me, posts, reviews, likes, reports] = await Promise.all([
      userId
        ? supabase
            .from("profiles")
            .select(`id, ${PROFILE_COLUMNS}`)
            .eq("id", userId)
            .maybeSingle()
            .then(({ data, error }) => {
              if (error) throw error;
              return data as unknown;
            })
        : null,
      supabase
        .from("posts")
        .select(`id, author_id, group_id, kind, text, place_id, created_at, author:profiles!posts_author_id_fkey(${PROFILE_COLUMNS})`)
        .order("created_at", { ascending: false })
        .limit(POSTS_SHOWN)
        .then(({ data, error }) => {
          if (error) throw error;
          return (data ?? []) as unknown[];
        }),
      readPages(
        (from, to) =>
          supabase
            .from("reviews")
            .select(
              `id, place_id, author_id, stars, dish, text, tags, created_at, updated_at, author:profiles!reviews_author_id_fkey(${PROFILE_COLUMNS})`,
            )
            .order("updated_at", { ascending: false })
            .order("id")
            .range(from, to),
        REVIEW_PAGES,
      ),
      readPages(
        (from, to) =>
          supabase
            .from("likes")
            .select("target_type, target_id, member_id")
            .order("created_at", { ascending: false })
            .order("target_id")
            .order("member_id")
            .range(from, to),
        LIKE_PAGES,
      ),
      userId
        ? supabase
            .from("reports")
            .select("target_type, target_id, reason, created_at")
            .then(({ data, error }) => {
              if (error) throw error;
              return (data ?? []) as unknown[];
            })
        : [],
    ]);
    lastLoad = Date.now();
    if (startedAt !== epoch) {
      // Something changed on this phone while the server was answering. Read again.
      again = true;
      return true;
    }
    const current = readCommunity();
    const next = buildHostedState({ me, posts, reviews, likes, reports, localReports: current.reports });
    if (JSON.stringify(next) !== JSON.stringify(current)) writeCommunity(next);
    return true;
  } catch {
    // Offline or the server is away. The last saved copy stays on screen.
    return false;
  }
}

/** One read at a time. A request made during a read runs once more after it. */
function refresh(): Promise<boolean> {
  if (running) {
    again = true;
    return running;
  }
  running = load().finally(() => {
    running = null;
    if (again) {
      again = false;
      void refresh();
    }
  });
  return running;
}

/** Waits for a read that began after this call, for the moments right after logging in. */
export async function refreshFully(): Promise<void> {
  for (let round = 0; round < 3; round += 1) {
    if (running) await running;
    const startedAt = epoch;
    const done = await (running ?? refresh());
    if (!done || startedAt === epoch) return;
  }
}

function tempId(): string {
  return `pending-${Date.now().toString(36)}`;
}

function iso(value: unknown, fallback: string): string {
  const time = typeof value === "string" ? new Date(value).getTime() : Number.NaN;
  return Number.isFinite(time) ? new Date(time).toISOString() : fallback;
}

function joinAddress(): string {
  return `${window.location.origin}${BASE_PATH}/join/`;
}

let started = false;

export const hostedBackend: CommunityBackend = {
  kind: "hosted",

  start() {
    if (started || typeof window === "undefined") return;
    started = true;
    const kick = () => {
      void refresh();
    };
    getClient()
      .then((supabase) => {
        supabase.auth.onAuthStateChange((event) => {
          // Reading inside this callback can lock the library, so it runs just after.
          if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") window.setTimeout(kick, 0);
        });
      })
      .catch(() => {
        started = false;
      });
    kick();
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && Date.now() - lastLoad > FOCUS_GAP_MS) kick();
    });
    window.addEventListener("online", kick);
    window.setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine !== false) kick();
    }, REFRESH_MS);
  },

  async signUp(input) {
    const draft = signUp(EMPTY_COMMUNITY, input, "pending", new Date());
    if (!draft.ok) return draft;
    const email = normalizeEmail(input.email ?? "");
    const password = input.password ?? "";
    const problem = emailProblem(email) ?? passwordProblem(password);
    if (problem) return { ok: false, error: problem };
    const { member } = draft.value;
    try {
      const supabase = await getClient();
      const taken = await supabase.from("profiles").select("id").eq("handle", member.handle).limit(1);
      if (taken.error) return fail(taken.error, "Could not check that username. Try again.");
      if (taken.data && taken.data.length > 0) return { ok: false, error: "That username is taken. Try another." };
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          // The database makes the public profile from these four values.
          data: { name: member.name, handle: member.handle, group_id: member.groupId, color: member.color.toLowerCase() },
          emailRedirectTo: joinAddress(),
        },
      });
      if (error) return fail(error, "Could not create the account. Try again.");
      // No session means the account waits for the link sent by email.
      if (!data.session || !data.user) return ok(null);
      epoch += 1;
      await refreshFully();
      return ok(currentMember(readCommunity()) ?? { ...member, id: data.user.id });
    } catch (error) {
      return fail(error, "Could not create the account. Try again.");
    }
  },

  async signIn(input) {
    if ("memberId" in input) return { ok: false, error: "Log in with your email and password." };
    const email = normalizeEmail(input.email);
    const problem = emailProblem(email);
    if (problem) return { ok: false, error: problem };
    if (!input.password) return { ok: false, error: "Add your password." };
    try {
      const supabase = await getClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password: input.password });
      if (error) return fail(error, "Could not log in. Try again.");
      epoch += 1;
      await refreshFully();
      if (!currentMember(readCommunity())) {
        return { ok: false, error: "Logged in, but your profile did not load. Check your connection and reload." };
      }
      return ok(null);
    } catch (error) {
      return fail(error, "Could not log in. Try again.");
    }
  },

  async signOut() {
    try {
      const supabase = await getClient();
      // "local" ends the session on this phone only, and works without a connection.
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) return fail(error, "Could not log out. Try again.");
      commit({ ...readCommunity(), sessionId: null });
      void refresh();
      return ok(null);
    } catch (error) {
      return fail(error, "Could not log out. Try again.");
    }
  },

  async createPost(input) {
    const draft = addPost(readCommunity(), input, tempId(), new Date());
    if (!draft.ok) return draft;
    const pending = draft.value.post;
    try {
      const supabase = await getClient();
      const { data, error } = await supabase
        .from("posts")
        .insert({ group_id: pending.groupId, kind: pending.kind, text: pending.text, place_id: pending.placeId })
        .select("id, created_at")
        .single();
      if (error || !data) return fail(error, "Could not post that. Try again.");
      const post: Post = { ...pending, id: String(data.id), createdAt: iso(data.created_at, pending.createdAt) };
      const state = readCommunity();
      commit({ ...state, posts: [post, ...state.posts.filter((row) => row.id !== post.id)] });
      void refresh();
      return ok(post);
    } catch (error) {
      return fail(error, "Could not post that. Try again.");
    }
  },

  async deletePost(postId) {
    const draft = removePost(readCommunity(), postId);
    if (!draft.ok) return draft;
    try {
      const supabase = await getClient();
      const { error } = await supabase.from("posts").delete().eq("id", postId);
      if (error) return fail(error, "Could not delete that. Try again.");
      const after = removePost(readCommunity(), postId);
      if (after.ok) commit(after.value);
      void refresh();
      return ok(null);
    } catch (error) {
      return fail(error, "Could not delete that. Try again.");
    }
  },

  async saveReview(input) {
    const before = readCommunity();
    const draft = saveReview(before, input, tempId(), new Date());
    if (!draft.ok) return draft;
    const pending = draft.value.review;
    const fields = { stars: pending.stars, dish: pending.dish, text: pending.text, tags: pending.tags };
    const stamps = "id, created_at, updated_at";
    try {
      const supabase = await getClient();
      const existing = before.reviews.find((row) => row.placeId === pending.placeId && row.authorId === pending.authorId);
      let saved: { id: unknown; created_at: unknown; updated_at: unknown } | null = null;
      if (existing) {
        const { data, error } = await supabase.from("reviews").update(fields).eq("id", existing.id).select(stamps).maybeSingle();
        if (error) return fail(error, "Could not save the review. Try again.");
        saved = data;
      }
      if (!saved) {
        const { data, error } = await supabase
          .from("reviews")
          .insert({ place_id: pending.placeId, ...fields })
          .select(stamps)
          .maybeSingle();
        if (error && error.code === "23505") {
          // This person already reviewed the place from another phone: edit that review.
          const edit = await supabase
            .from("reviews")
            .update(fields)
            .eq("place_id", pending.placeId)
            .eq("author_id", pending.authorId)
            .select(stamps)
            .maybeSingle();
          if (edit.error) return fail(edit.error, "Could not save the review. Try again.");
          saved = edit.data;
        } else if (error) {
          return fail(error, "Could not save the review. Try again.");
        } else {
          saved = data;
        }
      }
      if (!saved) return { ok: false, error: "Could not save the review. Try again." };
      const review: Review = {
        ...pending,
        id: String(saved.id),
        createdAt: iso(saved.created_at, pending.createdAt),
        updatedAt: iso(saved.updated_at, pending.updatedAt),
      };
      const state = readCommunity();
      const others = state.reviews.filter(
        (row) => row.id !== review.id && !(row.placeId === review.placeId && row.authorId === review.authorId),
      );
      commit({ ...state, reviews: [review, ...others] });
      void refresh();
      return ok(review);
    } catch (error) {
      return fail(error, "Could not save the review. Try again.");
    }
  },

  async deleteReview(reviewId) {
    const draft = removeReview(readCommunity(), reviewId);
    if (!draft.ok) return draft;
    try {
      const supabase = await getClient();
      const { error } = await supabase.from("reviews").delete().eq("id", reviewId);
      if (error) return fail(error, "Could not delete that. Try again.");
      const after = removeReview(readCommunity(), reviewId);
      if (after.ok) commit(after.value);
      void refresh();
      return ok(null);
    } catch (error) {
      return fail(error, "Could not delete that. Try again.");
    }
  },

  async toggleLike(target) {
    const before = readCommunity();
    const member = currentMember(before);
    const draft = toggleLike(before, target);
    if (!draft.ok || !member) return draft.ok ? { ok: false, error: "Sign up to like." } : draft;
    const { liked } = draft.value;
    const key = likeKey(target, member.id);
    // Shown at once, then sent. If the server says no, it is put back.
    commit(draft.value.state);
    const undo = () => {
      const state = readCommunity();
      const likes = liked ? state.likes.filter((row) => row !== key) : state.likes.includes(key) ? state.likes : [...state.likes, key];
      commit({ ...state, likes });
      void refresh();
    };
    try {
      const supabase = await getClient();
      const { error } = liked
        ? await supabase.from("likes").insert({ target_type: target.type, target_id: target.id })
        : await supabase.from("likes").delete().eq("target_type", target.type).eq("target_id", target.id).eq("member_id", member.id);
      // 23505 means the like was already there, which is what was wanted.
      if (error && error.code !== "23505") {
        undo();
        return fail(error, "Could not save that like. Try again.");
      }
      return ok(liked);
    } catch (error) {
      undo();
      return fail(error, "Could not save that like. Try again.");
    }
  },

  async report(target, reason) {
    const before = readCommunity();
    const draft = addReport(before, target, reason, new Date());
    if (!draft.ok) return draft;
    try {
      // A signed-in report goes to the moderators' list. Signed out, it only hides the item on this phone.
      if (currentMember(before)) {
        const supabase = await getClient();
        const { error } = await supabase.from("reports").insert({ target_type: target.type, target_id: target.id, reason });
        if (error && error.code !== "23505") return fail(error, "Could not send the report. Try again.");
      }
      const after = addReport(readCommunity(), target, reason, new Date());
      if (after.ok) commit(after.value);
      return ok(null);
    } catch (error) {
      return fail(error, "Could not send the report. Try again.");
    }
  },
};
