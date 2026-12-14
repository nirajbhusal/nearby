import { Suspense } from "react";
import { FeedScreen } from "@/components/community/FeedScreen";
import { pageMeta } from "@/lib/site";

export const metadata = pageMeta(
  "Nearby now · Nearby",
  "What people around you in Kathmandu and Pokhara are eating, seeing and asking today, by neighbourhood.",
  "/feed",
);

export default function FeedPage() {
  return (
    <Suspense fallback={<main className="page-wrap"><p className="lede">Loading what is happening nearby…</p></main>}>
      <FeedScreen />
    </Suspense>
  );
}
