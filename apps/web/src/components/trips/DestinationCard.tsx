"use client";

import { Heart, MapPinOff } from "@/components/icons/lucide";
import { LookBadge } from "@/components/ui/LookBadge";
import { dateLocale } from "@/lib/displayState";
import { parseTripMetadata, STATUS, type TripDto, type TripStatus } from "@/lib/trips";

// A postcard for one place on the bucket list (Travel's Postcards layout): a band in the status colour (the map pin's),
// its picture, the place and country, why you want to go, its status and when. Tapping it opens the place's card
// (TripSheet), where everything else lives; the heart marks it must see.
export const statusTint = (status: TripStatus, percent: number) => `color-mix(in oklab, ${STATUS[status].pin} ${percent}%, var(--surface))`;
const statusInk = (status: TripStatus) => `color-mix(in oklab, ${STATUS[status].pin} 70%, var(--text))`;

export function StatusPill({ status }: { status: TripStatus }) {
  return <span className="whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold" style={{ background: statusTint(status, 16), color: statusInk(status) }}>{STATUS[status].label}</span>;
}

export function Flag({ trip }: { trip: TripDto }) {
  return trip.countryCode
    ? <img src={`/api/flags/${trip.countryCode}`} alt={`${trip.country ?? trip.countryCode} flag`} className="h-[18px] w-[18px] shrink-0 rounded-full object-cover ring-1 ring-line" loading="lazy" />
    : null;
}

// Where a place is: its name when the title differs, and the country.
export const placeLine = (trip: TripDto) => [trip.title !== trip.destination ? trip.destination : null, trip.country].filter(Boolean).join(", ") || "Country unknown";

export function DestinationCard({ trip, readOnly, selected, onOpen, onPatch }: {
  trip: TripDto; readOnly: boolean; selected: boolean; onOpen: () => void; onPatch: (data: Partial<TripDto>) => void;
}) {
  const why = parseTripMetadata(trip.notes).userNotes;
  const when = trip.startDate
    ? new Date(trip.startDate).toLocaleDateString(dateLocale(), { month: "short", year: "numeric", timeZone: "UTC" })
    : trip.links.length ? `${trip.links.length} link${trip.links.length === 1 ? "" : "s"}` : "";
  return (
    <article className={`relative flex h-full flex-col overflow-hidden rounded-card bg-surface shadow-card ${selected ? "ring-2 ring-accent" : ""}`}>
      <button type="button" onClick={onOpen} className="flex flex-1 flex-col text-left">
        <span aria-hidden className="block h-[74px] w-full" style={{ background: statusTint(trip.status, 20) }} />
        <span className="-mt-7 px-4"><span className="inline-block rounded-[17px] ring-4 ring-surface"><LookBadge kind="trip" lookKey={trip.id} name={trip.destination} size={48} editable={false} /></span></span>
        <span className="flex min-w-0 flex-1 flex-col gap-1 px-4 pb-4 pt-2">
          <strong className="truncate text-[15.5px] font-extrabold" title={trip.title}>{trip.title}</strong>
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
            <Flag trip={trip} />
            <span className="truncate">{placeLine(trip)}</span>
          </span>
          {why ? <span className="line-clamp-2 whitespace-pre-line text-[13px] [overflow-wrap:anywhere]">{why}</span> : trip.category ? <span className="text-[13px] text-muted">{trip.category}</span> : null}
          <span className="mt-auto flex items-center justify-between gap-2 pt-1.5">
            <StatusPill status={trip.status} />
            <span className="flex min-w-0 items-center gap-1 text-xs text-muted">
              {trip.lat === null && <span title="Not on the map yet" className="flex shrink-0"><MapPinOff size={13} aria-label="Not on the map yet" /></span>}
              <span className="truncate">{when || (trip.lat === null ? "Not on the map" : "")}</span>
            </span>
          </span>
        </span>
      </button>
      <button type="button" disabled={readOnly} aria-pressed={trip.favorite} aria-label={trip.favorite ? `Remove must see: ${trip.destination}` : `Mark as must see: ${trip.destination}`}
        onClick={() => onPatch({ favorite: !trip.favorite })}
        className={`hit absolute right-2.5 top-2.5 grid h-9 w-9 place-items-center rounded-full bg-surface/70 ${trip.favorite ? "text-danger" : "text-muted hover:text-danger"}`}>
        <Heart size={18} fill={trip.favorite ? "currentColor" : "none"} />
      </button>
    </article>
  );
}
