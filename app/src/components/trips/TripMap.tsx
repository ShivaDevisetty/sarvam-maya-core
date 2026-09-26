"use client";

import { useEffect, useRef } from "react";
import type { Map as LeafletMap, LayerGroup } from "leaflet";
import "leaflet/dist/leaflet.css";
import { formatRange, localToday, mapLinks, STATUS, tripStatus, type TripDto } from "@/lib/trips";

function popup(trip: TripDto) {
  const box = document.createElement("div");
  const add = (tag: string, text: string, className = "") => {
    const el = document.createElement(tag);
    el.textContent = text; // text only: a trip name can never inject HTML
    el.className = className;
    box.appendChild(el);
    return el;
  };
  add("strong", trip.title);
  add("div", [trip.destination, trip.country].filter(Boolean).join(", "));
  add("div", formatRange(trip.startDate, trip.endDate));
  const links = mapLinks(trip.destination);
  for (const [label, href] of [["Open in Google Maps", links.google], ["Open in OpenStreetMap", links.osm], ["Directions", links.directions]]) {
    const a = document.createElement("a");
    a.href = href; a.target = "_blank"; a.rel = "noreferrer"; a.textContent = `${label} ↗`;
    a.style.display = "block";
    box.appendChild(a);
  }
  return box;
}

// One pin per trip that has coordinates, coloured by status. Plain Leaflet; tiles come from OpenStreetMap.
export default function TripMap({ trips }: { trips: TripDto[] }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const pins = useRef<LayerGroup | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !container.current) return;

      if (!map.current) {
        map.current = L.map(container.current, { worldCopyJump: true }).setView([20, 0], 2);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map.current);
        pins.current = L.layerGroup().addTo(map.current);
      }

      pins.current!.clearLayers();
      const today = localToday();
      const points: [number, number][] = [];
      for (const trip of trips) {
        if (trip.lat === null || trip.lng === null) continue;
        const color = STATUS[tripStatus(trip.startDate, trip.endDate, today)].pin;
        L.circleMarker([trip.lat, trip.lng], { radius: 9, color: "#ffffff", weight: 2, fillColor: color, fillOpacity: 1 }).bindPopup(popup(trip)).addTo(pins.current!);
        points.push([trip.lat, trip.lng]);
      }
      if (points.length === 1) map.current.setView(points[0], 6);
      else if (points.length > 1) map.current.fitBounds(points, { padding: [40, 40], maxZoom: 8 });
    })();
    return () => { cancelled = true; };
  }, [trips]);

  useEffect(() => () => { map.current?.remove(); map.current = null; }, []);

  // isolate keeps Leaflet's high z-index panes from covering the sidebar drawer
  return <div ref={container} className="isolate h-80 w-full overflow-hidden rounded-card shadow-[0_16px_40px_rgba(86,76,150,0.10)]" />;
}
