"use client";

import { useEffect, useRef } from "react";
import type { Map as LeafletMap, LayerGroup, CircleMarker } from "leaflet";
import "leaflet/dist/leaflet.css";
import { formatRange, linkLabel, mapLinks, STATUS, type TripDto } from "@/lib/trips";

// OpenStreetMap's standard tiles (no key). In dark mode globals.css inverts the tile layer (.trip-map), so the map
// follows the app's theme without a second, keyed tile service.
const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
// Leaflet writes colours into SVG attributes, where var(--accent) doesn't resolve, so read the real value.
const resolve = (color: string) => (color.startsWith("var(") ? getComputedStyle(document.documentElement).getPropertyValue(color.slice(4, -1)).trim() || "#888" : color);

function popup(trip: TripDto) {
  const box = document.createElement("div");
  box.style.minWidth = "180px";
  const add = (tag: string, text: string, style = "") => {
    const el = document.createElement(tag);
    el.textContent = text; // text only: a name can never inject HTML
    el.setAttribute("style", style);
    box.appendChild(el);
    return el;
  };
  add("strong", trip.destination, "display:block;font-size:14px");
  add("div", [trip.country, STATUS[trip.status].label, trip.favorite ? "Must see" : null].filter(Boolean).join(" · "), "opacity:.7;margin-bottom:4px");
  if (trip.startDate) add("div", formatRange(trip.startDate, trip.endDate), "margin-bottom:4px");
  const links = mapLinks(trip.destination);
  for (const [label, href] of [["Google Maps", links.google], ...trip.links.slice(0, 3).map((url) => [linkLabel(url), url])]) {
    const a = document.createElement("a");
    a.href = href; a.target = "_blank"; a.rel = "noreferrer"; a.textContent = `${label} ↗`;
    a.style.display = "block";
    box.appendChild(a);
  }
  return box;
}

// One pin per place with coordinates. Click empty map to add a place there (onPick); `focus` flies to a place.
export default function TripMap({ trips, focus, onPick, onSelect }: { trips: TripDto[]; focus?: string | null; onPick?: (lat: number, lng: number) => void; onSelect?: (id: string) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const pins = useRef<LayerGroup | null>(null);
  const markers = useRef(new Map<string, CircleMarker>());
  const fitted = useRef(false);
  const pick = useRef(onPick);
  const select = useRef(onSelect);
  pick.current = onPick;
  select.current = onSelect;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !container.current) return;

      if (!map.current) {
        map.current = L.map(container.current, { worldCopyJump: true, minZoom: 2 }).setView([25, 10], 2);
        L.tileLayer(TILES, { maxZoom: 18, attribution: ATTRIBUTION }).addTo(map.current);
        map.current.on("click", (event) => pick.current?.(Number(event.latlng.lat.toFixed(5)), Number(event.latlng.wrap().lng.toFixed(5))));
        pins.current = L.layerGroup().addTo(map.current);
      }

      pins.current!.clearLayers();
      markers.current.clear();
      const points: [number, number][] = [];
      // Visited first, dreams last, so dream pins sit on top where places overlap.
      const order = { visited: 0, planned: 1, dream: 2 };
      for (const trip of [...trips].sort((a, b) => order[a.status] - order[b.status])) {
        if (trip.lat === null || trip.lng === null) continue;
        const marker = L.circleMarker([trip.lat, trip.lng], {
          radius: trip.favorite ? 10 : 8,
          color: trip.favorite ? resolve("var(--text)") : "#ffffff",
          weight: trip.favorite ? 3 : 2,
          fillColor: resolve(STATUS[trip.status].pin),
          fillOpacity: 1,
          bubblingMouseEvents: false, // a pin click is not a map click (which would open "Add a place")
        }).bindPopup(popup(trip)).bindTooltip(trip.destination, { direction: "top", offset: [0, -8] });
        marker.on("click", () => select.current?.(trip.id));
        marker.addTo(pins.current!);
        markers.current.set(trip.id, marker);
        points.push([trip.lat, trip.lng]);
      }
      // Frame all pins once; later edits (a favourite, a new place) leave the view where you put it.
      if (!fitted.current && points.length) {
        fitted.current = true;
        if (points.length === 1) map.current.setView(points[0], 5);
        else map.current.fitBounds(points, { padding: [40, 40], maxZoom: 5 });
      }
    })();
    return () => { cancelled = true; };
  }, [trips]);

  // Fly to the place picked from the list and open its popup.
  useEffect(() => {
    const marker = focus ? markers.current.get(focus) : undefined;
    if (!marker || !map.current) return;
    map.current.flyTo(marker.getLatLng(), Math.max(map.current.getZoom(), 6), { duration: 0.8 });
    marker.openPopup();
  }, [focus]);

  useEffect(() => () => { map.current?.remove(); map.current = null; }, []);

  // isolate keeps Leaflet's high z-index panes from covering the sidebar drawer
  return <div ref={container} role="application" aria-label="World map of your bucket list. Click a spot to add a place there." className="trip-map isolate h-[min(440px,55vh)] min-h-72 w-full cursor-crosshair overflow-hidden rounded-card shadow-[var(--shadow)]" />;
}
