import weekly from "@/data/nepal/weekly.json";
import type { GlyphId } from "@/components/spots/glyphs";
import { formatUpdated, ktmDay } from "@/lib/nepal/format";
import { CITIES } from "@/lib/spots/buckets";
import type { Bucket, CityId, ExplorerCity } from "@/lib/spots/types";

export type Weekday = "sun" | "mon" | "tue" | "wed" | "thu" | "fri" | "sat";
export type WeeklyKind = "music" | "dance" | "club" | "laughs" | "market" | "learn" | "run" | "ritual";

/** Something that comes round on the same day every week. */
export type WeeklyEvent = {
  id: string;
  name: string;
  kind: WeeklyKind;
  days: Weekday[];
  /** 24-hour clock in Nepal time. Null when the source gives no time. */
  start: string | null;
  end?: string;
  /** Shown in place of the time when the source is not exact. */
  when?: string;
  city: CityId;
  where: string;
  line: string;
  /** Left out when the source does not say what entry costs. */
  price?: string;
  note?: string;
  lat?: number;
  lng?: number;
  /** The start point changes, so there is nowhere fixed to send people. */
  roaming?: boolean;
  /** The same venue in the place files. */
  spotId?: string;
  source: { name: string; url: string };
  /** The organiser's own page, to check before leaving home. */
  ask?: string;
  /** The day someone last read the source, in Nepal time. */
  checked: string;
};

export const WEEKLY = weekly as WeeklyEvent[];

/** After this many days a listing asks people to check first. */
export const RECHECK_AFTER_DAYS = 30;
/** After this many days it drops off the page until someone checks it again. */
export const DROP_AFTER_DAYS = 75;

export const WEEKDAYS: { id: Weekday; short: string; label: string }[] = [
  { id: "sun", short: "Sun", label: "Sunday" },
  { id: "mon", short: "Mon", label: "Monday" },
  { id: "tue", short: "Tue", label: "Tuesday" },
  { id: "wed", short: "Wed", label: "Wednesday" },
  { id: "thu", short: "Thu", label: "Thursday" },
  { id: "fri", short: "Fri", label: "Friday" },
  { id: "sat", short: "Sat", label: "Saturday" },
];

export const WEEKLY_KINDS: Record<WeeklyKind, { label: string; glyph: GlyphId; bucket: Bucket }> = {
  music: { label: "Live music", glyph: "vinyl", bucket: "hangout" },
  dance: { label: "Dance social", glyph: "disco", bucket: "hangout" },
  club: { label: "Club night", glyph: "cocktail", bucket: "hangout" },
  laughs: { label: "Open mic", glyph: "masks", bucket: "play" },
  market: { label: "Market", glyph: "bowl", bucket: "eat" },
  learn: { label: "Meet and learn", glyph: "cup", bucket: "live" },
  run: { label: "Group run", glyph: "peak", bucket: "play" },
  ritual: { label: "Every evening", glyph: "stupa", bucket: "live" },
};

export function isWeekday(value: unknown): value is Weekday {
  return WEEKDAYS.some((day) => day.id === value);
}

export function weekdayLabel(id: Weekday): string {
  return WEEKDAYS.find((day) => day.id === id)?.label ?? "";
}

/** The day of the week in Nepal, whatever the phone's own clock says. */
export function nepalWeekday(now: Date): Weekday {
  return WEEKDAYS[new Date(`${ktmDay(now)}T00:00:00Z`).getUTCDay()].id;
}

/** The seven days starting today, each with its date. */
export function weekFrom(now: Date): { id: Weekday; short: string; label: string; date: number }[] {
  const today = Date.parse(`${ktmDay(now)}T00:00:00Z`);
  return WEEKDAYS.map((_, index) => {
    const date = new Date(today + index * 86_400_000);
    return { ...WEEKDAYS[date.getUTCDay()], date: date.getUTCDate() };
  });
}

export function daysSinceCheck(item: WeeklyEvent, now: Date): number {
  return Math.round((Date.parse(ktmDay(now)) - Date.parse(item.checked)) / 86_400_000);
}

export function needsRecheck(item: WeeklyEvent, now: Date): boolean {
  return daysSinceCheck(item, now) > RECHECK_AFTER_DAYS;
}

export function checkedLabel(item: WeeklyEvent, now: Date): string {
  const day = formatUpdated(item.checked);
  return needsRecheck(item, now) ? `Last checked ${day}. Ask before you go` : `Checked ${day}`;
}

export function isDaily(item: WeeklyEvent): boolean {
  return item.days.length === 7;
}

/** Everything still fresh enough to show. */
export function currentWeekly(now: Date, city: ExplorerCity = "all"): WeeklyEvent[] {
  return WEEKLY.filter((item) => daysSinceCheck(item, now) <= DROP_AFTER_DAYS && (city === "all" || item.city === city));
}

function byTime(a: WeeklyEvent, b: WeeklyEvent): number {
  return (a.start ?? "18:30").localeCompare(b.start ?? "18:30") || a.name.localeCompare(b.name);
}

/** What one day brings, earliest first. Nightly things are kept apart so they don't crowd out the rest. */
export function weeklyOn(day: Weekday, now: Date, city: ExplorerCity = "all"): { weekly: WeeklyEvent[]; daily: WeeklyEvent[] } {
  const rows = currentWeekly(now, city)
    .filter((item) => item.days.includes(day))
    .sort(byTime);
  return { weekly: rows.filter((item) => !isDaily(item)), daily: rows.filter(isDaily) };
}

/** Destinations with something on, in the site's usual order. */
export function weeklyCities(now: Date) {
  const rows = currentWeekly(now);
  return CITIES.filter((city) => rows.some((item) => item.city === city.id));
}

/** "18:30" reads "6:30 PM". */
export function clock(time: string): string {
  const [hour, minute] = time.split(":").map(Number);
  const half = hour < 12 ? "AM" : "PM";
  const shown = hour % 12 || 12;
  return minute === 0 ? `${shown} ${half}` : `${shown}:${String(minute).padStart(2, "0")} ${half}`;
}

export function weeklyTime(item: WeeklyEvent): string {
  if (item.when) return item.when;
  if (!item.start) return "Ask for the time";
  return item.end ? `${clock(item.start)} to ${clock(item.end)}` : clock(item.start);
}

/** True once today's edition has most likely finished: the end time, or two hours after a start with no end. Club nights run past midnight. */
export function isOverToday(item: WeeklyEvent, now: Date): boolean {
  if (!item.start || (item.kind === "club" && !item.end)) return false;
  const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
  return minutes(parts) > (item.end ? minutes(item.end) : minutes(item.start) + 120);
}

/** "Lakeside · Pokhara", without naming a town the address already gives. */
export function weeklyPlace(item: WeeklyEvent): string {
  const city = CITIES.find((known) => known.id === item.city)?.label ?? "";
  const named = [city.split(" ")[0], "Lalitpur", "Patan", "Bhaktapur"].some((town) => item.where.includes(town));
  return named ? item.where : `${item.where} · ${city}`;
}

export function weeklyHref(day?: Weekday, city?: ExplorerCity): string {
  const sp = new URLSearchParams();
  if (city && city !== "all") sp.set("city", city);
  if (day) sp.set("day", day);
  const query = sp.toString();
  return `/weekly/${query ? `?${query}` : ""}`;
}
