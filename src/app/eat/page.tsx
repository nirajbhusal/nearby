import { Suspense } from "react";
import { ExplorerFallback, SpotExplorer } from "@/components/spots/SpotExplorer";
import { pageMeta } from "@/lib/site";
import { bucketInfo } from "@/lib/spots/buckets";

const info = bucketInfo("eat");

export const metadata = pageMeta(`${info.title} · Nearby`, info.description, info.href, "share-eat.png");

export default function EatPage() {
  return (
    <Suspense fallback={<ExplorerFallback bucket="eat" />}>
      <SpotExplorer bucket="eat" />
    </Suspense>
  );
}
