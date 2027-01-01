import { Suspense } from "react";
import { BusinessScreen } from "@/components/business/BusinessScreen";
import { pageMeta } from "@/lib/site";

export const metadata = pageMeta(
  "Run a place? · Nearby",
  "Add your place to Nearby, claim it, get verified and keep its details right.",
  "/business",
);

export default function BusinessPage() {
  return (
    <Suspense fallback={<main className="page-wrap"><p className="lede">Opening up…</p></main>}>
      <BusinessScreen />
    </Suspense>
  );
}
