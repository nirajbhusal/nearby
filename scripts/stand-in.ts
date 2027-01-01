/**
 * A stand-in for the Supabase client, in memory, with the same answers and refusals as
 * `supabase/schema.sql` and `supabase/business.sql` for the calls the business screens make.
 * Used by `check-business.ts` and by the phone preview. It never reaches the real site.
 */
type Row = Record<string, unknown>;
type Answer = { data: unknown; error: { message: string; code?: string } | null };

const PUBLIC_LISTING = ["id", "bucket", "kind", "name", "city", "area", "lat", "lng", "approx", "line", "hours", "phone", "website", "instagram", "status", "created_at"];

export class StandIn {
  uid: string | null = null;
  tables: Record<string, Row[]> = {
    profiles: [],
    posts: [],
    reviews: [],
    likes: [],
    reports: [],
    business_listings: [],
    business_claims: [],
    verified_places: [],
  };
  reviewers = new Set<string>();
  /** Like a database where `business.sql` has not been run. */
  missing = false;
  private count = 0;
  private clock = Date.now() - 3_600_000;

  id(): string {
    this.count += 1;
    return `10000000-0000-4000-8000-${String(this.count).padStart(12, "0")}`;
  }
  now(): string {
    this.clock += 1000;
    return new Date(this.clock).toISOString().replace("Z", "+00:00");
  }
  addMember(id: string, name: string, handle: string, color = "#2563d9"): void {
    this.tables.profiles.push({ id, name, handle, color, group_id: "thamel", joined_at: this.now() });
  }
  get isReviewer(): boolean {
    return Boolean(this.uid && this.reviewers.has(this.uid));
  }

  /** Which rows the signed-in person may read. */
  visible(table: string): Row[] {
    const rows = this.tables[table];
    if (table === "business_listings") {
      return rows.filter((row) => row.status === "live" || (this.uid && row.submitted_by === this.uid) || this.isReviewer);
    }
    if (table === "business_claims") return rows.filter((row) => (this.uid && row.member_id === this.uid) || this.isReviewer);
    if (table === "reports") return rows.filter((row) => row.member_id === this.uid);
    return rows;
  }

  insert(table: string, input: Row): Answer {
    if (!this.uid) return denied(table);
    const row: Row = { ...input, id: this.id(), created_at: this.now() };
    if (table === "business_listings") {
      if (this.tables[table].filter((other) => other.submitted_by === this.uid).length >= 5) return raised("Too many listings today");
      Object.assign(row, { status: "pending", submitted_by: this.uid });
    } else if (table === "business_claims") {
      if (this.tables.verified_places.some((place) => place.place_id === row.place_id)) return raised("Place already verified");
      if (this.tables[table].some((other) => other.place_id === row.place_id && other.member_id === this.uid && other.status !== "declined")) {
        return { data: null, error: { message: "duplicate key value", code: "23505" } };
      }
      Object.assign(row, { status: "pending", member_id: this.uid, code: String(100000 + ((this.count * 7919 + 482913) % 900000)), reason: null });
    } else if (table === "reviews") {
      if (this.tables.verified_places.some((place) => place.place_id === row.place_id && place.owner_id === this.uid)) return raised("Own place review");
      if (this.tables[table].some((other) => other.place_id === row.place_id && other.author_id === this.uid)) {
        return { data: null, error: { message: "duplicate key value", code: "23505" } };
      }
      Object.assign(row, { author_id: this.uid, updated_at: row.created_at });
    } else if (table === "posts") {
      Object.assign(row, { author_id: this.uid });
    } else {
      Object.assign(row, { member_id: this.uid });
    }
    this.tables[table].push(row);
    return { data: [row], error: null };
  }

  /** Rows the signed-in person may change or delete. */
  own(table: string): Row[] {
    const key = { business_listings: "submitted_by", business_claims: "member_id", verified_places: "owner_id", posts: "author_id", reviews: "author_id", profiles: "id" }[table] ?? "member_id";
    return this.tables[table].filter((row) => this.uid && row[key] === this.uid);
  }

  drop(table: string, gone: Row[]): void {
    this.tables[table] = this.tables[table].filter((row) => !gone.includes(row));
    if (table === "business_claims") {
      for (const claim of gone.filter((row) => row.status === "verified")) this.unverify(claim);
    }
    if (table === "business_listings") {
      for (const listing of gone) this.drop("business_claims", this.tables.business_claims.filter((claim) => claim.place_id === `b-${String(listing.id)}`));
    }
  }

  private claimsOn(listing: Row): Row[] {
    return this.tables.business_claims.filter((claim) => claim.place_id === `b-${String(listing.id)}` && claim.status !== "declined");
  }

  private decline(claim: Row, reason: unknown): void {
    this.unverify(claim);
    Object.assign(claim, { status: "declined", code: null, contact_name: null, contact_phone: null, proof: null, reason });
  }

  private unverify(claim: Row): void {
    this.tables.verified_places = this.tables.verified_places.filter((row) => !(row.place_id === claim.place_id && row.owner_id === claim.member_id));
  }

