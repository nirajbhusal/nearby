"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Hand } from "lucide-react";
import { toggleSaved, useSaved } from "@/lib/profile-store";
import { showToast } from "@/lib/toast";
import type { SavedRecord } from "@/lib/local-profile";

/** "I'm in": puts a place on your plans. `full` is the big one on a place page. */
export function SaveButton({ item, full = false }: { item: SavedRecord; full?: boolean }) {
  const saved = useSaved();
  const on = saved.some((row) => row.kind === item.kind && row.id === item.id);
  const previous = useRef(on);
  const [pop, setPop] = useState(false);
  useEffect(() => {
    if (on && !previous.current) {
      setPop(true);
      const timer = window.setTimeout(() => setPop(false), 320);
      previous.current = on;
      return () => window.clearTimeout(timer);
    }
    previous.current = on;
  }, [on]);
  const Icon = on ? Check : Hand;
  return (
    <button
      type="button"
      data-sound="own"
      className={["save-btn", full && "is-full", on && "is-on", pop && "is-pop"].filter(Boolean).join(" ")}
      aria-pressed={on}
      aria-label={full ? undefined : `I'm in for ${item.title}`}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        toggleSaved(item);
        showToast(on ? "Off your plans" : "You're in! It's on your plans.", () => toggleSaved(item));
      }}
    >
      <Icon size={full ? 20 : 18} strokeWidth={2.4} aria-hidden />
      {full ? (on ? "You're in" : "I'm in") : null}
    </button>
  );
}
