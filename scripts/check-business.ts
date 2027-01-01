/** Adding, claiming and verifying a business, run against the in-memory stand-in. No network. */
import assert from "node:assert/strict";
import { StandIn } from "./stand-in";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://abcdefghijklmnopqrst.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_KEY = "sb_publishable_test_0123456789abcdef";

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

const OWNER = "00000000-0000-4000-8000-00000000000a";
const RIVAL = "00000000-0000-4000-8000-00000000000b";
const REVIEWER = "00000000-0000-4000-8000-00000000000e";

async function main() {
  const logic = await import("../src/lib/business/logic");
  const { BUSINESS_KEY, findPlace, readBusiness } = await import("../src/lib/business/store");
  const { BUSINESS_ON, business, refreshBusiness } = await import("../src/lib/business/backend");
  const { setTestClient } = await import("../src/lib/community/hosted");
  const { SPOTS, searchSpots, spotById, spotsNear } = await import("../src/lib/spots/data");
  const { cityInfo } = await import("../src/lib/spots/buckets");
  const { LOCAL_DATA_KEYS } = await import("../src/lib/local-profile");

  // ---- Plain rules
  assert.equal(logic.normalizeWebsite("example.com/menu"), "https://example.com/menu");
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "https://user:pw@example.com", "nonsense", "ftp://a.b"]) {
    assert.equal(logic.normalizeWebsite(bad), null, `${bad} is not a website`);
  }
  assert.equal(logic.normalizeInstagram("https://www.instagram.com/test.momo/?hl=en"), "test.momo");
  assert.equal(logic.normalizeInstagram("@test_momo"), "test_momo");
  assert.equal(logic.normalizeInstagram("two words"), null);
  assert.equal(logic.phoneProblem("+977 1-4700000"), null);
  assert.ok(logic.phoneProblem("12"));
  assert.ok(logic.phoneProblem("call me maybe"));
  assert.deepEqual(logic.parsePoint("27.71539, 85.31234"), { lat: 27.71539, lng: 85.31234 });
  assert.equal(logic.parsePoint("28.61, 77.21"), null, "a point outside Nepal is refused");
  assert.equal(logic.parsePoint("Thamel"), null);
  assert.equal(logic.canClaim({ kinds: ["area"] }), false);
  assert.equal(logic.canClaim({ kinds: ["sunset"] }), false);
  assert.equal(logic.canClaim({ kinds: ["sunset", "bar"] }), true);
  assert.ok(logic.kindsFor("live").every((kind) => kind.id !== "area"));
  assert.ok(LOCAL_DATA_KEYS.includes(BUSINESS_KEY), "clearing this device clears the saved listings too");
  assert.ok(BUSINESS_ON, "the test runs with the shared backend on");

  const place = { bucket: "eat", kind: "momo", name: "Test Momo Ghar", city: "pokhara", area: "Lakeside", point: null, line: "", hours: "", phone: "", website: "", instagram: "" } as const;
  const draft = logic.checkListing(place);
  assert.ok(draft.ok && draft.value.approx && draft.value.lat === cityInfo("pokhara").lat, "no point uses the middle of the town, and says so");
  for (const [change, why] of [
    [{ name: " " }, "a name"],
    [{ kind: "area" }, "a business kind"],
    [{ area: "" }, "an area"],
    [{ website: "javascript:alert(1)" }, "a safe website"],
    [{ phone: "abc" }, "a phone number"],
    [{ point: { lat: 51, lng: 0 } }, "a point in Nepal"],
  ] as const) {
    assert.equal(logic.checkListing({ ...place, ...change } as Parameters<typeof logic.checkListing>[0]).ok, false, `needs ${why}`);
  }

  // Rows from the database are checked again before they can become a link.
  const bad = { id: "x", bucket: "eat", kind: "momo", name: "Bad", city: "kathmandu", lat: 27.7, lng: 85.3, status: "live", website: "javascript:alert(1)", instagram: "a b", phone: "x" };
  const [read] = logic.readListings([bad]);
  assert.deepEqual([read.website, read.instagram, read.phone], [null, null, null]);
  assert.equal(logic.readListings([{ ...bad, city: "atlantis" }, { ...bad, kind: "casino" }, null, 4]).length, 0);

  // ---- The whole way through
  const db = new StandIn();
  db.addMember(OWNER, "Asha", "asha");
  db.addMember(RIVAL, "Bibek", "bibek");
  db.addMember(REVIEWER, "Nearby", "nearby_team");
  db.reviewers.add(REVIEWER);
  setTestClient(db.client());
  const as = async (uid: string | null) => {
    db.uid = uid;
    await refreshBusiness();
  };
  const claim = { role: "owner", contactName: "Asha T", contactPhone: "9811111111", proof: "the sign" } as const;

  await as(null);
  assert.equal(readBusiness().status, "ready");
  assert.equal((await business.addListing(place)).ok, false, "signed out cannot add");

  await as(OWNER);
  const added = await business.addListing(place);
  assert.ok(added.ok);
  const addedId = added.ok ? added.value : "";
  assert.equal(readBusiness().listings.length, 0, "a new place waits");
  assert.equal(findPlace(readBusiness(), addedId)?.name, "Test Momo Ghar", "its sender can see it");
  assert.ok((await business.claim({ ...claim, placeId: addedId })).ok);
  assert.ok((await business.claim({ ...claim, placeId: SPOTS[0].id })).ok);
  const twice = await business.claim({ ...claim, placeId: SPOTS[0].id });
  assert.ok(!twice.ok && /already have a claim/.test(twice.error));
  assert.equal(readBusiness().myClaims.length, 2);
  assert.match(readBusiness().myClaims[0].code, /^\d{6}$/);
  assert.equal(readBusiness().reviewer, false);
  assert.equal(readBusiness().queueClaims.length, 0);
  assert.equal((await business.answerClaim(readBusiness().myClaims[0].id, "verified")).ok, false, "nobody approves their own way in");
  assert.ok(![...storage.values()].some((value) => /9811111111|Asha T|the sign/.test(value)), "contact details never reach the browser's storage");

  await as(RIVAL);
  assert.equal(readBusiness().myClaims.length, 0, "another member sees no claims");
  assert.equal(findPlace(readBusiness(), addedId), null, "another member does not see a waiting place");
  assert.ok((await business.claim({ ...claim, contactName: "Bibek K", placeId: SPOTS[0].id })).ok);

  await as(REVIEWER);
  assert.ok(readBusiness().reviewer);
  assert.equal(readBusiness().queueListings.length, 1);
  assert.equal(readBusiness().queueClaims.length, 3);
  const first = readBusiness().queueClaims.find((row) => row.placeId === SPOTS[0].id && row.handle === "asha");
  const second = readBusiness().queueClaims.find((row) => row.placeId === SPOTS[0].id && row.handle === "bibek");
  assert.ok(first && second);
  assert.ok((await business.answerListing(readBusiness().queueListings[0].id, "live")).ok);
  assert.ok((await business.answerClaim(first.id, "verified")).ok);
  const late = await business.answerClaim(second.id, "verified");
  assert.ok(!late.ok && /already has a verified owner/.test(late.error), "one verified owner per place");
  assert.ok((await business.answerClaim(second.id, "declined", "wrong_code")).ok);

  await as(RIVAL);
  const told = readBusiness().myClaims[0];
  assert.deepEqual([told.status, told.reason, told.contactName, told.contactPhone], ["declined", "wrong_code", "", ""], "a declined claim keeps no contact details");
  assert.equal((await business.saveDetails(SPOTS[0].id, { hours: "Closed", phone: "", website: "", instagram: "" })).ok, true);
  assert.equal(readBusiness().verified[0].hours, null, "only the owner's own changes land");

  await as(OWNER);
  assert.ok((await business.saveDetails(SPOTS[0].id, { hours: "Daily 9:00 to 20:00", phone: "", website: "test.example", instagram: "" })).ok);
  const shown = logic.withOwnerDetails(SPOTS[0], readBusiness().verified[0]);
  assert.equal(shown.hours, "Daily 9:00 to 20:00");
  assert.equal(shown.website, "https://test.example/");
  assert.equal(shown.phone, SPOTS[0].phone, "an empty box leaves the guide's own detail");

  // The added place now sits with the others, for everyone.
  await as(null);
  const extra = readBusiness().listings.map(logic.listingSpot);
  assert.equal(extra.length, 1);
  assert.equal(readBusiness().myClaims.length, 0, "logging out leaves no claims behind");
  const near = spotsNear("eat", "pokhara", cityInfo("pokhara"), "momo", extra);
  assert.ok(near.some((spot) => spot.id === addedId));
  assert.ok(!spotsNear("eat", "pokhara", cityInfo("pokhara"), "momo").some((spot) => spot.id === addedId));
  assert.equal(searchSpots("test momo ghar", 24, extra)[0].id, addedId);
  assert.equal(spotById(addedId), null, "the guide's own list is not changed");

  // Giving it up takes the badge down.
  await as(OWNER);
  const mine = readBusiness().myClaims.find((row) => row.status === "verified");
  assert.ok(mine && (await business.dropClaim(mine.id)).ok);
  assert.equal(readBusiness().verified.length, 0);

  // Turning a new place down turns its claim down too, and its contact details go.
  const spare = await business.addListing({ ...place, name: "Spare Momo" });
  assert.ok(spare.ok && (await business.claim({ ...claim, placeId: spare.value })).ok);
  await as(REVIEWER);
  assert.ok((await business.answerListing(readBusiness().queueListings[0].id, "declined")).ok);
  assert.ok(!readBusiness().queueClaims.some((row) => spare.ok && row.placeId === spare.value), "no claim is left waiting on a place that was turned down");
  await as(OWNER);
  assert.ok(readBusiness().myClaims.some((row) => spare.ok && row.placeId === spare.value && row.status === "declined" && !row.contactPhone));
  const other = await business.addListing({ ...place, name: "Other Momo" });
  assert.ok(other.ok && (await business.claim({ ...claim, placeId: other.value })).ok);
  assert.ok((await business.dropListing(other.ok ? other.value.slice(2) : "")).ok);
  assert.ok(!readBusiness().myClaims.some((row) => other.ok && row.placeId === other.value), "taking a place back takes its claim along");

  // A database without the business tables turns this part off, quietly.
  db.missing = true;
  await refreshBusiness();
  assert.equal(readBusiness().status, "off");

  console.log("check-business: ok");
}

void main();
