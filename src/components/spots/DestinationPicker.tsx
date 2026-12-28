"use client";

import { useEffect, useRef } from "react";
import { ALL_DESTINATIONS, CITIES } from "@/lib/spots/buckets";
import type { ExplorerCity } from "@/lib/spots/types";

type Props = {
  value: ExplorerCity;
  onChange: (city: ExplorerCity) => void;
  includeAll?: boolean;
  cities?: typeof CITIES;
  label?: string;
};

/** Horizontally scrolling destination chips, including All when the explorer asks for it. */
export function DestinationPicker({ value, onChange, includeAll = false, cities = CITIES, label = "Destination" }: Props) {
  const items = includeAll ? [ALL_DESTINATIONS, ...cities] : cities;
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const selected = rowRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    selected?.scrollIntoView({ inline: "center", block: "nearest", behavior: "auto" });
  }, [value]);

  return (
    <div ref={rowRef} className="chip-row dest-row" role="group" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className="chip"
          aria-pressed={value === item.id}
          onClick={() => onChange(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
