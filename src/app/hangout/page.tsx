import { Suspense } from "react";
import { ExplorerFallback, SpotExplorer } from "@/components/spots/SpotExplorer";
import { pageMeta } from "@/lib/site";
import { bucketInfo } from "@/lib/spots/buckets";

const info = bucketInfo("hangout");

export const metadata = pageMeta(`${info.title} · Nearby`, info.description, info.href, "share-hangout.png");

export default function HangoutPage() {
  return (
    <Suspense fallback={<ExplorerFallback bucket="hangout" />}>
      <SpotExplorer bucket="hangout" />
    </Suspense>
  );
}