  rpc(name: string, args: Row = {}): Answer {
    if (this.missing) return { data: null, error: { message: "Could not find the function", code: "PGRST202" } };
    if (name === "is_reviewer") return { data: this.isReviewer, error: null };
    if (name === "my_business_listings") return { data: this.own("business_listings").map((row) => row.id), error: null };
    if (!this.isReviewer) return { data: null, error: { message: "Reviewers only", code: "42501" } };
    if (name === "review_listing") {
      const row = this.tables.business_listings.find((item) => item.id === args.listing_id);
      if (!row) return raised("Gone");
      row.status = args.verdict;
      if (args.verdict === "declined") for (const claim of this.claimsOn(row)) this.decline(claim, "other");
      return { data: null, error: null };
    }
    const claim = this.tables.business_claims.find((item) => item.id === args.claim_id);
    if (!claim) return raised("Gone");
    if (args.verdict === "verified") {
      if (claim.status !== "pending") return raised("Already answered");
      if (this.tables.verified_places.some((row) => row.place_id === claim.place_id)) return raised("Place already verified");
      this.tables.verified_places.push({
        place_id: claim.place_id,
        owner_id: claim.member_id,
        verified_at: this.now(),
        hours: null,
        phone: null,
        website: null,
        instagram: null,
      });
      this.tables.reviews = this.tables.reviews.filter((row) => !(row.place_id === claim.place_id && row.author_id === claim.member_id));
      Object.assign(claim, { status: "verified", code: null });
    } else {
      this.decline(claim, args.why ?? "other");
    }
    return { data: null, error: null };
  }

  client() {
    return {
      from: (table: string) => new StandInQuery(this, table),
      rpc: async (name: string, args?: Row) => this.rpc(name, args),
      auth: {
        getSession: async () => ({ data: { session: this.uid ? { user: { id: this.uid } } : null }, error: null }),
        signOut: async () => {
          this.uid = null;
          return { error: null };
        },
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      },
    };
  }
}

function denied(table: string): Answer {
  return { data: null, error: { message: `permission denied for table ${table}`, code: "42501" } };
}
function raised(message: string): Answer {
  return { data: null, error: { message, code: "P0001" } };
}

class StandInQuery implements PromiseLike<Answer> {
  private op: "select" | "insert" | "update" | "delete" = "select";
  private payload: Row = {};
  private filters: [string, unknown][] = [];
  private columns = "*";
  private sort: [string, boolean] | null = null;
  private span: [number, number] | null = null;
  private one: "single" | "maybe" | null = null;

  constructor(
    private db: StandIn,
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
    this.sort ??= [column, options?.ascending !== false];
    return this;
  }
  limit(count: number) {
    this.span = [0, count - 1];
    return this;
  }
  range(from: number, to: number) {
    this.span = [from, to];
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
    return Promise.resolve().then(() => this.run()).then(done, failed);
  }

  private shape(rows: Row[]): Answer {
    const author = (id: unknown) => this.db.tables.profiles.find((profile) => profile.id === id) ?? null;
    const out = rows.map((row) => {
      if (this.table === "business_listings") return Object.fromEntries(PUBLIC_LISTING.map((key) => [key, row[key] ?? null]));
      if (this.table === "verified_places") {
        return Object.fromEntries(Object.entries(row).filter(([key]) => key !== "owner_id"));
      }
      if (this.columns.includes("sender:profiles!")) return { ...row, sender: author(row.member_id) };
      if (this.columns.includes("author:profiles!")) return { ...row, author: author(row.author_id) };
      return { ...row };
    });
    if (this.one) return { data: out[0] ?? null, error: this.one === "single" && out.length !== 1 ? { message: "not one row", code: "PGRST116" } : null };
    return { data: out, error: null };
  }

  private run(): Answer {
    const { db, table } = this;
    if (db.missing && /^(business|verified)_/.test(table)) return { data: null, error: { message: "Could not find the table", code: "PGRST205" } };
    const match = (row: Row) => this.filters.every(([column, value]) => row[column] === value);
    if (this.op === "select") {
      if (table === "business_claims" && !db.uid) return denied(table);
      let rows = db.visible(table).filter(match);
      if (this.sort) {
        const [column, up] = this.sort;
        rows = [...rows].sort((a, b) => String(a[column]).localeCompare(String(b[column])) * (up ? 1 : -1));
      }
      if (this.span) rows = rows.slice(this.span[0], this.span[1] + 1);
      return this.shape(rows);
    }
    if (!db.uid) return denied(table);
    if (this.op === "insert") {
      const answer = db.insert(table, this.payload);
      return answer.error ? answer : this.shape(answer.data as Row[]);
    }
    const mine = db.own(table).filter((row) => match(row) && !(this.op === "delete" && table === "business_listings" && row.status === "live"));
    if (this.op === "update") for (const row of mine) Object.assign(row, this.payload);
    else db.drop(table, mine);
    return this.shape(mine);
  }
}
