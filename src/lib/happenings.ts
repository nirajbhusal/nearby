import festivals from "@/data/nepal/festivals.json";
import { ktmDay } from "@/lib/nepal/format";
import { CITIES } from "@/lib/spots/buckets";

export type Happening = {
  id: string;
  name: string;
  /** First and last day, both included, in Nepal time. */
  start: string;
  end: string;
  city: string;
  /** Extra destinations that share the same dates, such as a plains race or a second Holi day. */
  also?: string[];
  where: string;
  line: string;
  /** False while the date comes from a pattern or an unconfirmed calendar. */
  certain: boolean;
  source: string;
  lat?: number;
  lng?: number;
  /** Short facts taken from the cited source, in our own words. */
  facts?: string[];
};

export const HAPPENINGS = festivals as Happening[];

export function happeningById(id: string | null | undefined): Happening | null {
  return id ? (HAPPENINGS.find((item) => item.id === id) ?? null) : null;
}

export function happeningHref(id: string): string {
  return `/happening/${id}/`;
}

function icsDay(day: string): string {
  return day.replaceAll("-", "");
}

function nextDay(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

/** An all-day calendar file. No clock times, because the listings do not give any. */
export function happeningCalendar(item: Happening): string {
  const stamp = `${icsDay(item.start)}T000000Z`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Nearby//Event//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${item.id}@nearby`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${icsDay(item.start)}`,
    `DTEND;VALUE=DATE:${icsDay(nextDay(item.end))}`,
    `SUMMARY:${item.name}`,
    `LOCATION:${item.where}`,
    `DESCRIPTION:${item.line}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parts(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  return { year, month: MONTHS[month - 1], date };
}

export function dateTile(day: string): { month: string; date: number } {
  const { month, date } = parts(day);
  return { month, date };
}

export function happeningDates(item: Happening): string {
  const from = parts(item.start);
  const to = parts(item.end);
  if (item.start === item.end) return `${from.date} ${from.month} ${from.year}`;
  if (from.month === to.month) return `${from.date} to ${to.date} ${to.month} ${to.year}`;
  return `${from.date} ${from.month} to ${to.date} ${to.month} ${to.year}`;
}

export function happeningInCity(item: Happening, city: string | undefined): boolean {
  if (!city || city === "all") return true;
  if (item.city === "all" || item.city === "both") return true;
  if (item.city === city) return true;
  return Boolean(item.also?.includes(city));
}

function lengthInDays(item: Happening): number {
  return Math.round((Date.parse(item.end) - Date.parse(item.start)) / 86_400_000);
}

/** What is on today, and what is next, by the local date. Past events drop off on their own. */
export function happeningsAt(now: Date): { on: Happening[]; next: Happening[] } {
  const today = ktmDay(now);
  const rows = [...HAPPENINGS].sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name));
  return {
    // Festivals the whole country keeps come first, then the short ones, so a month-long fair does not hide today's big day.
    on: rows
      .filter((item) => item.start <= today && today <= item.end)
      .sort((a, b) => Number(b.city === "all") - Number(a.city === "all") || lengthInDays(a) - lengthInDays(b)),
    next: rows.filter((item) => item.start > today),
  };
}

const LONG_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Coming events under the month they start in, soonest first. */
export function byMonth(items: Happening[]): { id: string; label: string; items: Happening[] }[] {
  const months: { id: string; label: string; items: Happening[] }[] = [];
  for (const item of items) {
    const id = item.start.slice(0, 7);
    const last = months[months.length - 1];
    if (last?.id === id) last.items.push(item);
    else months.push({ id, label: `${LONG_MONTHS[Number(id.slice(5)) - 1]} ${id.slice(0, 4)}`, items: [item] });
  }
  return months;
}

/** Destinations with something of their own still to come. */
export function happeningCities(now: Date): typeof CITIES {
  const today = ktmDay(now);
  const live = HAPPENINGS.filter((item) => item.end >= today);
  return CITIES.filter((city) => live.some((item) => item.city === city.id || item.also?.includes(city.id)));
}

/** Plain-words search over the events that are not over yet. */
export function searchHappenings(query: string, now: Date, limit = 5): Happening[] {
  const words = query.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 2);
  if (words.length === 0) return [];
  const { on, next } = happeningsAt(now);
  return [...on, ...next]
    .filter((item) => {
      const city = CITIES.find((row) => row.id === item.city)?.label ?? "";
      const about = `${item.name} ${item.where} ${city}`.toLowerCase();
      return words.every((word) => about.includes(word));
    })
    .slice(0, limit);
}

export function daysUntil(item: Happening, now: Date): number {
  return Math.round((Date.parse(item.start) - Date.parse(ktmDay(now))) / 86_400_000);
}

export function countdown(item: Happening, now: Date): string {
  const days = daysUntil(item, now);
  if (days <= 0) return "On now";
  if (days === 1) return "Tomorrow";
  if (days < 14) return `In ${days} days`;
  if (days < 60) return `In ${Math.round(days / 7)} weeks`;
  return `In ${Math.round(days / 30)} months`;
}
