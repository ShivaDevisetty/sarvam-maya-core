"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, Check, ChevronDown, DollarSign, Heart, MapPinOff, Navigation, Pencil, Plane, Trash2 } from "@/components/icons/lucide";
import { formatRange, linkLabel, mapLinks, parseTripMetadata, STATUS, type TripDto, type TripStatus } from "@/lib/trips";
import { LookBadge } from "@/components/ui/LookBadge";
import { useCurrency } from "@/context/CurrencyContext";
import { formatMoney } from "@/lib/expensesClient";
import { TripEnvelopeModal } from "./TripEnvelopeModal";

// A postcard for one place on the bucket list: its picture (tap to change), flag and country, status, must-see heart, why you want to go,
// your saved links, and a fold-out with the country's facts.
export function DestinationCard({ trip, readOnly, selected, onSelect, onEdit, onDelete, onRetry, onPatch }: {
  trip: TripDto; readOnly: boolean; selected: boolean;
  onSelect: () => void; onEdit: () => void; onDelete: () => void; onRetry: () => void; onPatch: (data: Partial<TripDto>) => void;
}) {
  useCurrency(); // redraw the budget when the header's currency changes
  const [factsOpen, setFactsOpen] = useState(false);
  const [envelopeOpen, setEnvelopeOpen] = useState(false);
  const links = mapLinks(trip.destination);
  const s = STATUS[trip.status];
  const next: TripStatus | null = trip.status === "dream" ? "planned" : trip.status === "planned" ? "visited" : null;
  const dates = formatRange(trip.startDate, trip.endDate);
  const meta = parseTripMetadata(trip.notes);
  const hasEnvelope = meta.envelope.targetBudget != null || meta.envelope.itinerary.length > 0;

  return (
    <motion.article layout onClick={onSelect}
      className={`group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-card bg-surface shadow-[var(--shadow)] transition ${selected ? "ring-2 ring-accent" : ""}`}>
      {/* Status band: the colour matches the map pin */}
      <div className="h-1.5 w-full" style={{ background: s.pin }} />

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start gap-3">
          <LookBadge kind="trip" lookKey={trip.id} name={trip.destination} size={44} editable={!readOnly} />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-lg font-bold leading-tight">{trip.destination}</h3>
            <p className="flex items-center gap-1.5 truncate text-xs text-gray-500">
              {trip.countryCode && <img src={`/api/flags/${trip.countryCode}`} alt={`${trip.country ?? trip.countryCode} flag`} className="h-3 w-[18px] shrink-0 rounded-[2px] object-cover ring-1 ring-black/10" loading="lazy" />}
              <span className="truncate">{[trip.country, trip.facts?.subregion ?? trip.facts?.region].filter(Boolean).join(" · ") || "Country unknown"}</span>
            </p>
          </div>
          <button type="button" disabled={readOnly} aria-pressed={trip.favorite} aria-label={trip.favorite ? "Remove must see" : "Mark as must see"} title={trip.favorite ? "Must see" : "Mark as must see"}
            onClick={(event) => { event.stopPropagation(); onPatch({ favorite: !trip.favorite }); }}
            className={`hit rounded-full p-1.5 transition ${trip.favorite ? "text-danger" : "text-gray-400 hover:text-danger"}`}>
            <Heart size={18} fill={trip.favorite ? "currentColor" : "none"} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className={`rounded-full px-2.5 py-0.5 font-semibold ${s.pill}`}>{s.label}</span>
          {hasEnvelope && (
            <span
              onClick={(e) => {
                e.stopPropagation();
                setEnvelopeOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-container px-2.5 py-0.5 font-semibold text-on-container hover:opacity-90"
              title="View Envelope Budget & Itinerary"
            >
              <DollarSign size={11} />
              <span>
                {meta.envelope.targetBudget != null
                  ? formatMoney(meta.envelope.targetBudget, meta.envelope.currency || "USD")
                  : "Envelope"}
              </span>
              {meta.envelope.itinerary.length > 0 && (
                <span>· {meta.envelope.itinerary.length} stops</span>
              )}
            </span>
          )}
          {trip.category && <span className="rounded-full bg-surface-muted px-2.5 py-0.5 font-medium text-gray-600">{trip.category}</span>}
          {dates && <span className="font-medium text-gray-500">{trip.status === "visited" ? "Went " : ""}{dates}</span>}
          {trip.title !== trip.destination && <span className="truncate text-gray-500">“{trip.title}”</span>}
        </div>

        {meta.userNotes && <p className="line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-gray-600">{meta.userNotes}</p>}

        {trip.links.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {trip.links.map((url) => (
              <a key={url} href={url} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}
                className="inline-flex max-w-full items-center gap-1 rounded-lg border border-surface-muted px-2 py-1 text-xs font-medium text-accent transition hover:bg-surface-muted">
                <span className="truncate">{linkLabel(url)}</span><ArrowUpRight size={12} className="shrink-0" />
              </a>
            ))}
          </div>
        )}

        {trip.lat === null && (
          <p className="flex items-center gap-1.5 text-xs text-amber-700">
            <MapPinOff size={13} /> Not on the map yet (place not found or offline).
            {!readOnly && <button type="button" onClick={(event) => { event.stopPropagation(); onRetry(); }} className="hit font-semibold underline">Retry</button>}
          </p>
        )}

        {trip.facts && (
          <div className="mt-auto rounded-xl bg-surface-muted/60">
            <button type="button" aria-expanded={factsOpen} onClick={(event) => { event.stopPropagation(); setFactsOpen((open) => !open); }}
              className="flex w-full items-center justify-between px-3 py-2 text-xs font-semibold text-gray-600">
              About {trip.facts.name}<ChevronDown size={14} className={`transition ${factsOpen ? "rotate-180" : ""}`} />
            </button>
            {factsOpen && (
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 px-3 pb-3 text-xs">
                {([["Capital", trip.facts.capital], ["Region", [trip.facts.subregion, trip.facts.region].filter(Boolean).join(", ")], ["Currency", trip.facts.currencies.join(", ")], ["Languages", trip.facts.languages.join(", ")], ["Area", `${trip.facts.area.toLocaleString()} km²`]] as [string, string | null][])
                  .filter(([, value]) => value)
                  .map(([label, value]) => <div key={label} className="contents"><dt className="text-gray-500">{label}</dt><dd className="font-medium">{value}</dd></div>)}
              </dl>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-1 border-t border-surface-muted px-3 py-2" onClick={(event) => event.stopPropagation()}>
        <a href={links.google} target="_blank" rel="noreferrer" className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-accent hover:bg-surface-muted">Maps <ArrowUpRight size={12} /></a>
        <a href={links.directions} target="_blank" rel="noreferrer" aria-label={`Directions to ${trip.destination}`} className="rounded-lg p-1.5 text-gray-500 hover:bg-surface-muted hover:text-accent"><Navigation size={15} /></a>
        <button
          type="button"
          onClick={() => setEnvelopeOpen(true)}
          className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-accent hover:bg-surface-muted transition-colors"
          title="Trip Envelope Budget & Itinerary Planner"
        >
          <DollarSign size={14} /> Itinerary
        </button>
        <span className="flex-1" />
        {!readOnly && next && (
          <button type="button" onClick={() => onPatch(next === "visited" && !trip.startDate ? { status: next, startDate: new Date().toLocaleDateString("en-CA") } : { status: next })}
            className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-gray-600 hover:bg-surface-muted hover:text-accent">
            {next === "visited" ? <><Check size={14} /> Been there</> : <><Plane size={14} /> Plan it</>}
          </button>
        )}
        {!readOnly && (
          <>
            <button type="button" onClick={onEdit} aria-label={`Edit ${trip.destination}`} className="rounded-lg p-1.5 text-gray-500 hover:bg-surface-muted hover:text-accent"><Pencil size={15} /></button>
            <button type="button" onClick={onDelete} aria-label={`Delete ${trip.destination}`} className="rounded-lg p-1.5 text-gray-500 hover:bg-surface-muted hover:text-danger"><Trash2 size={15} /></button>
          </>
        )}
      </div>

      {envelopeOpen && (
        <TripEnvelopeModal
          trip={trip}
          readOnly={readOnly}
          onClose={() => setEnvelopeOpen(false)}
          onSave={async (notes) => onPatch({ notes })}
        />
      )}
    </motion.article>
  );
}
