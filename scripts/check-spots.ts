/** The four buckets: place data, search, links, dealt plans, festivals and older saved places. */
import assert from "node:assert/strict";
import { GLYPHS, glyphFor } from "../src/components/spots/glyphs";
import { byMonth, countdown, happeningCities, searchHappenings, happeningById, happeningCalendar, happeningHref, HAPPENINGS, happeningsAt } from "../src/lib/happenings";
import { parseProfile, parseSaved } from "../src/lib/local-profile";
import { haversineKm } from "../src/lib/geo";
import { readableHours } from "../src/lib/nepal/format";
import { BUCKETS, CITIES } from "../src/lib/spots/buckets";
import { PLAN_CITIES, SPOTS, dealPlan, kindLabels, nearestCity, searchSpots, spotById, spotsInBucket, spotsNear } from "../src/lib/spots/data";
import { readExplorerState, spotHref, writeExplorerSearch } from "../src/lib/spots/query";

// Every place is usable on the map and belongs to a filter in its bucket.
assert.equal(new Set(SPOTS.map((spot) => spot.id)).size, SPOTS.length, "place ids are unique across buckets");
for (const spot of SPOTS) {
  const info = BUCKETS.find((bucket) => bucket.id === spot.bucket);
  assert.ok(info && spot.name && spot.kinds.length > 0, `${spot.id} is complete`);
  assert.ok(spot.kinds.every((kind) => info.filters.some((filter) => filter.id === kind)), `${spot.id} has only known kinds`);
  assert.ok(CITIES.some((city) => city.id === spot.city), `${spot.name} belongs to a known destination`);
  assert.ok(spot.lat > 26.3 && spot.lat < 30.5 && spot.lng > 80.0 && spot.lng < 88.3, `${spot.name} sits inside the country`);
  assert.ok(glyphFor(spot) in GLYPHS, `${spot.name} has a drawing`);
}

// Every filter on the row leads somewhere in at least one city, and nothing falls between filters.
for (const bucket of BUCKETS) {
  const seen = new Set<string>();
  for (const filter of bucket.filters) {
    const rows = CITIES.flatMap((city) => spotsNear(bucket.id, city.id, city, filter.id));
    assert.ok(rows.length > 0, `${bucket.id} ${filter.id} has places`);
    for (const row of rows) seen.add(row.id);
  }
  assert.equal(seen.size, spotsInBucket(bucket.id).length, `every ${bucket.id} place shows under some filter`);
  for (const city of CITIES) {
    const near = spotsNear(bucket.id, city.id, city);
    const minimum = city.id === "kathmandu" || city.id === "pokhara" ? 15 : 0;
    assert.ok(near.length >= minimum, `${bucket.id} has a real choice in ${city.id}`);
    assert.ok(near.every((row, index) => index === 0 || near[index - 1].distanceKm <= row.distanceKm), "closest first");
  }
}

assert.equal(CITIES.length, 29, "twenty-nine destinations");
assert.equal(SPOTS.length, 660, "every listed place is loaded");
for (const city of CITIES) {
  assert.ok(SPOTS.some((spot) => spot.city === city.id), `${city.id} has places`);
}
assert.ok(spotsNear("eat", "all", CITIES[0]).length === spotsInBucket("eat").length, "All lists every eat place");

// The work, charging and course sections are gone from what people read.
const PRACTICAL = /\b(charg(er|ing)|EV|tech jobs?|hiring|cowork\w*|wi-?fi|visa|sim card|bootcamp|remote work)\b/i;
for (const spot of SPOTS) {
  const copy = [spot.line, ...spot.perks, ...kindLabels(spot)].join(" ");
  assert.equal(PRACTICAL.test(copy), false, `${spot.name}: ${copy}`);
}

// Search
const names = (query: string) => searchSpots(query).map((spot) => spot.name);
assert.equal(names("honacha")[0], "Honacha");
assert.ok(searchSpots("momo").every((spot) => spot.bucket === "eat"));
assert.ok(names("rooftop bar thamel").includes("Flock Hostel Kathmandu"));
assert.ok(searchSpots("live music pokhara").every((spot) => spot.city === "pokhara"));
assert.ok(names("cafés near me").length > 0, "accents and filler words do not get in the way");
assert.deepEqual(searchSpots("zzzz"), []);
assert.deepEqual(searchSpots("near me"), []);

// Links survive a round trip
const link = "?city=pokhara&cat=sunset&id=n1&view=map&near=1";
assert.equal(writeExplorerSearch(readExplorerState("hangout", new URLSearchParams(link))), link);
assert.equal(readExplorerState("eat", new URLSearchParams()).view, "list", "a bucket opens on the list");
assert.equal(readExplorerState("eat", new URLSearchParams("view=list")).view, "list");
assert.equal(writeExplorerSearch(readExplorerState("eat", new URLSearchParams("view=list"))), "", "list is the default, so it stays out of the address");
assert.equal(readExplorerState("eat", new URLSearchParams("cat=sunset")).filter, "all", "a filter from another bucket is ignored");
assert.equal(readExplorerState("eat", new URLSearchParams("city=chitwan")).city, "chitwan");
assert.equal(readExplorerState("eat", new URLSearchParams("city=all")).city, "all");
assert.equal(readExplorerState("eat", new URLSearchParams("city=bandipur")).city, "bandipur");
const busyBee = SPOTS.find((spot) => spot.name === "Busy Bee");
assert.ok(busyBee);
assert.equal(spotHref(busyBee), `/hangout/?city=pokhara&id=${busyBee.id}`);
assert.equal(nearestCity(28.2, 83.9), "pokhara");
assert.equal(nearestCity(27.5785, 84.4945), "chitwan");
assert.equal(nearestCity(27.9378, 84.4063), "bandipur");
assert.equal(nearestCity(28.4499, 81.2433), "bardiya");

