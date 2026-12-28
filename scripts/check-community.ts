/**
 * Rules for posts, reviews, likes, reports and best-of ranking.
 * Pure logic only: no browser storage, fixed clock.
 */
import assert from "node:assert/strict";
import { BEST_LISTS, bestList, rankList } from "../src/lib/community/best";
import { NEARBY_GROUPS, groupForPoint, nearestGroup } from "../src/lib/community/groups";
import {
  POST_LIMIT,
  POST_MAX,
  addPost,
  addReport,
  currentMember,
  feedPosts,
  handleProblem,
  hasLiked,
  likeCount,
  parseCommunity,
  placeReviews,
  removePost,
  saveReview,
  scorePlaces,
  signIn,
  signOut,
  signUp,
  timeAgo,
  toggleLike,
} from "../src/lib/community/logic";
import { EMPTY_COMMUNITY, type CommunityState } from "../src/lib/community/types";
import { SPOTS } from "../src/lib/spots/data";

const t0 = new Date("2026-12-14T06:00:00Z");
const at = (minutes: number) => new Date(t0.getTime() + minutes * 60_000);

function must<T>(result: { ok: true; value: T } | { ok: false; error: string }): T {
  assert.equal(result.ok, true, result.ok ? "" : result.error);
  return (result as { ok: true; value: T }).value;
}

// Groups
assert.equal(new Set(NEARBY_GROUPS.map((group) => group.id)).size, NEARBY_GROUPS.length, "group ids are unique");
assert.equal(groupForPoint(27.7154, 85.3123, "kathmandu").id, "thamel");
assert.equal(groupForPoint(28.2096, 83.959, "pokhara").id, "lakeside");
assert.equal(nearestGroup(27.672, 85.428).group.id, "bhaktapur");

// Sign up
assert.equal(addPost(EMPTY_COMMUNITY, { text: "Hello there", kind: "update", groupId: "thamel" }, "p0", t0).ok, false, "no post without an account");
assert.ok(handleProblem("ab", []));
assert.ok(handleProblem("has space", []));
assert.ok(handleProblem("Asha", ["asha"]), "handles are unique without regard to case");
assert.equal(handleProblem("@asha_1", []), null);
assert.equal(signUp(EMPTY_COMMUNITY, { name: "A", handle: "asha", groupId: "thamel", color: "#000" }, "m1", t0).ok, false, "name too short");
assert.equal(signUp(EMPTY_COMMUNITY, { name: "Asha", handle: "asha", groupId: "nowhere", color: "#000" }, "m1", t0).ok, false, "unknown area");
let state: CommunityState = must(signUp(EMPTY_COMMUNITY, { name: " Asha ", handle: "@Asha", groupId: "thamel", color: "#0b6e56" }, "m1", t0)).state;
assert.equal(currentMember(state)?.handle, "asha");
assert.equal(currentMember(state)?.name, "Asha");
assert.equal(signUp(state, { name: "Other", handle: "asha", groupId: "patan", color: "#000" }, "m2", t0).ok, false, "handle already used");

// Posts
assert.equal(addPost(state, { text: "  ", kind: "update", groupId: "thamel" }, "p1", t0).ok, false, "empty post");
assert.equal(addPost(state, { text: "x".repeat(POST_MAX + 1), kind: "update", groupId: "thamel" }, "p1", t0).ok, false, "too long");
assert.equal(addPost(state, { text: "Momo night", kind: "update", groupId: "nowhere" }, "p1", t0).ok, false, "unknown group");
state = must(addPost(state, { text: "Jhol momo queue is short right now", kind: "food", groupId: "thamel" }, "p1", at(1))).state;
assert.equal(addPost(state, { text: "Jhol momo queue is short right now", kind: "food", groupId: "thamel" }, "p2", at(2)).ok, false, "same text twice");
state = must(addPost(state, { text: "Live music at the lake tonight", kind: "event", groupId: "lakeside" }, "p2", at(2))).state;
assert.deepEqual(feedPosts(state, { groupId: null, city: null }).map((post) => post.id), ["p2", "p1"], "newest first");
assert.deepEqual(feedPosts(state, { groupId: "thamel", city: null }).map((post) => post.id), ["p1"]);
assert.deepEqual(feedPosts(state, { groupId: null, city: "pokhara" }).map((post) => post.id), ["p2"]);
let flood = state;
for (let index = 3; index < 3 + POST_LIMIT - 2; index += 1) {
  flood = must(addPost(flood, { text: `Update number ${index}`, kind: "update", groupId: "thamel" }, `p${index}`, at(3))).state;
}
assert.equal(addPost(flood, { text: "One more", kind: "update", groupId: "thamel" }, "px", at(4)).ok, false, "rate limit inside the window");
assert.equal(addPost(flood, { text: "One more", kind: "update", groupId: "thamel" }, "px", at(30)).ok, true, "allowed again later");

// Likes
let liked = must(toggleLike(state, { type: "post", id: "p1" }));
assert.equal(liked.liked, true);
assert.equal(likeCount(liked.state, { type: "post", id: "p1" }), 1);
assert.equal(hasLiked(liked.state, { type: "post", id: "p1" }), true);
liked = must(toggleLike(liked.state, { type: "post", id: "p1" }));
assert.equal(liked.liked, false);
assert.equal(likeCount(liked.state, { type: "post", id: "p1" }), 0);
assert.equal(toggleLike(state, { type: "post", id: "missing" }).ok, false);
assert.equal(toggleLike(signOut(state), { type: "post", id: "p1" }).ok, false, "no like without an account");

