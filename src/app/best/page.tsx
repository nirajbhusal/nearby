import { Suspense } from "react";
import { BestScreen } from "@/components/community/BestScreen";
import { pageMeta } from "@/lib/site";

export const metadata = pageMeta(
  "Top picks · Nearby",
  "Best momo, best hangouts, best homes and best fun in Kathmandu and Pokhara, ranked by people who went.",
  "/best",
);

export default function BestPage() {
  return (
    <Suspense fallback={<main className="page-wrap"><p className="lede">Getting the party started…</p></main>}>
      <BestScreen />
    </Suspense>
  );
}
