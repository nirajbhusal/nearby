const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatUpdated(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  const month = MONTHS[Number(match[2]) - 1];
  if (!month) return iso;
  return `${Number(match[3])} ${month} ${match[1]}`;
}

export function formatKm(km: number): string {
  if (!Number.isFinite(km)) return "";
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

/** `tel:` href, or null when the value is not a usable number. */
export function phoneHref(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const trimmed = phone.trim();
  if (!trimmed || trimmed === "-") return null;
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 7) return null;
  if (trimmed.startsWith("+")) return `tel:+${digits}`;
  if (digits.startsWith("977")) return `tel:+${digits}`;
  const local = digits.startsWith("0") ? digits.slice(1) : digits;
  return `tel:+977${local}`;
}

export function ktmDay(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Today / this week from the Asia/Kathmandu civil date, not the device calendar. */
export function nptDateBucket(startIso: string | null, now: Date): "today" | "week" | "later" {
  if (!startIso) return "later";
  const day = ktmDay(new Date(startIso));
  const today = ktmDay(now);
  if (day === today) return "today";
  const [year, month, date] = today.split("-").map(Number);
  const weekEnd = new Date(Date.UTC(year, month - 1, date + 7)).toISOString().slice(0, 10);
  if (day > today && day <= weekEnd) return "week";
  return "later";
}

const DAYS: Record<string, string> = { Mo: "Mon", Tu: "Tue", We: "Wed", Th: "Thu", Fr: "Fri", Sa: "Sat", Su: "Sun" };

/** OpenStreetMap hours in words people use: "Mo-Su 17:00-24:00" reads "Daily 17:00 to 24:00". */
export function readableHours(value: string): string {
  if (value === "24/7") return "Open day and night";
  if (value === "sunrise-sunset") return "Sunrise to sunset";
  return value
    .replace(/\b(Mo-Su|Su-Sa)\b/g, "Daily")
    .replace(/\s*;\s*/g, ", ")
    .replace(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/g, "$1 to $2")
    .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su)\b/g, (day) => DAYS[day])
    .replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)-(?=[MTWFS])/g, "$1 to ")
    .replace(/,(?=\S)/g, ", ")
    .replace(/\bPH\b/g, "holidays")
    .replace(/\boff\b/g, "closed");
}
