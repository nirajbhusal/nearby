"use client";

import { useEffect } from "react";
import { BrandMark } from "@/components/brand/Logo";
import { SITE_TAGLINE } from "@/lib/site";

/** Visual only. Pointers pass through, and the first tap ends the intro. */
export function IntroSplash() {
  useEffect(() => {
    if (document.documentElement.dataset.intro !== "play") return;
    const skip = () => {
      if (document.documentElement.dataset.intro === "play") {
        document.documentElement.dataset.intro = "done";
      }
    };
    window.addEventListener("pointerdown", skip, { once: true });
    const timer = window.setTimeout(skip, 1100);
    return () => {
      window.removeEventListener("pointerdown", skip);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div className="intro-splash" aria-hidden="true">
      <BrandMark className="intro-mark" />
      <p className="intro-word">nearby</p>
      <p className="intro-tag">{SITE_TAGLINE}</p>
    </div>
  );
}
