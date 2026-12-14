import { Suspense } from "react";
import { JoinScreen } from "@/components/community/JoinScreen";
import { pageMeta } from "@/lib/site";

export const metadata = pageMeta(
  "Join Nearby · Nearby",
  "Sign up to post what is happening near you, like posts and review cafés and food places.",
  "/join",
);

export default function JoinPage() {
  return (
    <Suspense fallback={<main className="page-wrap"><p className="lede">Loading sign up…</p></main>}>
      <JoinScreen />
    </Suspense>
  );
}