// A second member, reports and deleting
state = must(signUp(signOut(state), { name: "Bikash", handle: "bikash", groupId: "lakeside", color: "#0077a8" }, "m2", at(5))).state;
assert.equal(removePost(state, "p1").ok, false, "cannot delete someone else's post");
const reported = must(addReport(state, { type: "post", id: "p1" }, "spam", at(6)));
assert.deepEqual(feedPosts(reported, { groupId: null, city: null }).map((post) => post.id), ["p2"], "reported post is hidden for the reporter");
assert.equal(must(addReport(reported, { type: "post", id: "p1" }, "spam", at(7))).reports.length, 1, "one report per person per item");
assert.equal(feedPosts(must(signIn(reported, "m1")), { groupId: null, city: null }).length, 2, "still visible to others");
assert.equal(signIn(state, "nobody").ok, false);

// Reviews and ranking
const momo = bestList("momo");
const momoPlaces = SPOTS.filter((place) => place.city === "kathmandu" && momo.candidate(place));
assert.ok(momoPlaces.length >= 3, "at least three momo places in Kathmandu Valley");
const [first, second] = momoPlaces;
assert.equal(saveReview(state, { placeId: first.id, stars: 0 }, "r0", at(8)).ok, false, "stars are required");
assert.equal(saveReview(state, { placeId: first.id, stars: 6 }, "r0", at(8)).ok, false);
state = must(saveReview(state, { placeId: first.id, stars: 5, dish: "Jhol momo", text: "Worth the wait", tags: ["hangout"] }, "r1", at(8))).state;
state = must(saveReview(state, { placeId: first.id, stars: 4, text: "Changed my mind a little" }, "r1b", at(9))).state;
assert.equal(state.reviews.length, 1, "one review per member per place; saving again edits");
assert.equal(state.reviews[0].id, "r1");
assert.equal(state.reviews[0].stars, 4);
state = must(signIn(state, "m1"));
state = must(saveReview(state, { placeId: first.id, stars: 5, tags: ["hangout"] }, "r2", at(10))).state;
state = must(saveReview(state, { placeId: second.id, stars: 5 }, "r3", at(11))).state;
const scores = scorePlaces(state);
assert.equal(scores.get(first.id)?.count, 2);
assert.equal(scores.get(first.id)?.average, 4.5);
assert.equal(scores.get(second.id)?.average, 5);
const ranking = rankList(momo, "kathmandu", scores);
assert.deepEqual(
  ranking.ranked.map((row) => row.place.id),
  [first.id, second.id],
  "two reviews averaging 4.5 outrank a single 5",
);
assert.deepEqual(ranking.ranked.map((row) => row.rank), [1, 2]);
assert.equal(ranking.unrated.length, momoPlaces.length - 2);
assert.ok(ranking.unrated.every((row) => row.rank === null), "unrated places get no rank");
const hangouts = rankList(bestList("hangout"), "kathmandu", scores);
assert.deepEqual(hangouts.ranked.map((row) => row.place.id), [first.id], "a food place joins the hangout list through review tags");
assert.ok(hangouts.unrated.length > 0 && hangouts.unrated.every((row) => row.place.bucket === "hangout"), "only hang-out places wait there unrated");
const bar = SPOTS.find((place) => place.bucket === "hangout" && place.city === "kathmandu");
assert.ok(bar);
const withBar = must(saveReview(state, { placeId: bar.id, stars: 4 }, "r4", at(12))).state;
assert.deepEqual(
  rankList(bestList("hangout"), "kathmandu", scorePlaces(withBar)).ranked.map((row) => row.place.id),
  [first.id, bar.id],
  "a hang-out place ranks on stars alone, after tagged ones",
);
assert.equal(rankList(momo, "pokhara", scores).ranked.length, 0);
assert.ok(rankList(bestList("hangout"), "chitwan", new Map()).unrated.length > 0, "new destinations can rank without neighbourhood groups");
assert.equal(placeReviews(state, first.id).length, 2);
for (const list of BEST_LISTS) {
  for (const city of ["kathmandu", "pokhara"] as const) {
    const rows = rankList(list, city, new Map());
    assert.equal(rows.ranked.length, 0, `${list.id} has no ranking without reviews`);
    assert.ok(rows.unrated.length > 0, `${list.id} has candidates in ${city}`);
  }
}

// Stored data is read defensively
const round = parseCommunity(JSON.stringify(state));
assert.deepEqual(round, state, "state survives a save and load");
assert.deepEqual(parseCommunity("not json"), EMPTY_COMMUNITY);
assert.deepEqual(parseCommunity(JSON.stringify({ posts: [{ id: "x", text: "hi", kind: "nope", groupId: "thamel" }], sessionId: "ghost" })), EMPTY_COMMUNITY);

// Time labels
assert.equal(timeAgo(t0.toISOString(), at(0)), "just now");
assert.equal(timeAgo(t0.toISOString(), at(12)), "12 min ago");
assert.equal(timeAgo(t0.toISOString(), at(180)), "3 hr ago");
assert.equal(timeAgo(t0.toISOString(), at(60 * 26)), "yesterday");

console.log("community logic checks passed");
