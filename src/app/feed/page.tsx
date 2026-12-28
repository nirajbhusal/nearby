import { Suspense } from "react";
import { FeedScreen } from "@/components/community/FeedScreen";
import { pageMeta } from "@/lib/site";

export const metadata = pageMeta(
  "The buzz · Nearby",
  "What everyone around you in Kathmandu and Pokhara is eating, seeing and doing today, by neighbourhood.",
  "/feed",
);

export default function FeedPage() {
  return (
    <Suspense fallback={<main className="page-wrap"><p className="lede">Getting the party started…</p></main>}>
      <FeedScreen />
    </Suspense>
  );
}
