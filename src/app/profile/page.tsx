import { Suspense } from "react";
import { ProfileScreen } from "@/components/profile/ProfileScreen";
import { pageMeta } from "@/lib/site";

export const metadata = pageMeta("You · Nearby", "Your plans, your crew and your settings.", "/profile");

export default function ProfilePage() {
  return (
    <Suspense fallback={<main className="page-wrap"><p className="lede">Getting your plans…</p></main>}>
      <ProfileScreen />
    </Suspense>
  );
}
