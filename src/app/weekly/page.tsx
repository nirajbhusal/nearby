import { Suspense } from "react";
import { WeeklyScreen } from "@/components/weekly/WeeklyScreen";
import { pageMeta } from "@/lib/site";

export const metadata = pageMeta(
  "On this week · Nearby",
  "Live music, open mics, salsa nights, markets and group runs that come round every week, by day and by town.",
  "/weekly",
);

export default function WeeklyPage() {
  return (
    <Suspense fallback={<main className="page-wrap"><p className="lede">Getting the party started…</p></main>}>
      <WeeklyScreen />
    </Suspense>
  );
}
