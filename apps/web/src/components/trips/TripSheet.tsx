"use client";

import { useState } from "react";
import { ArrowUpRight, Heart, MapPinOff, Navigation, Pencil, Trash2, Wallet } from "@/components/icons/lucide";
import { LookBadge } from "@/components/ui/LookBadge";
import { Sheet, SheetCloseButton } from "@/components/ui/Sheet";
import { Segmented } from "@/components/ui/Segmented";
import { useCurrency } from "@/context/CurrencyContext";
import { formatMoney } from "@/lib/expensesClient";
import { formatRange, linkLabel, mapLinks, parseTripMetadata, STATUS, STATUSES, type TripDto, type TripStatus } from "@/lib/trips";
import { Flag, placeLine, StatusPill, statusTint } from "./DestinationCard";
import { TripEnvelopeModal } from "./TripEnvelopeModal";

// One place's card, opened from its postcard or its map pin: the status to switch in one tap (Someday, Planned, Been
// there), must see, when, the kind, the budget and itinerary, why go, saved links and the country's facts, with Maps,
// directions, Edit and Delete. Everything the old postcard carried.
export function TripSheet({ trip, readOnly, onClose, onPatch, onEdit, onDelete, onRetry }: {
  trip: TripDto; readOnly: boolean; onClose: () => void; onPatch: (data: Partial<TripDto>) => void; onEdit: () => void; onDelete: () => void; onRetry: () => void;
}) {
  useCurrency(); // redraw the budget when the header's currency changes
  const [envelopeOpen, setEnvelopeOpen] = useState(false);
  const meta = parseTripMetadata(trip.notes);
  const links = mapLinks(trip.destination);
  const dates = formatRange(trip.startDate, trip.endDate);
  const envelope = meta.envelope;
  const hasEnvelope = envelope.targetBudget != null || envelope.itinerary.length > 0;
  const setStatus = (status: TripStatus) => {
    if (status === trip.status) return;
    onPatch(status === "visited" && !trip.startDate ? { status, startDate: new Date().toLocaleDateString("en-CA") } : { status });
  };
  const facts = trip.facts
    ? ([["Capital", trip.facts.capital], ["Region", [trip.facts.subregion, trip.facts.region].filter(Boolean).join(", ")], ["Currency", trip.facts.currencies.join(", ")],
      ["Languages", trip.facts.languages.join(", ")], ["Area", `${trip.facts.area.toLocaleString()} km²`]] as [string, string | null][]).filter(([, v]) => v)
    : [];

  return (
    <>
      {!envelopeOpen && <Sheet label={trip.title} onClose={onClose}>
        <div className="flex items-center gap-3 rounded-2xl p-3" style={{ background: statusTint(trip.status, 18) }}>
          <LookBadge kind="trip" lookKey={trip.id} name={trip.destination} size={52} editable={!readOnly} />
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-extrabold [overflow-wrap:anywhere]">{trip.title}</h2>
            <p className="flex min-w-0 items-center gap-1.5 text-[13px]">
              <Flag trip={trip} />
              <span className="truncate">{placeLine(trip)}</span>
            </p>
          </div>
          <button type="button" disabled={readOnly} aria-pressed={trip.favorite} aria-label={trip.favorite ? "Remove must see" : "Mark as must see"}
            onClick={() => onPatch({ favorite: !trip.favorite })}
            className={`hit grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface ${trip.favorite ? "text-danger" : "text-muted hover:text-danger"}`}>
            <Heart size={18} fill={trip.favorite ? "currentColor" : "none"} />
          </button>
          <SheetCloseButton className="hit grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface text-muted" />
        </div>

        {readOnly ? <p><StatusPill status={trip.status} /></p> : (
          <Segmented<TripStatus> label="Status" value={trip.status} onChange={setStatus}
            options={STATUSES.map((s) => ({ value: s, label: STATUS[s].verb, className: "flex-1" }))} />
        )}

        <dl className="text-[13.5px]">
          <Row label="When">{dates ? `${trip.status === "visited" ? "Went " : ""}${dates}` : <span className="text-muted">No dates yet</span>}</Row>
          {trip.category && <Row label="Kind">{trip.category}</Row>}
          <Row label="Budget">
            <span className="flex flex-wrap items-center gap-2">
              {hasEnvelope && <span className="tabular-nums">{[envelope.targetBudget != null ? formatMoney(envelope.targetBudget, envelope.currency || "USD") : null, envelope.itinerary.length ? `${envelope.itinerary.length} stops` : null].filter(Boolean).join(" · ")}</span>}
              <button type="button" onClick={() => setEnvelopeOpen(true)} className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-3 py-1 text-xs font-bold hover:bg-container hover:text-on-container">
                <Wallet size={13} /> {hasEnvelope ? "Budget & itinerary" : "Plan budget & itinerary"}
              </button>
            </span>
          </Row>
          {meta.userNotes && <Row label="Why go"><span className="whitespace-pre-line">{meta.userNotes}</span></Row>}
          {trip.links.length > 0 && (
            <Row label="Links">
              <span className="flex flex-wrap gap-1.5">
                {trip.links.map((url) => (
                  <a key={url} href={url} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 rounded-lg bg-surface-muted px-2 py-1 text-xs font-semibold text-accent hover:bg-container">
                    <span className="truncate">{linkLabel(url)}</span><ArrowUpRight size={12} className="shrink-0" />
                  </a>
                ))}
              </span>
            </Row>
          )}
          {trip.lat === null && (
            <Row label="Map">
              <span className="flex flex-wrap items-center gap-2 text-muted">
                <MapPinOff size={14} /> Not on the map yet (place not found or offline).
                {!readOnly && <button type="button" onClick={onRetry} className="hit font-bold text-accent">Retry</button>}
              </span>
            </Row>
          )}
          {facts.length > 0 && (
            <Row label={trip.facts!.name}>
              <span className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5">
                {facts.map(([k, v]) => <span key={k} className="contents"><span className="text-muted">{k}</span><span>{v}</span></span>)}
              </span>
            </Row>
          )}
        </dl>

        <div className="flex flex-wrap gap-2">
          <a href={links.google} target="_blank" rel="noreferrer" className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line px-3 text-[13px] font-bold">Maps <ArrowUpRight size={14} /></a>
          <a href={links.directions} target="_blank" rel="noreferrer" className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line px-3 text-[13px] font-bold"><Navigation size={14} /> Directions</a>
          {!readOnly && (
            <>
              <button type="button" onClick={onEdit} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line px-3 text-[13px] font-bold"><Pencil size={14} /> Edit</button>
              <button type="button" onClick={onDelete} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line px-3 text-[13px] font-bold text-danger"><Trash2 size={14} /> Delete</button>
            </>
          )}
        </div>
      </Sheet>}

      {envelopeOpen && <TripEnvelopeModal trip={trip} readOnly={readOnly} onClose={() => setEnvelopeOpen(false)} onSave={async (notes) => onPatch({ notes })} />}
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-3 border-t border-line py-2.5 first:border-t-0">
      <dt className="font-semibold text-muted">{label}</dt>
      <dd className="m-0 min-w-0 [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}
