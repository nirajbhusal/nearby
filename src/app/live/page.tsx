import { Suspense } from "react";
import { ExplorerFallback, SpotExplorer } from "@/components/spots/SpotExplorer";
import { pageMeta } from "@/lib/site";
import { bucketInfo } from "@/lib/spots/buckets";

const info = bucketInfo("live");

export const metadata = pageMeta(`${info.title} · Nearby`, info.description, info.href, "share-live.png");

export default function LivePage() {
  return (
    <Suspense fallback={<ExplorerFallback bucket="live" />}>
      <SpotExplorer bucket="live" />
    </Suspense>
  );
}
