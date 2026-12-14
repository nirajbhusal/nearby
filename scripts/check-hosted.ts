/**
 * Shared accounts, posts, reviews and likes, run against a stand-in for Supabase.
 * No network: the stand-in keeps rows in memory and answers like the real client
 * for the calls this app makes. It checks the app's own steps, not Supabase itself.
 */
import assert from "node:assert/strict";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://abcdefghijklmnopqrst.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_KEY = "sb_publishable_test_0123456789abcdef";

// A small browser: storage and events are all the store needs.
const storage = new Map<string, string>();
const events = new EventTarget();
const g = globalThis as Record<string, unknown>;
g.localStorage = {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => void storage.set(key, value),
  removeItem: (key: string) => void storage.delete(key),
};
g.window = {
  addEventListener: events.addEventListener.bind(events),
  removeEventListener: events.removeEventListener.bind(events),
  dispatchEvent: events.dispatchEvent.bind(events),
  location: { origin: "https://example.test" },
};

type Row = Record<string, unknown>;
type Answer = { data: unknown; error: { message: string; code?: string } | null };

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const GROUP = "thamel";

class FakeDb {
  tables: Record<string, Row[]> = { profiles: [], posts: [], reviews: [], likes: [], reports: [] };
  users: { id: string; email: string; password: string; confirmed: boolean }[] = [];
  uid: string | null = null;
  confirmEmail = false;
  /** When set, the next write to this table fails, like a dropped connection. */
  failNext: string | null = null;
  delayMs = 0;
  counter = 0;
  /** A little in the past, so rows are older than anything made during the run. */
  clock = Date.now() - 120_000;

  id(): string {
    this.counter += 1;
    return `10000000-0000-4000-8000-${String(this.counter).padStart(12, "0")}`;
  }
  now(): string {
    this.clock += 1000;
    // Postgres style, to check that times are put into one format.
    return new Date(this.clock).toISOString().replace("Z", "+00:00");
  }
}

class Query implements PromiseLike<Answer> {
  private op: "select" | "insert" | "update" | "delete" = "select";
  private payload: Row = {};
  private filters: [string, unknown][] = [];
  private columns = "";
  private orders: [string, boolean][] = [];
  private max: number | null = null;
  private window: [number, number] | null = null;
  private one: "single" | "maybe" | null = null;

  constructor(
    private db: FakeDb,
    private table: string,
  ) {}

  select(columns = "*") {
    this.columns = columns;
    return this;
  }
  insert(row: Row) {
    this.op = "insert";
    this.payload = row;
    return this;
  }
  update(row: Row) {
    this.op = "update";
    this.payload = row;
    return this;
  }
  delete() {
    this.op = "delete";
    return this;
  }
  eq(column: string, value: unknown) {
    this.filters.push([column, value]);
    return this;
  }
  order(column: string, options?: { ascending?: boolean }) {
    this.orders.push([column, options?.ascending !== false]);
    return this;
  }
  limit(count: number) {
    this.max = count;
    return this;
  }
  range(from: number, to: number) {
    this.window = [from, to];
    return this;
  }
  single() {
    this.one = "single";
    return this;
  }
  maybeSingle() {
    this.one = "maybe";
    return this;
  }

  then<T1 = Answer, T2 = never>(
    done?: ((value: Answer) => T1 | PromiseLike<T1>) | null,
    failed?: ((reason: unknown) => T2 | PromiseLike<T2>) | null,
  ): PromiseLike<T1 | T2> {
    const wait = this.db.delayMs;
    return new Promise<Answer>((resolve) => setTimeout(() => resolve(this.run()), wait)).then(done, failed);
  }

  private match(row: Row): boolean {
    return this.filters.every(([column, value]) => row[column] === value);
  }

