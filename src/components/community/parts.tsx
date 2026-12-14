"use client";

import { useEffect, useState } from "react";
import { Flag, Star } from "lucide-react";
import { toHref } from "@/components/SiteLink";
import { community } from "@/lib/community/backend";
import { REPORT_REASONS } from "@/lib/community/logic";
import type { ReportReason, Target } from "@/lib/community/types";
import { profileInitial } from "@/lib/local-profile";
import { showToast } from "@/lib/toast";

/** The current time, refreshed each minute. Null until the page runs on the device. */
export function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 60_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, []);
  return now;
}

export function MemberAvatar({ name, color, large = false }: { name: string; color: string; large?: boolean }) {
  return (
    <span className={large ? "avatar-face avatar-lg" : "avatar-face cm-avatar"} style={{ background: color || "#0b6e56" }} aria-hidden>
      {profileInitial(name) || "N"}
    </span>
  );
}

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const full = Math.round(value);
  return (
    <span className="cm-stars" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star key={star} size={size} strokeWidth={1.6} className={star <= full ? "cm-star is-on" : "cm-star"} aria-hidden />
      ))}
    </span>
  );
}

export function StarInput({ value, onChange }: { value: number; onChange: (stars: number) => void }) {
  return (
    <div className="cm-star-input" role="radiogroup" aria-label="Your rating">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={star === 1 ? "1 star" : `${star} stars`}
          className={star <= value ? "cm-star-btn is-on" : "cm-star-btn"}
          onClick={() => onChange(star)}
        >
          <Star size={28} strokeWidth={1.6} aria-hidden />
        </button>
      ))}
    </div>
  );
}

/** Says plainly where posts and reviews live today. */
export function DeviceNote() {
  if (community.kind !== "device") return null;
  return (
    <p className="cm-note" role="note">
      <strong>Early version.</strong> Posts, likes and reviews stay on this phone for now. Other people will see them once
      Nearby accounts are switched on.
    </p>
  );
}

export function JoinPrompt({ action, next }: { action: string; next: string }) {
  return (
    <div className="cm-join-prompt">
      <p>
        <strong>Sign up to {action}.</strong> A name and a username is all it takes.
      </p>
      <a className="btn-primary" href={toHref(`/join?next=${encodeURIComponent(next)}`)}>
        Sign up
      </a>
    </div>
  );
}

/** Report button that opens a short list of reasons. Reporting hides the item for this person. */
export function ReportMenu({ target, what }: { target: Target; what: string }) {
  const [open, setOpen] = useState(false);
  async function send(reason: ReportReason) {
    const result = await community.report(target, reason);
    setOpen(false);
    showToast(result.ok ? `Reported. This ${what} is hidden for you.` : result.error);
  }
  return (
    <span className="cm-report">
      <button type="button" className="cm-action" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <Flag size={16} strokeWidth={1.6} aria-hidden />
        <span>Report</span>
      </button>
      {open ? (
        <span className="cm-report-reasons" role="group" aria-label={`Why report this ${what}?`}>
          {REPORT_REASONS.map((reason) => (
            <button key={reason.id} type="button" className="chip" onClick={() => send(reason.id)}>
              {reason.label}
            </button>
          ))}
        </span>
      ) : null}
    </span>
  );
}
