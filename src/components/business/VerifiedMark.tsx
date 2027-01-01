import { BadgeCheck } from "lucide-react";

/** The mark beside a name. */
export function VerifiedMark({ label = false }: { label?: boolean }) {
  return (
    <span className="biz-verified">
      <BadgeCheck size={18} strokeWidth={2.4} aria-hidden />
      <span className={label ? undefined : "sr-only"}>Verified</span>
    </span>
  );
}