  private shape(rows: Row[]): Answer {
    const out = rows.map((row) => {
      if (!this.columns.includes("author:profiles!")) return { ...row };
      const author = this.db.tables.profiles.find((profile) => profile.id === row.author_id) ?? null;
      return { ...row, author };
    });
    if (this.one === "single") {
      return out.length === 1 ? { data: out[0], error: null } : { data: null, error: { message: "not one row", code: "PGRST116" } };
    }
    if (this.one === "maybe") return { data: out[0] ?? null, error: null };
    return { data: out, error: null };
  }

  private run(): Answer {
    const rows = this.db.tables[this.table];
    const uid = this.db.uid;
    if (this.op !== "select" && this.db.failNext === this.table) {
      this.db.failNext = null;
      return { data: null, error: { message: "TypeError: Failed to fetch" } };
    }
    if (this.op === "select") {
      if (this.table === "reports" && !uid) return { data: null, error: { message: "permission denied for table reports", code: "42501" } };
      let found = rows.filter((row) => this.match(row) && (this.table !== "reports" || row.member_id === uid));
      for (const [column, ascending] of [...this.orders].reverse()) {
        found = [...found].sort((a, b) => String(a[column]).localeCompare(String(b[column])) * (ascending ? 1 : -1));
      }
      if (this.window) found = found.slice(this.window[0], this.window[1] + 1);
      if (this.max !== null) found = found.slice(0, this.max);
      return this.shape(found);
    }
    if (!uid) return { data: null, error: { message: `permission denied for table ${this.table}`, code: "42501" } };
    if (this.op === "insert") {
      const row: Row = { ...this.payload };
      const stamp = this.db.now();
      if (this.table === "posts") Object.assign(row, { id: this.db.id(), author_id: uid, created_at: stamp });
      if (this.table === "reviews") {
        if (rows.some((other) => other.place_id === row.place_id && other.author_id === uid)) {
          return { data: null, error: { message: "duplicate key value violates unique constraint", code: "23505" } };
        }
        Object.assign(row, { id: this.db.id(), author_id: uid, created_at: stamp, updated_at: stamp });
      }
      if (this.table === "likes" || this.table === "reports") {
        if (rows.some((other) => other.target_type === row.target_type && other.target_id === row.target_id && other.member_id === uid)) {
          return { data: null, error: { message: "duplicate key value violates unique constraint", code: "23505" } };
        }
        Object.assign(row, { member_id: uid, created_at: stamp });
      }
      rows.push(row);
      return this.shape([row]);
    }
    const owner = this.table === "likes" || this.table === "reports" ? "member_id" : this.table === "profiles" ? "id" : "author_id";
    const mine = rows.filter((row) => this.match(row) && row[owner] === uid);
    if (this.op === "update") {
      for (const row of mine) Object.assign(row, this.payload, this.table === "reviews" ? { updated_at: this.db.now() } : {});
      return this.shape(mine);
    }
    this.db.tables[this.table] = rows.filter((row) => !mine.includes(row));
    if (this.table === "posts" || this.table === "reviews") {
      const type = this.table === "posts" ? "post" : "review";
      const gone = new Set(mine.map((row) => row.id));
      this.db.tables.likes = this.db.tables.likes.filter((like) => !(like.target_type === type && gone.has(like.target_id)));
    }
    return this.shape(mine);
  }
}

function fakeClient(db: FakeDb) {
  return {
    from: (table: string) => new Query(db, table),
    auth: {
      async getSession() {
        return { data: { session: db.uid ? { user: { id: db.uid } } : null }, error: null };
      },
      async signUp(input: { email: string; password: string; options: { data: Row } }) {
        const meta = input.options.data;
        if (db.users.some((user) => user.email === input.email)) {
          return { data: { user: null, session: null }, error: { message: "User already registered" } };
        }
        if (db.tables.profiles.some((profile) => profile.handle === meta.handle)) {
          return { data: { user: null, session: null }, error: { message: "Database error saving new user" } };
        }
        const id = db.id();
        db.users.push({ id, email: input.email, password: input.password, confirmed: !db.confirmEmail });
        db.tables.profiles.push({ id, name: meta.name, handle: meta.handle, group_id: meta.group_id, color: meta.color, joined_at: db.now() });
        if (db.confirmEmail) return { data: { user: { id }, session: null }, error: null };
        db.uid = id;
        return { data: { user: { id }, session: { user: { id } } }, error: null };
      },
      async signInWithPassword(input: { email: string; password: string }) {
        const user = db.users.find((row) => row.email === input.email && row.password === input.password);
        if (!user) return { data: { session: null }, error: { message: "Invalid login credentials" } };
        if (!user.confirmed) return { data: { session: null }, error: { message: "Email not confirmed" } };
        db.uid = user.id;
        return { data: { session: { user: { id: user.id } } }, error: null };
      },
      async signOut() {
        db.uid = null;
        return { error: null };
      },
      onAuthStateChange() {
        return { data: { subscription: { unsubscribe() {} } } };
      },
    },
  };
}

