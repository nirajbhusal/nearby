"use client";

import { useSyncExternalStore } from "react";
import { useProfile } from "@/lib/profile-store";
import { readGreeting, TOD_EVENT } from "@/lib/tod";

function subscribe(onChange: () => void) {
  window.addEventListener(TOD_EVENT, onChange);
  window.addEventListener("nearby-theme", onChange);
  return () => {
    window.removeEventListener(TOD_EVENT, onChange);
    window.removeEventListener("nearby-theme", onChange);
  };
}

/** The sticker above the headline. It changes with the time of day in Nepal. */
export function VibeLine() {
  const name = useProfile().name.trim().split(/\s+/)[0];
  const vibe = useSyncExternalStore(subscribe, readGreeting, () => "Hey you");
  return <p className="vibe">{name ? `${vibe}, ${name}` : vibe}</p>;
}
