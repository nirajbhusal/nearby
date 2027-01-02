/** What comes round every week: the data, the days in Nepal, and how listings age. `--due` lists what to check again. */
import assert from "node:assert/strict";
import { GLYPHS } from "../src/components/spots/glyphs";
import { CITIES } from "../src/lib/spots/buckets";
import { spotById } from "../src/lib/spots/data";
import {
  DROP_AFTER_DAYS,
  RECHECK_AFTER_DAYS,
  WEEKDAYS,
  WEEKLY,
  WEEKLY_KINDS,
  checkedLabel,
  currentWeekly,
  daysSinceCheck,
  isDaily,
  isOverToday,
  needsRecheck,
  nepalWeekday,
  weekFrom,
  weeklyCities,
  weeklyHref,
  weeklyOn,
  weeklyPlace,
  weeklyTime,
  type WeeklyEvent,
} from "../src/lib/weekly";

if (process.argv.includes("--due")) {
  const now = new Date();
  const due = WEEKLY.filter((item) => needsRecheck(item, now)).sort((a, b) => a.checked.localeCompare(b.checked));
  for (const item of due) console.log(`${item.checked}  ${item.name} (${item.days.join(", ")})\n            ${item.source.url}${item.ask ? `\n            ${item.ask}` : ""}`);
  console.log(`${due.length} of ${WEEKLY.length} due a check`);
  process.exit(0);
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
assert.equal(new Set(WEEKLY.map((item) => item.id)).size, WEEKLY.length, "ids are unique");
for (const item of WEEKLY) {
  assert.match(item.id, /^[a-z0-9-]+$/);
  assert.ok(item.name && item.where && item.line, `${item.id} is complete`);
  assert.ok(item.days.length > 0 && new Set(item.days).size === item.days.length, `${item.id} has days`);
  assert.ok(item.days.every((day) => WEEKDAYS.some((known) => known.id === day)), `${item.id} has real days`);
  assert.ok(item.start === null ? item.when : TIME.test(item.start), `${item.id} has a time, or says it has none`);
  assert.ok(item.end === undefined || (TIME.test(item.end) && item.start && item.end > item.start), `${item.id} ends after it starts`);
  assert.ok(CITIES.some((city) => city.id === item.city), `${item.id} is in a known destination`);
  assert.ok(WEEKLY_KINDS[item.kind] && WEEKLY_KINDS[item.kind].glyph in GLYPHS, `${item.id} has a drawing`);
  assert.equal(item.lat == null, item.lng == null, `${item.id} has both coordinates or neither`);
  if (item.lat != null && item.lng != null) assert.ok(item.lat > 26.3 && item.lat < 30.5 && item.lng > 80 && item.lng < 88.3, `${item.id} sits inside the country`);
  if (item.spotId) assert.ok(spotById(item.spotId), `${item.id} points at a listed place`);
  assert.ok(item.source.name && item.source.url.startsWith("https://"), `${item.id} has a source`);
  assert.ok(!item.ask || item.ask.startsWith("https://"), `${item.id} links to the organiser safely`);
  assert.match(item.checked, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(Date.parse(item.checked) <= Date.now() + 86_400_000, `${item.id} was not checked in the future`);
  assert.equal(/—/.test(JSON.stringify(item)), false, `${item.id} has no long dashes`);
}

// The day is the one in Nepal, not on the phone.
assert.equal(nepalWeekday(new Date("2027-01-01T18:14:00Z")), "fri");
assert.equal(nepalWeekday(new Date("2027-01-01T18:16:00Z")), "sat", "just past midnight in Nepal");
assert.deepEqual(weekFrom(new Date("2027-01-29T06:00:00Z")).map((day) => `${day.id}${day.date}`), ["fri29", "sat30", "sun31", "mon1", "tue2", "wed3", "thu4"]);

// Every listing shows on its own days, and nowhere else. Fixed data, so edits to the list don't break this.
const sample: WeeklyEvent = { ...WEEKLY[0], days: ["tue"], start: "18:30", end: undefined, when: undefined, kind: "music", checked: "2027-01-01" };
const friday = new Date("2027-01-01T06:00:00Z");
for (const day of WEEKDAYS) {
  const { weekly, daily } = weeklyOn(day.id, friday);
  const expected = currentWeekly(friday).filter((item) => item.days.includes(day.id));
  assert.equal(weekly.length + daily.length, expected.length, `${day.label} shows everything once`);
  assert.ok(daily.every(isDaily) && !weekly.some(isDaily));
}
for (const city of weeklyCities(friday)) assert.ok(currentWeekly(friday, city.id).every((item) => item.city === city.id));

// Times
assert.equal(weeklyTime(sample), "6:30 PM");
assert.equal(weeklyTime({ ...sample, start: "08:00", end: "12:30" }), "8 AM to 12:30 PM");
assert.equal(weeklyTime({ ...sample, start: "00:15" }), "12:15 AM");
assert.equal(weeklyTime({ ...sample, start: null, when: "After sunset" }), "After sunset");
assert.equal(isOverToday(sample, new Date("2027-01-05T14:44:00Z")), false, "8:29 PM");
assert.equal(isOverToday(sample, new Date("2027-01-05T14:46:00Z")), true, "8:31 PM");
assert.equal(isOverToday({ ...sample, kind: "club", start: "21:00" }, new Date("2027-01-05T18:00:00Z")), false, "a club night runs late");
assert.equal(isOverToday({ ...sample, start: "00:15", end: "01:00" }, new Date("2027-01-04T18:20:00Z")), false, "just past midnight");

assert.equal(weeklyPlace({ ...sample, city: "pokhara", where: "Lakeside" }), "Lakeside · Pokhara");
assert.equal(weeklyPlace({ ...sample, city: "kathmandu", where: "Patan Dhoka" }), "Patan Dhoka");

// Ageing
const after = (days: number) => new Date(Date.parse("2027-01-01T06:00:00Z") + days * 86_400_000);
assert.equal(daysSinceCheck(sample, after(30)), 30);
assert.equal(checkedLabel(sample, after(RECHECK_AFTER_DAYS)), "Checked 1 Jan 2027");
assert.match(checkedLabel(sample, after(RECHECK_AFTER_DAYS + 1)), /Ask before you go$/);
const newest = WEEKLY.map((item) => item.checked).sort().at(-1) as string;
assert.equal(currentWeekly(new Date(Date.parse(`${newest}T06:00:00Z`) + (DROP_AFTER_DAYS + 1) * 86_400_000)).length, 0, "nothing stays up unchecked");

assert.equal(weeklyHref(), "/weekly/");
assert.equal(weeklyHref("fri", "pokhara"), "/weekly/?city=pokhara&day=fri");

const now = new Date();
console.log(`weekly checks passed (${WEEKLY.length} listings, ${WEEKLY.filter((item) => needsRecheck(item, now)).length} due a check)`);