function must<T>(result: { ok: true; value: T } | { ok: false; error: string }): T {
  assert.equal(result.ok, true, result.ok ? "" : result.error);
  return (result as { ok: true; value: T }).value;
}

function refused(result: { ok: true; value: unknown } | { ok: false; error: string }, pattern: RegExp) {
  assert.equal(result.ok, false);
  if (!result.ok) assert.match(result.error, pattern);
}

async function main() {
  const { HOSTED, isHostedConfig } = await import("../src/lib/community/config");
  const { buildHostedState, hostedMessage } = await import("../src/lib/community/hosted-map");
  const { hostedBackend, refreshFully, setTestClient } = await import("../src/lib/community/hosted");
  const { community } = await import("../src/lib/community/backend");
  const { COMMUNITY_KEY, readCommunity } = await import("../src/lib/community/store");
  const { currentMember, emailProblem, feedPosts, hasLiked, likeCount, passwordProblem, placeReviews } = await import(
    "../src/lib/community/logic"
  );

  // Settings
  assert.equal(HOSTED, true);
  assert.equal(community.kind, "hosted");
  assert.equal(COMMUNITY_KEY, "nearby-community-cloud");
  assert.equal(isHostedConfig("", ""), false);
  assert.equal(isHostedConfig("https://abcdefghijklmnopqrst.supabase.co", ""), false);
  assert.equal(isHostedConfig("https://abcdefghijklmnopqrst.supabase.co.evil.test", "sb_publishable_0123456789abcdef"), false);
  assert.equal(isHostedConfig("http://abcdefghijklmnopqrst.supabase.co", "sb_publishable_0123456789abcdef"), false);
  assert.equal(isHostedConfig("https://abcdefghijklmnopqrst.supabase.co/rest", "sb_publishable_0123456789abcdef"), false);
  assert.equal(isHostedConfig("https://abcdefghijklmnopqrst.supabase.co", "sb_secret_0123456789abcdef0123"), false);
  assert.equal(isHostedConfig("https://abcdefghijklmnopqrst.supabase.co", "sb_publishable_0123456789abcdef"), true);

  // Email and password rules
  assert.equal(emailProblem("asha@example.test"), null);
  assert.ok(emailProblem(""));
  assert.ok(emailProblem("asha@"));
  assert.ok(emailProblem("a b@example.test"));
  assert.ok(passwordProblem("short"));
  assert.equal(passwordProblem("long enough"), null);

  // Rows from the server are checked like any other outside data
  const mapped = buildHostedState({
    me: { id: A, name: "Asha", handle: "asha", group_id: GROUP, color: "#0B6E56", joined_at: "2026-12-01T00:00:00+00:00" },
    posts: [
      {
        id: "p1",
        author_id: B,
        group_id: GROUP,
        kind: "food",
        text: "Jhol momo at the corner",
        place_id: null,
        created_at: "2026-12-14 06:00:00.123456+00",
        author: [{ name: "Bibek", handle: "bibek", color: "url(https://x.test/a.png)", group_id: GROUP, joined_at: "" }],
      },
      { id: "p2", author_id: B, group_id: "nowhere", kind: "food", text: "Unknown area", created_at: "2026-12-14T06:00:00Z" },
      { id: "p3", author_id: B, group_id: GROUP, kind: "advert", text: "Wrong kind", created_at: "2026-12-14T06:00:00Z" },
      "not a row",
      null,
    ],
    reviews: [
      { id: "r1", place_id: "x", author_id: B, stars: 4, dish: "Momo", text: "Good", tags: ["hangout", "made-up"], created_at: "2026-12-13T06:00:00Z", updated_at: "2026-12-13T07:00:00Z" },
      { id: "r2", place_id: "x", author_id: A, stars: 11, created_at: "2026-12-13T06:00:00Z" },
    ],
    likes: [
      { target_type: "post", target_id: "p1", member_id: A },
      { target_type: "page", target_id: "p1", member_id: A },
    ],
    reports: [{ target_type: "review", target_id: "r1", reason: "spam", created_at: "2026-12-14T06:00:00Z" }],
    localReports: [
      { target: { type: "post", id: "old" }, memberId: null, reason: "rude", createdAt: "2026-12-10T00:00:00.000Z" },
      { target: { type: "post", id: "other" }, memberId: "someone", reason: "rude", createdAt: "2026-12-10T00:00:00.000Z" },
    ],
  });
  assert.equal(mapped.sessionId, A);
  assert.equal(currentMember(mapped)?.color, "#0b6e56");
  assert.deepEqual(mapped.posts.map((post) => post.id), ["p1"]);
  assert.equal(mapped.posts[0].authorName, "Bibek");
  assert.equal(mapped.posts[0].authorColor, "", "an outside address is never used as a colour");
  assert.equal(mapped.posts[0].createdAt, "2026-12-14T06:00:00.123Z");
  assert.deepEqual(mapped.reviews.map((review) => review.id), ["r1"]);
  assert.deepEqual(mapped.reviews[0].tags, ["hangout"]);
  assert.deepEqual(mapped.likes, [`post:p1:${A}`]);
  assert.equal(mapped.reports.length, 2, "own report plus the one made signed out on this phone");
  assert.equal(buildHostedState({ me: null, posts: [], reviews: [], likes: [], reports: [], localReports: [] }).sessionId, null);

  // Server words become plain words, and never show raw
  assert.match(hostedMessage({ message: "Invalid login credentials" }, "x"), /do not match/);
  assert.match(hostedMessage({ message: "TypeError: Failed to fetch" }, "x"), /connection/);
  assert.match(hostedMessage({ message: "Too many posts in a few minutes", code: "P0001" }, "x"), /lot of posts/);
  assert.match(hostedMessage({ message: "new row violates row-level security policy", code: "42501" }, "x"), /Log in again/);
  assert.equal(hostedMessage({ message: "something odd <script>" }, "Fallback line."), "Fallback line.");

  // The app's steps, against the stand-in
  const db = new FakeDb();
  setTestClient(fakeClient(db));
  db.tables.profiles.push({ id: B, name: "Bibek", handle: "bibek", group_id: GROUP, color: "#1d4e89", joined_at: db.now() });
  db.users.push({ id: B, email: "bibek@example.test", password: "bibek-password", confirmed: true });
  db.tables.posts.push({ id: db.id(), author_id: B, group_id: GROUP, kind: "event", text: "Live music at 7", place_id: null, created_at: db.now() });
  const bibekPost = String(db.tables.posts[0].id);

  // Signed out: other people's posts show, nothing can be written
  await refreshFully();
  let state = readCommunity();
  assert.equal(state.sessionId, null);
  assert.equal(feedPosts(state, { groupId: null, city: null }).length, 1);
  assert.equal(state.posts[0].authorHandle, "bibek");
  refused(await hostedBackend.createPost({ text: "Hello from nobody", kind: "update", groupId: GROUP }), /Sign up/);
  refused(await hostedBackend.toggleLike({ type: "post", id: bibekPost }), /Sign up/);
  assert.equal(db.tables.posts.length, 1);

  // Sign-up checks
  const base = { name: "Asha", handle: "asha", groupId: GROUP, color: "#0b6e56" };
  refused(await hostedBackend.signUp(base), /email/i);
  refused(await hostedBackend.signUp({ ...base, email: "asha@example.test", password: "short" }), /password/i);
  refused(await hostedBackend.signUp({ ...base, handle: "bibek", email: "asha@example.test", password: "asha-password" }), /taken/);
  refused(await hostedBackend.signUp({ ...base, handle: "a", email: "asha@example.test", password: "asha-password" }), /username/);
  refused(await hostedBackend.signUp({ ...base, groupId: "nowhere", email: "asha@example.test", password: "asha-password" }), /area/);
  assert.equal(db.users.length, 1, "nothing was sent for a refused sign-up");

  // Sign-up that waits for the email link
  db.confirmEmail = true;
  assert.equal(must(await hostedBackend.signUp({ ...base, handle: "waiting", email: "wait@example.test", password: "wait-password" })), null);
  assert.equal(readCommunity().sessionId, null);
  refused(await hostedBackend.signIn({ email: "wait@example.test", password: "wait-password" }), /Confirm your email/);
  db.confirmEmail = false;

  // Sign-up that logs in at once
  const asha = must(await hostedBackend.signUp({ ...base, email: " Asha@Example.test ", password: "asha-password" }));
  assert.equal(asha?.handle, "asha");
  assert.equal(db.users.at(-1)?.email, "asha@example.test");
  state = readCommunity();
  assert.equal(currentMember(state)?.name, "Asha");
  const ashaId = String(currentMember(state)?.id);
  refused(await hostedBackend.signUp({ ...base, handle: "asha2", email: "asha@example.test", password: "asha-password" }), /already has an account/);

  // Post
  const post = must(await hostedBackend.createPost({ text: "  Momo stall open late tonight  ", kind: "food", groupId: GROUP }));
  assert.equal(db.tables.posts.length, 2);
  assert.equal(db.tables.posts[1].author_id, ashaId);
  assert.equal(db.tables.posts[1].text, "Momo stall open late tonight");
  assert.equal(post.id, db.tables.posts[1].id);
  assert.ok(post.createdAt.endsWith("Z"));
  await refreshFully();
  state = readCommunity();
  assert.deepEqual(feedPosts(state, { groupId: null, city: null }).map((row) => row.authorHandle), ["asha", "bibek"]);
  refused(await hostedBackend.createPost({ text: "Momo stall open late tonight", kind: "food", groupId: GROUP }), /already posted/);
  refused(await hostedBackend.createPost({ text: "x", kind: "food", groupId: GROUP }), /little more/);

  // Like, unlike, and a like the server refuses
  assert.equal(must(await hostedBackend.toggleLike({ type: "post", id: bibekPost })), true);
  assert.equal(db.tables.likes.length, 1);
  assert.equal(db.tables.likes[0].member_id, ashaId);
  assert.equal(hasLiked(readCommunity(), { type: "post", id: bibekPost }), true);
  assert.equal(must(await hostedBackend.toggleLike({ type: "post", id: bibekPost })), false);
  assert.equal(db.tables.likes.length, 0);
  db.failNext = "likes";
  refused(await hostedBackend.toggleLike({ type: "post", id: bibekPost }), /connection/);
  assert.equal(hasLiked(readCommunity(), { type: "post", id: bibekPost }), false, "a refused like is taken back");
  db.tables.likes.push({ target_type: "post", target_id: bibekPost, member_id: ashaId, created_at: db.now() });
  assert.equal(must(await hostedBackend.toggleLike({ type: "post", id: bibekPost })), true, "a like already on the server counts as done");
  await refreshFully();
  assert.equal(likeCount(readCommunity(), { type: "post", id: bibekPost }), 1);

  // Review: new, edited, and one already made from another phone
  const review = must(await hostedBackend.saveReview({ placeId: "place-1", stars: 5, dish: "Jhol momo", text: "Great", tags: ["hangout"] }));
  assert.equal(db.tables.reviews.length, 1);
  const edited = must(await hostedBackend.saveReview({ placeId: "place-1", stars: 4, text: "Good" }));
  assert.equal(edited.id, review.id);
  assert.equal(db.tables.reviews.length, 1);
  assert.equal(db.tables.reviews[0].stars, 4);
  assert.equal(edited.createdAt, review.createdAt);
  assert.ok(edited.updatedAt > review.updatedAt);
  db.tables.reviews.push({ id: db.id(), place_id: "place-2", author_id: ashaId, stars: 2, dish: "", text: "", tags: [], created_at: db.now(), updated_at: db.now() });
  const merged = must(await hostedBackend.saveReview({ placeId: "place-2", stars: 3 }));
  assert.equal(db.tables.reviews.length, 2);
  assert.equal(db.tables.reviews[1].stars, 3);
  assert.equal(merged.id, db.tables.reviews[1].id);
  assert.equal(placeReviews(readCommunity(), "place-2").length, 1);
  refused(await hostedBackend.saveReview({ placeId: "place-3", stars: 0 }), /star/);

  // Report: sent once, hidden for the sender
  must(await hostedBackend.report({ type: "post", id: bibekPost }, "spam"));
  must(await hostedBackend.report({ type: "post", id: bibekPost }, "spam"));
  assert.equal(db.tables.reports.length, 1);
  assert.equal(feedPosts(readCommunity(), { groupId: null, city: null }).length, 1);
  await refreshFully();
  assert.equal(feedPosts(readCommunity(), { groupId: null, city: null }).length, 1, "still hidden after reading from the server");

  // A change made while the server is answering is not overwritten by the older answer
  db.delayMs = 30;
  const slow = refreshFully();
  await new Promise((resolve) => setTimeout(resolve, 5));
  db.delayMs = 0;
  const quick = must(await hostedBackend.createPost({ text: "Posted during a slow read", kind: "update", groupId: GROUP }));
  assert.ok(readCommunity().posts.some((row) => row.id === quick.id));
  await slow;
  await refreshFully();
  assert.ok(readCommunity().posts.some((row) => row.id === quick.id));

  // Only your own things can be deleted
  refused(await hostedBackend.deletePost(bibekPost), /your own/);
  must(await hostedBackend.deletePost(post.id));
  assert.equal(db.tables.posts.some((row) => row.id === post.id), false);
  must(await hostedBackend.deleteReview(review.id));
  assert.equal(db.tables.reviews.length, 1);
  assert.equal(readCommunity().reviews.some((row) => row.id === review.id), false);

  // A lost connection keeps what was on screen
  db.failNext = "posts";
  refused(await hostedBackend.createPost({ text: "This one does not get through", kind: "update", groupId: GROUP }), /connection/);
  assert.equal(readCommunity().posts.some((row) => row.text === "This one does not get through"), false);

  // Log out and back in
  must(await hostedBackend.signOut());
  assert.equal(readCommunity().sessionId, null);
  assert.equal(db.uid, null);
  await refreshFully();
  assert.ok(readCommunity().posts.length >= 1, "posts stay readable when logged out");
  refused(await hostedBackend.signIn({ memberId: ashaId }), /email and password/);
  refused(await hostedBackend.signIn({ email: "asha@example.test", password: "wrong-password" }), /do not match/);
  refused(await hostedBackend.signIn({ email: "asha@example.test", password: "" }), /password/);
  must(await hostedBackend.signIn({ email: "ASHA@example.test", password: "asha-password" }));
  assert.equal(currentMember(readCommunity())?.handle, "asha");
  assert.equal(hasLiked(readCommunity(), { type: "post", id: bibekPost }), true, "likes come back with the account");

  // Nothing here is kept under the key for data made on the device
  assert.equal(storage.has("nearby-community"), false);
  assert.equal(storage.has("nearby-community-cloud"), true);

  console.log("check-hosted: ok");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
