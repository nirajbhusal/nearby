"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Moon, Settings, Sun } from "lucide-react";
import { applyThemeChoice, useThemeChoice, useProfile, useUnits, writeProfile, writeUnits } from "@/lib/profile-store";
import { homeCityId, type ThemeChoice } from "@/lib/local-profile";
import { CITIES } from "@/lib/spots/buckets";
import { paintTheme } from "@/lib/tod";

const CHOICES: { id: ThemeChoice; label: string }[] = [
  { id: "system", label: "Match my phone" },
  { id: "light", label: "Day" },
  { id: "dark", label: "Night" },
];

export function ThemeSync() {
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const onMedia = () => {
      const choice = document.documentElement.dataset.themeChoice;
      if (choice === "system" || choice === "auto" || !choice) paintTheme("system");
    };
    media.addEventListener("change", onMedia);
    return () => media.removeEventListener("change", onMedia);
  }, []);
  return null;
}

function paintedTheme(): "light" | "dark" {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

function subscribePaintedTheme(onChange: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: light)");
  media.addEventListener("change", onChange);
  window.addEventListener("nearby-theme", onChange);
  return () => {
    media.removeEventListener("change", onChange);
    window.removeEventListener("nearby-theme", onChange);
  };
}

/** One sun/moon control. System stays the stored default until this is used. */
export function ThemeToggle() {
  const painted = useSyncExternalStore(subscribePaintedTheme, paintedTheme, () => "dark" as const);
  const light = painted === "light";
  const Icon = light ? Sun : Moon;
  return (
    <button
      type="button"
      className="theme-toggle"
      data-label={light ? "Dark" : "Light"}
      aria-label={light ? "Switch to dark" : "Switch to light"}
      onClick={() => applyThemeChoice(light ? "dark" : "light")}
    >
      <Icon size={18} strokeWidth={2.2} aria-hidden />
    </button>
  );
}

export function SettingsMenu() {
  const units = useUnits();
  const profile = useProfile();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="theme-menu side-settings" ref={root}>
      <button
        type="button"
        className="nav-row"
        data-label="Settings"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Settings"
        onClick={() => setOpen((value) => !value)}
      >
        <Settings size={18} strokeWidth={2.2} aria-hidden />
        <span>Settings</span>
      </button>
      {open ? (
        <div className="theme-popover settings-popover" role="dialog" aria-label="Settings">
          <p className="settings-pop-label">Lights</p>
          <ThemeChoiceControl compact />
          <p className="settings-pop-label">Distance</p>
          <div className="settings-pop-row" role="group" aria-label="Distance units">
            <button type="button" aria-pressed={units === "km"} onClick={() => writeUnits("km")}>
              km
            </button>
            <button type="button" aria-pressed={units === "mi"} onClick={() => writeUnits("mi")}>
              mi
            </button>
          </div>
          <p className="settings-pop-label">Your city</p>
          <div className="settings-pop-row" role="group" aria-label="Your city">
            {CITIES.map((city) => (
              <button key={city.id} type="button" aria-pressed={homeCityId(profile) === city.id} onClick={() => writeProfile({ ...profile, homeCity: city.label })}>
                {city.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ThemeChoiceControl({ compact = false }: { compact?: boolean }) {
  const choice = useThemeChoice();
  const current = choice === "auto" ? "system" : choice;
  return (
    <div className={compact ? "seg seg-compact" : "seg seg-fill"} role="group" aria-label="Theme">
      {CHOICES.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-pressed={current === item.id}
          onClick={() => applyThemeChoice(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
