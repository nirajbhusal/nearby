"use client";

import { useEffect, useRef, useState } from "react";
import { LocateFixed, Minus, Plus } from "lucide-react";
import { LngLatBounds, Map as MlMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Peek } from "@/components/peek/Peek";
import { GLYPHS, glyphFor } from "@/components/spots/glyphs";
import { ensureMapWorker, mapStyleUrl, readMapTheme } from "@/lib/map-style";
import type { Bucket, NearSpot } from "@/lib/spots/types";

export type MapFrame =
  | { mode: "bounds"; bbox: [number, number, number, number]; maxZoom: number }
  | { mode: "point"; lng: number; lat: number; zoom: number };

type Props = {
  bucket: Bucket;
  spots: NearSpot[];
  origin: { lat: number; lng: number };
  frame: MapFrame;
  selectedId: string | null;
  showYou: boolean;
  scope: "nearby" | "all";
  onScope: (scope: "nearby" | "all") => void;
  onSelect: (id: string) => void;
  onLocate: () => void;
};

type Pin = { kind: "spot"; spot: NearSpot } | { kind: "cluster"; lat: number; lng: number; spots: NearSpot[] };

function frameKey(frame: MapFrame): string {
  if (frame.mode === "bounds") return `b:${frame.bbox.join(",")}:${frame.maxZoom}`;
  return `p:${frame.lng.toFixed(4)},${frame.lat.toFixed(4)},${frame.zoom}`;
}

function framePadding(map: MlMap) {
  const canvas = map.getContainer().getBoundingClientRect();
  const panel = document.querySelector(".spot-panel")?.getBoundingClientRect();
  if (window.innerWidth >= 1024 && panel) {
    return { top: 72, right: 72, bottom: 48, left: Math.max(24, panel.right - canvas.left + 40) };
  }
  const bottom = panel ? Math.max(120, canvas.bottom - panel.top + 24) : 88;
  return { top: 64, right: 56, bottom: Math.min(bottom, canvas.height - 140), left: 32 };
}

function applyFrame(map: MlMap, frame: MapFrame) {
  map.resize();
  if (frame.mode === "point") {
    map.jumpTo({ center: [frame.lng, frame.lat], zoom: frame.zoom });
    return;
  }
  const [west, south, east, north] = frame.bbox;
  map.fitBounds(new LngLatBounds([west, south], [east, north]), { padding: framePadding(map), duration: 0, maxZoom: frame.maxZoom });
}

function pinButton(html: string, label: string): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "map-pin-wrap";
  button.innerHTML = html;
  button.title = label;
  button.setAttribute("aria-label", label);
  return button;
}

function clusterSpots(spots: NearSpot[], zoom: number): Pin[] {
  if (zoom >= 15 || spots.length < 2) return spots.map((spot) => ({ kind: "spot", spot }));
  const cell = 360 / 2 ** zoom / 9;
  const groups = new Map<string, NearSpot[]>();
  for (const spot of spots) {
    const key = `${Math.floor(spot.lat / cell)}:${Math.floor(spot.lng / cell)}`;
    groups.set(key, [...(groups.get(key) ?? []), spot]);
  }
  return [...groups.values()].map((group): Pin => {
    if (group.length === 1) return { kind: "spot", spot: group[0] };
    const lat = group.reduce((sum, spot) => sum + spot.lat, 0) / group.length;
    const lng = group.reduce((sum, spot) => sum + spot.lng, 0) / group.length;
    return { kind: "cluster", lat, lng, spots: group };
  });
}

function pointKey(spot: { lat: number; lng: number }): string {
  return `${spot.lat.toFixed(5)},${spot.lng.toFixed(5)}`;
}

/** Fan out places that share one point, so every pin can be tapped. */
function fanOut(spot: NearSpot, stack: NearSpot[], meters: number): [number, number] {
  if (stack.length < 2) return [spot.lng, spot.lat];
  const angle = (2 * Math.PI * stack.findIndex((item) => item.id === spot.id)) / stack.length - Math.PI / 2;
  const cos = Math.cos((spot.lat * Math.PI) / 180) || 1;
  return [spot.lng + (meters * Math.sin(angle)) / (111320 * cos), spot.lat + (meters * Math.cos(angle)) / 111320];
}

