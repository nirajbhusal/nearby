import { Suspense } from "react";
import { FestivalsScreen } from "@/components/happenings/FestivalsScreen";
import { pageMeta } from "@/lib/site";

export const metadata = pageMeta(
  "Festivals · Nearby",
  "Jatras, melas, street festivals, concerts and races across the country, month by month and town by town.",
  "/festivals",
);

export default function FestivalsPage() {
  return (
    <Suspense fallback={<main className="page-wrap"><p className="lede">Getting the party started…</p></main>}>
      <FestivalsScreen />
    </Suspense>
  );
}
