import { Suspense } from "react";
import { ExplorerFallback, SpotExplorer } from "@/components/spots/SpotExplorer";
import { pageMeta } from "@/lib/site";
import { bucketInfo } from "@/lib/spots/buckets";

const info = bucketInfo("play");

export const metadata = pageMeta(`${info.title} · Nearby`, info.description, info.href, "share-play.png");

export default function PlayPage() {
  return (
    <Suspense fallback={<ExplorerFallback bucket="play" />}>
      <SpotExplorer bucket="play" />
    </Suspense>
  );
}
