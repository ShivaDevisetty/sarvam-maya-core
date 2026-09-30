"use client";

import { motion } from "framer-motion";
import { ArrowUpRight, Calendar, MapPin, MapPinOff, Pencil, Plane, Trash2 } from "lucide-react";
import { formatRange, mapLinks, STATUS, type TripDto, type TripStatus } from "@/lib/trips";

interface BoardingPassProps {
  trip: TripDto;
  status: TripStatus;
  readOnly: boolean;
  onEdit: (trip: TripDto) => void;
  onDelete: (trip: TripDto) => void;
  onRetry: (trip: TripDto) => void;
}

export function BoardingPassCard({
  trip,
  status,
  readOnly,
  onEdit,
  onDelete,
  onRetry,
}: BoardingPassProps) {
  const links = mapLinks(trip.destination);
  const cityCode = trip.destination.slice(0, 3).toUpperCase();
  const ticketRef = `TKT-${trip.id.slice(-6).toUpperCase()}`;

  const isCompleted = status === "completed";
  const isUpcoming = status === "upcoming";

  return (
    <motion.div
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className="relative flex flex-col overflow-hidden rounded-3xl border border-surface-muted bg-surface shadow-[0_16px_40px_rgba(86,76,150,0.10)] transition-all"
    >
      {/* Top flight header band */}
      <div
        className={`px-5 py-3 text-white flex items-center justify-between ${
          isUpcoming
            ? "bg-gradient-to-r from-[#FF5A5F] via-[#FF385C] to-[#E00B41]" // Airbnb coral
            : isCompleted
            ? "bg-gradient-to-r from-gray-600 to-gray-700"
            : "bg-gradient-to-r from-[#5E6AD2] to-[#828FFF]"
        }`}
      >
        <div className="flex items-center gap-2">
          <Plane size={15} />
          <span className="font-mono text-xs font-bold tracking-widest uppercase">
            Boarding Pass · {STATUS[status].label}
          </span>
        </div>
        <span className="font-mono text-[11px] opacity-80">{ticketRef}</span>
      </div>

      <div className="p-5 flex flex-col gap-4">
        {/* Destination & City Code Hero */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-extrabold tracking-tight text-accent">
                {cityCode}
              </span>
              <span className="text-lg font-bold">{trip.destination}</span>
            </div>
            <p className="text-xs text-gray-500 font-medium">
              {[trip.country, trip.title !== trip.destination ? trip.title : null].filter(Boolean).join(" · ")}
            </p>
          </div>

          {!readOnly && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onEdit(trip)}
                aria-label={`Edit ${trip.title}`}
                className="rounded-lg p-1.5 text-gray-400 hover:bg-surface-muted hover:text-accent"
              >
                <Pencil size={15} />
              </button>
              <button
                type="button"
                onClick={() => onDelete(trip)}
                aria-label={`Delete ${trip.title}`}
                className="rounded-lg p-1.5 text-gray-400 hover:bg-surface-muted hover:text-red-600"
              >
                <Trash2 size={15} />
              </button>
            </div>
          )}
        </div>

        {/* Date range & Notes */}
        <div className="flex items-center gap-2 text-xs font-mono font-medium text-gray-600 dark:text-gray-300">
          <Calendar size={13} className="text-accent" />
          <span>{formatRange(trip.startDate, trip.endDate)}</span>
        </div>

        {trip.notes && (
          <p className="text-xs text-gray-500 line-clamp-2 italic bg-surface-muted/50 p-2.5 rounded-xl border border-surface-muted/80">
            &ldquo;{trip.notes}&rdquo;
          </p>
        )}

        {trip.lat === null && (
          <p className="flex items-center gap-1.5 text-xs text-amber-600">
            <MapPinOff size={13} /> Location pin missing.
            {!readOnly && (
              <button onClick={() => onRetry(trip)} className="underline font-semibold">
                Retry
              </button>
            )}
          </p>
        )}
      </div>

      {/* Perforation Line with Side Notches */}
      <div className="relative flex items-center justify-between px-2 py-1">
        <div className="absolute -left-3 h-5 w-5 rounded-full bg-surface-muted" />
        <div className="w-full border-b-2 border-dashed border-surface-muted mx-3" />
        <div className="absolute -right-3 h-5 w-5 rounded-full bg-surface-muted" />
      </div>

      {/* Ticket Stub & Barcode Footer */}
      <div className="p-5 pt-3 bg-surface-muted/20 flex flex-col gap-3">
        <div className="flex items-center justify-between text-xs">
          <span className="text-gray-400 font-mono text-[10px]">GATE: 04B · SEAT: 12A</span>
          <div className="flex items-center gap-3 text-xs font-medium text-accent">
            <a href={links.google} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:underline">
              Google Maps <ArrowUpRight size={12} />
            </a>
            <a href={links.directions} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:underline">
              Route <ArrowUpRight size={12} />
            </a>
          </div>
        </div>

        {/* Barcode Graphic */}
        <div className="flex items-center justify-center gap-[2.5px] pt-1 opacity-70">
          {[3, 1, 4, 1, 5, 9, 2, 6, 5, 3, 5, 8, 9, 7, 9, 3, 2, 3, 8, 4, 6, 2, 6, 4, 3, 3, 8, 3, 2, 7, 9, 5, 0, 2, 8, 8, 4, 1, 9, 7, 1, 6].map((w, i) => (
            <span
              key={i}
              className="inline-block bg-current h-7 rounded-sm"
              style={{ width: `${(w % 3) + 1.2}px` }}
            />
          ))}
        </div>
      </div>
    </motion.div>
  );
}