// A dealt plan goes eat, hang out, play, in one city, with stops close together
for (const city of PLAN_CITIES) {
  for (let step = 0; step < 40; step += 1) {
    const plan = dealPlan(city.id, () => step / 40);
    assert.deepEqual(plan.map((spot) => spot.bucket), ["eat", "hangout", "play"]);
    assert.ok(plan.every((spot) => spot.city === city.id));
    for (const [index, spot] of plan.slice(1).entries()) assert.ok(haversineKm(plan[index].lat, plan[index].lng, spot.lat, spot.lng) <= 12, `${city.id} stops are close together`);
  }
}

// Festivals, by the date in Nepal
const at = (iso: string) => happeningsAt(new Date(iso)).on.map((item) => item.id);
assert.ok(!at("2026-12-27T18:14:00Z").includes("pokhara-street-festival-2027"), "still the 27th in Nepal");
assert.ok(at("2026-12-27T18:16:00Z").includes("pokhara-street-festival-2027"), "just past midnight on the 28th");
assert.ok(at("2027-01-01T18:00:00Z").includes("pokhara-street-festival-2027"), "the last day counts");
assert.ok(!at("2027-01-01T18:16:00Z").includes("pokhara-street-festival-2027"));
assert.equal(at("2027-01-01T18:16:00Z")[0], "thaiba-fest-2027", "a one-day event comes before the long fairs");
assert.equal(at("2027-01-15T06:00:00Z")[0], "maghe-sankranti-2027", "a countrywide festival leads the day");
const streetFestival = happeningById("pokhara-street-festival-2027");
assert.ok(streetFestival);
assert.equal(countdown(streetFestival, new Date("2026-12-28T11:00:00Z")), "On now");
assert.equal(countdown(streetFestival, new Date("2026-12-27T06:00:00Z")), "Tomorrow");
assert.equal(new Set(HAPPENINGS.map((item) => item.id)).size, HAPPENINGS.length, "event ids are unique");
assert.ok(HAPPENINGS.length >= 100, "the calendar covers the whole year and the whole country");
const newYear = new Date("2027-01-02T06:00:00Z");
assert.deepEqual(byMonth(happeningsAt(newYear).next).map((month) => month.id), [...new Set(happeningsAt(newYear).next.map((item) => item.start.slice(0, 7)))], "months run in order, once each");
assert.ok(happeningCities(newYear).some((city) => city.id === "chitwan"), "towns with their own events get a chip");
assert.ok(searchHappenings("chitwan mahotsav", newYear).some((item) => item.id === "chitwan-mahotsav-2027"));
assert.ok(searchHappenings("dashain", newYear).some((item) => item.id === "dashain-2027"));
assert.deepEqual(searchHappenings("zzzz", newYear), []);
for (const item of HAPPENINGS) for (const id of item.also ?? []) assert.ok(CITIES.some((city) => city.id === id), `${item.id} also names a known town`);
for (const item of HAPPENINGS) {
  assert.ok(item.start <= item.end && item.source.startsWith("https://"), `${item.id} has dates and a source`);
  assert.equal(happeningHref(item.id), `/happening/${item.id}/`);
  assert.equal(happeningById(item.id)?.name, item.name);
  assert.match(happeningCalendar(item), /DTSTART;VALUE=DATE:/);
  const copy = [item.name, item.where, item.line, ...(item.facts ?? [])].join(" ");
  assert.equal(/\bNepal\b/.test(copy), false, `${item.id} copy stays free of the country name`);
}
assert.equal(happeningsAt(new Date("2027-01-02T06:00:00Z")).on.some((item) => item.id === "pokhara-street-festival-2027"), false, "past events drop off");
assert.equal(happeningById("missing"), null);

// Places saved before the redesign
const old = parseSaved(
  JSON.stringify([
    { id: "n3635819238", kind: "food", title: "Once Upon a Time", subtitle: "", href: "/food/?id=n3635819238&city=pokhara" },
    { id: "ktm-stay-flock-hostel", kind: "stay", title: "Flock", subtitle: "", href: "/nomad/?city=kathmandu&stay=ktm-stay-flock-hostel" },
    { id: "x", kind: "charger", title: "Plug", subtitle: "", href: "/charge/?id=x" },
  ]),
);
assert.deepEqual(
  old.map((row) => [row.kind, row.href]),
  [
    ["eat", "/eat/?city=pokhara&id=n3635819238"],
    ["live", "/live/?city=kathmandu&id=ktm-stay-flock-hostel"],
  ],
);
assert.ok(old.every((row) => spotById(row.id)), "saved places still open");
assert.equal(parseProfile(JSON.stringify({ name: "Asha", homeCity: "Lalitpur", evOn: true })).homeCity, "Kathmandu");

// Hours in plain words
assert.equal(readableHours("Mo-Su 17:00-24:00"), "Daily 17:00 to 24:00");
assert.equal(readableHours("Su-Th 12:00-23:30; Fr 12:00-24:00"), "Sun to Thu 12:00 to 23:30, Fri 12:00 to 24:00");
assert.equal(readableHours("24/7"), "Open day and night");

console.log(`spot checks passed (${SPOTS.length} places)`);
