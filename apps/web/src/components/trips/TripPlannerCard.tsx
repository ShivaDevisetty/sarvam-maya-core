"use client";

import { useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { DestinationPicker, type DestinationItem } from "./DestinationPicker";

export interface TripPlannerCardProps {
  onPlanTrip?: (destination: DestinationItem) => void;
  className?: string;
}

export function TripPlannerCard({ onPlanTrip, className = "" }: TripPlannerCardProps) {
  const [selected, setSelected] = useState<DestinationItem | null>(null);

  const handleSelect = (dest: DestinationItem) => {
    setSelected(dest);
    if (onPlanTrip) {
      onPlanTrip(dest);
    }
  };

  return (
    <div
      className={`flex flex-col gap-3 rounded-card bg-surface p-5 shadow-[var(--shadow)] border border-line ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-accent">
            Trip Explorer
          </span>
          <h3 className="text-base font-bold text-fg">Discover Destinations</h3>
          <p className="mt-0.5 text-xs text-muted">
            Search cities, national parks, and landmarks with zero GPS tracking &amp; instant local caching
          </p>
        </div>
        <div className="grid h-8 w-8 place-items-center rounded-full bg-container text-on-container shrink-0">
          <AppIcon name="location" size={16} />
        </div>
      </div>

      <div className="pt-1">
        <DestinationPicker
          onSelect={handleSelect}
          placeholder="Where would you like to travel next?"
        />
      </div>

      {selected && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface-muted p-3 text-xs">
          <div className="flex items-center gap-2 truncate">
            <span className="text-accent shrink-0">
              <AppIcon name="check" size={15} />
            </span>
            <span className="font-semibold text-fg truncate">{selected.displayName}</span>
            {selected.country && (
              <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
                {selected.country}
              </span>
            )}
            {selected.lat !== undefined && selected.lng !== undefined && (
              <span className="hidden font-mono text-[11px] text-muted sm:inline">
                ({selected.lat.toFixed(2)}, {selected.lng.toFixed(2)})
              </span>
            )}
          </div>

          {onPlanTrip && (
            <button
              type="button"
              onClick={() => onPlanTrip(selected)}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-on-accent transition-transform active:scale-95 shrink-0"
            >
              <AppIcon name="add" size={13} />
              <span>Add to Bucket List</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
