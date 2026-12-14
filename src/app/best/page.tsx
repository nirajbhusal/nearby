import { Suspense } from "react";
import { BestScreen } from "@/components/community/BestScreen";
import { pageMeta } from "@/lib/site";

export const metadata = pageMeta(
  "Best of nearby · Nearby",
  "Best momo, coffee, Thakali, Newari food and places to hang out in Kathmandu and Pokhara, ranked by reviews.",
  "/best",
);

export default function BestPage() {
  return (
    <Suspense fallback={<main className="page-wrap"><p className="lede">Loading the best-of lists…</p></main>}>
      <BestScreen />
    </Suspense>
  );
}
