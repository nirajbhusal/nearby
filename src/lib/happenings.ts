import festivals from "@/data/nepal/festivals.json";
import { ktmDay } from "@/lib/nepal/format";

export type Happening = {
  id: string;
  name: string;
  /** First and last day, both included, in Nepal time. */
  start: string;
  end: string;
  city: string;
  where: string;
  line: string;
  /** False while the date comes from a pattern or an unconfirmed calendar. */
  certain: boolean;
  source: string;
};

export const HAPPENINGS = festivals as Happening[];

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

/** What is on today, and what is next, by the date in Nepal. */
export function happeningsAt(now: Date): { on: Happening[]; next: Happening[] } {
  const today = ktmDay(now);
  const rows = [...HAPPENINGS].sort((a, b) => a.start.localeCompare(b.start));
  return {
    on: rows.filter((item) => item.start <= today && today <= item.end),
    next: rows.filter((item) => item.start > today),
  };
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
