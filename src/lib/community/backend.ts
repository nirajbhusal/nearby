"use client";

import {
  addPost,
  addReport,
  removePost,
  removeReview,
  saveReview,
  signIn,
  signOut,
  signUp,
  toggleLike,
  type PostInput,
  type ReviewInput,
  type SignInInput,
  type SignUpInput,
} from "@/lib/community/logic";
import { HOSTED } from "@/lib/community/config";
import { hostedBackend } from "@/lib/community/hosted";
import { readCommunity, writeCommunity } from "@/lib/community/store";
import type { CommunityState, Member, Post, ReportReason, Result, Review, Target } from "@/lib/community/types";

/**
 * Everything the screens ask the community backend to do.
 *
 * `deviceBackend` keeps it all on this phone. A hosted backend implements the
 * same calls against a server (accounts, posts and reviews shared between
 * people), then refreshes the store, and the screens do not change.
 */
export interface CommunityBackend {
  /** "device" means nothing leaves this phone. */
  readonly kind: "device" | "hosted";
  /** Starts loading shared data and keeps it fresh. The device backend has nothing to start. */
  start?(): void;
  /** A null member means the account was made and waits for the link sent by email. */
  signUp(input: SignUpInput): Promise<Result<Member | null>>;
  signIn(input: SignInInput): Promise<Result<null>>;
  signOut(): Promise<Result<null>>;
  createPost(input: PostInput): Promise<Result<Post>>;
  deletePost(postId: string): Promise<Result<null>>;
  saveReview(input: ReviewInput): Promise<Result<Review>>;
  deleteReview(reviewId: string): Promise<Result<null>>;
  toggleLike(target: Target): Promise<Result<boolean>>;
  report(target: Target, reason: ReportReason): Promise<Result<null>>;
}

const STORAGE_ERROR = "This browser would not save that. Check that storage is allowed for this site.";

function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function commit<T>(state: CommunityState, value: T): Result<T> {
  return writeCommunity(state) ? { ok: true, value } : { ok: false, error: STORAGE_ERROR };
}

export const deviceBackend: CommunityBackend = {
  kind: "device",
  async signUp(input) {
    const result = signUp(readCommunity(), input, newId(), new Date());
    return result.ok ? commit(result.value.state, result.value.member) : result;
  },
  async signIn(input) {
    if (!("memberId" in input)) return { ok: false, error: "Pick your account from the list." };
    const result = signIn(readCommunity(), input.memberId);
    return result.ok ? commit(result.value, null) : result;
  },
  async signOut() {
    return commit(signOut(readCommunity()), null);
  },
  async createPost(input) {
    const result = addPost(readCommunity(), input, newId(), new Date());
    return result.ok ? commit(result.value.state, result.value.post) : result;
  },
  async deletePost(postId) {
    const result = removePost(readCommunity(), postId);
    return result.ok ? commit(result.value, null) : result;
  },
  async saveReview(input) {
    const result = saveReview(readCommunity(), input, newId(), new Date());
    return result.ok ? commit(result.value.state, result.value.review) : result;
  },
  async deleteReview(reviewId) {
    const result = removeReview(readCommunity(), reviewId);
    return result.ok ? commit(result.value, null) : result;
  },
  async toggleLike(target) {
    const result = toggleLike(readCommunity(), target);
    return result.ok ? commit(result.value.state, result.value.liked) : result;
  },
  async report(target, reason) {
    const result = addReport(readCommunity(), target, reason, new Date());
    return result.ok ? commit(result.value, null) : result;
  },
};

/**
 * The one place to switch backends. Shared accounts are used only when the
 * site was built with a Supabase project address and key (see `config.ts`).
 */
export const community: CommunityBackend = HOSTED ? hostedBackend : deviceBackend;