export default function SpotMap({ bucket, spots, origin, frame, selectedId, showYou, scope, onScope, onSelect, onLocate }: Props) {
  const holderRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const onSelectRef = useRef(onSelect);
  const spotsRef = useRef(spots);
  const frameRef = useRef(frame);
  const selectedRef = useRef(selectedId);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelect;
    spotsRef.current = spots;
    frameRef.current = frame;
    selectedRef.current = selectedId;
  });

  useEffect(() => {
    const holder = holderRef.current;
    if (!holder) return;
    let alive = true;
    ensureMapWorker();
    const initial = frameRef.current;
    const center: [number, number] =
      initial.mode === "point"
        ? [initial.lng, initial.lat]
        : [(initial.bbox[0] + initial.bbox[2]) / 2, (initial.bbox[1] + initial.bbox[3]) / 2];
    const map = new MlMap({
      container: holder,
      style: mapStyleUrl(readMapTheme()),
      center,
      zoom: initial.mode === "point" ? initial.zoom : 12,
      minZoom: 8,
      maxZoom: 18,
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      // Wheel zoom stays on the map pane. The page itself does not scroll here.
      cooperativeGestures: false,
    });
    map.once("load", () => {
      if (!alive) return;
      // The credit starts open and covers a phone-sized map. The (i) button still opens it.
      if (window.innerWidth < 1024) holder.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
      applyFrame(map, frameRef.current);
      mapRef.current = map;
      setReady(true);
    });
    const onTheme = () => map.setStyle(mapStyleUrl(readMapTheme()));
    const onResize = () => {
      map.resize();
      if (!selectedRef.current) applyFrame(map, frameRef.current);
    };
    window.addEventListener("nearby-theme", onTheme);
    window.addEventListener("resize", onResize);
    const observer = new ResizeObserver(() => map.resize());
    observer.observe(holder);
    return () => {
      alive = false;
      window.removeEventListener("resize", onResize);
      window.removeEventListener("nearby-theme", onTheme);
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, []);

  const key = frameKey(frame);
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || selectedId || !map) return;
    applyFrame(map, frameRef.current);
  }, [ready, key, selectedId]);

  useEffect(() => {
    const map = mapRef.current;
    const spot = spotsRef.current.find((item) => item.id === selectedId);
    if (!ready || !spot || !map) return;
    map.flyTo({ center: [spot.lng, spot.lat], zoom: Math.max(map.getZoom(), 15.2), padding: framePadding(map), duration: 450 });
  }, [ready, selectedId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const markers: Marker[] = [];
    const draw = () => {
      for (const marker of markers) marker.remove();
      markers.length = 0;
      const zoom = map.getZoom();
      const stacks = new Map<string, NearSpot[]>();
      for (const spot of spots) stacks.set(pointKey(spot), [...(stacks.get(pointKey(spot)) ?? []), spot]);
      for (const pin of clusterSpots(spots, zoom)) {
        if (pin.kind === "cluster") {
          const element = pinButton(
            `<span class="map-stack-pin" data-bucket="${bucket}"><i></i><i></i><b>${pin.spots.length}</b></span>`,
            `${pin.spots.length} places. Zoom in`,
          );
          element.addEventListener("click", (event) => {
            event.stopPropagation();
            const bounds = new LngLatBounds();
            for (const spot of pin.spots) bounds.extend([spot.lng, spot.lat]);
            map.fitBounds(bounds, { padding: framePadding(map), maxZoom: 16, duration: 450 });
          });
          markers.push(new Marker({ element, anchor: "center" }).setLngLat([pin.lng, pin.lat]).addTo(map));
          continue;
        }
        const { spot } = pin;
        const active = spot.id === selectedId;
        const metersPerPixel = (156543.03 * Math.cos((spot.lat * Math.PI) / 180)) / 2 ** zoom;
        const element = pinButton(
          `<span class="map-sticker${active ? " is-active" : ""}" data-bucket="${bucket}"><svg viewBox="0 0 64 64" aria-hidden="true">${GLYPHS[glyphFor(spot)]}</svg></span>`,
          spot.name,
        );
        element.addEventListener("click", (event) => {
          event.stopPropagation();
          onSelectRef.current(spot.id);
        });
        const point = fanOut(spot, stacks.get(pointKey(spot)) ?? [spot], 26 * metersPerPixel);
        const marker = new Marker({ element, anchor: "center" }).setLngLat(point).addTo(map);
        if (active) marker.getElement().style.zIndex = "5";
        markers.push(marker);
      }
    };
    draw();
    map.on("zoomend", draw);
    return () => {
      map.off("zoomend", draw);
      for (const marker of markers) marker.remove();
    };
  }, [ready, spots, selectedId, bucket]);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !showYou || !map) return;
    const element = document.createElement("div");
    element.className = "map-pin-wrap";
    element.innerHTML = '<span class="you-pin"></span>';
    element.setAttribute("aria-hidden", "true");
    element.style.pointerEvents = "none";
    const marker = new Marker({ element, anchor: "center" }).setLngLat([origin.lng, origin.lat]).addTo(map);
    return () => {
      marker.remove();
    };
  }, [ready, showYou, origin.lat, origin.lng]);

  return (
    <div className="spot-map">
      <div ref={holderRef} className="spot-map-canvas" />
      <div className="map-scope" role="group" aria-label="Map area">
        <button type="button" aria-pressed={scope === "nearby"} onClick={() => onScope("nearby")}>
          Closest
        </button>
        <button type="button" aria-pressed={scope === "all"} onClick={() => onScope("all")}>
          Whole city
        </button>
      </div>
      <div className="map-tools">
        <button type="button" aria-label="Find what's near me" className="is-locate" onClick={onLocate}>
          <LocateFixed size={20} strokeWidth={2.2} aria-hidden />
        </button>
        <button type="button" aria-label="Zoom in" onClick={() => mapRef.current?.zoomIn({ duration: 200 })}>
          <Plus size={20} strokeWidth={2.4} aria-hidden />
        </button>
        <button type="button" aria-label="Zoom out" onClick={() => mapRef.current?.zoomOut({ duration: 200 })}>
          <Minus size={20} strokeWidth={2.4} aria-hidden />
        </button>
      </div>
      {ready ? null : (
        <div className="map-skeleton peek-stage" role="status" aria-label="Loading the map">
          <Peek size={84} state="looking" />
        </div>
      )}
    </div>
  );
}
