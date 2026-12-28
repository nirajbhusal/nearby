import { Suspense } from "react";
import { JoinScreen } from "@/components/community/JoinScreen";
import { pageMeta } from "@/lib/site";

export const metadata = pageMeta(
  "Join in · Nearby",
  "Post what's happening, rate your favourite places and find your people.",
  "/join",
);

export default function JoinPage() {
  return (
    <Suspense fallback={<main className="page-wrap"><p className="lede">Getting the party started…</p></main>}>
      <JoinScreen />
    </Suspense>
  );
}
