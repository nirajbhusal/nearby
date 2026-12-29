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
  /** Wrapping chips show every destination. A row stays compact on explorer pages. */
  layout?: "row" | "wrap";
};

function scrollChipIntoRow(row: HTMLElement, chip: HTMLElement) {
  const left = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
  row.scrollTo({ left: Math.max(0, left), behavior: "auto" });
}

/** Destination chips. Profile uses a wrapping set; explorers keep a swipeable row. */
export function DestinationPicker({
  value,
  onChange,
  includeAll = false,
  cities = CITIES,
  label = "Destination",
  layout = "row",
}: Props) {
  const items = includeAll ? [ALL_DESTINATIONS, ...cities] : cities;
  const rowRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean; pointerId: number } | null>(null);

  useEffect(() => {
    if (layout !== "row") return;
    const row = rowRef.current;
    const selected = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row && selected) scrollChipIntoRow(row, selected);
  }, [value, layout]);

  useEffect(() => {
    if (layout !== "row") return;
    const row = rowRef.current;
    if (!row) return;
    const onWheel = (event: WheelEvent) => {
      if (row.scrollWidth <= row.clientWidth) return;
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (delta === 0) return;
      event.preventDefault();
      row.scrollLeft += delta;
    };
    row.addEventListener("wheel", onWheel, { passive: false });
    return () => row.removeEventListener("wheel", onWheel);
  }, [layout]);

  const chips = items.map((item) => (
    <button
      key={item.id}
      type="button"
      className="chip"
      aria-pressed={value === item.id}
      onClick={() => onChange(item.id)}
    >
      {item.label}
    </button>
  ));

  if (layout === "wrap") {
    return (
      <div className="chip-wrap dest-wrap" role="group" aria-label={label}>
        {chips}
      </div>
    );
  }

  return (
    <div
      ref={rowRef}
      className="chip-row dest-row"
      role="group"
      aria-label={label}
      onPointerDown={(event) => {
        if (event.pointerType === "touch") return;
        const row = rowRef.current;
        if (!row) return;
        drag.current = { x: event.clientX, left: row.scrollLeft, moved: false, pointerId: event.pointerId };
      }}
      onPointerMove={(event) => {
        const start = drag.current;
        const row = rowRef.current;
        if (!start || !row || start.pointerId !== event.pointerId) return;
        const delta = event.clientX - start.x;
        if (!start.moved && Math.abs(delta) < 6) return;
        start.moved = true;
        row.scrollLeft = start.left - delta;
        row.classList.add("is-dragging");
        try {
          row.setPointerCapture(event.pointerId);
        } catch {
          /* synthetic pointers */
        }
      }}
      onPointerUp={(event) => {
        const start = drag.current;
        const row = rowRef.current;
        drag.current = null;
        row?.classList.remove("is-dragging");
        if (!start?.moved) return;
        const stopClick = (click: Event) => {
          click.preventDefault();
          click.stopPropagation();
        };
        row?.addEventListener("click", stopClick, { capture: true, once: true });
        try {
          row?.releasePointerCapture(event.pointerId);
        } catch {
          /* already released */
        }
      }}
      onPointerCancel={() => {
        drag.current = null;
        rowRef.current?.classList.remove("is-dragging");
      }}
    >
      {chips}
    </div>
  );
}
