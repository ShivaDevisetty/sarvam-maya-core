"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  Check,
  ChevronRight,
  DollarSign,
  MapPin,
  Plus,
  Trash2,
  X,
} from "@/components/icons/lucide";
import { AppIcon } from "@/components/icons/AppIcon";
import { DestinationPicker, type DestinationItem } from "./DestinationPicker";
import {
  parseTripMetadata,
  serializeTripNotes,
  type ItineraryStop,
  type TripDto,
  type TripEnvelopeData,
} from "@/lib/trips";

export interface TripEnvelopeModalProps {
  trip: TripDto;
  readOnly?: boolean;
  onClose: () => void;
  onSave: (updatedNotes: string) => Promise<void>;
}

export function TripEnvelopeModal({
  trip,
  readOnly = false,
  onClose,
  onSave,
}: TripEnvelopeModalProps) {
  const parsed = parseTripMetadata(trip.notes);
  const [userNotes, setUserNotes] = useState(parsed.userNotes);
  const [envelope, setEnvelope] = useState<TripEnvelopeData>(parsed.envelope);
  const [spent, setSpent] = useState<number>(0);
  const [loadingExpenses, setLoadingExpenses] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // New stop form state
  const [isAddingStop, setIsAddingStop] = useState(false);
  const [newStopDay, setNewStopDay] = useState<number>(
    envelope.itinerary.length > 0
      ? Math.max(...envelope.itinerary.map((s) => s.dayNumber))
      : 1
  );
  const [newStopTitle, setNewStopTitle] = useState("");
  const [newStopDest, setNewStopDest] = useState("");
  const [newStopLat, setNewStopLat] = useState<number | undefined>(undefined);
  const [newStopLng, setNewStopLng] = useState<number | undefined>(undefined);
  const [newStopNotes, setNewStopNotes] = useState("");

  // Fetch actual spending tagged with this trip: trip:<tripId>
  useEffect(() => {
    async function fetchTripExpenses() {
      try {
        const res = await fetch(`/api/expenses/export?format=json`);
        if (res.ok) {
          const data = await res.json();
          const tripTag = `trip:${trip.id}`.toLowerCase();
          const tripTxs = (data.transactions || []).filter(
            (tx: { tags?: string[]; amount: string | number; type: string }) =>
              tx.tags?.some((t) => t.toLowerCase() === tripTag) &&
              tx.type !== "INCOME" &&
              tx.type !== "TRANSFER"
          );
          const totalSpent = tripTxs.reduce(
            (sum: number, tx: { amount: string | number }) => sum + Number(tx.amount || 0),
            0
          );
          setSpent(Number(totalSpent.toFixed(2)));
        }
      } catch {
        // Fallback gracefully
      } finally {
        setLoadingExpenses(false);
      }
    }
    fetchTripExpenses();
  }, [trip.id]);

  const targetBudget = envelope.targetBudget ?? 0;
  const currency = envelope.currency || "USD";
  const currencySymbol = currency === "INR" ? "₹" : currency === "EUR" ? "€" : "$";
  const remaining = targetBudget > 0 ? targetBudget - spent : null;
  const pctSpent = targetBudget > 0 ? Math.min(100, Math.round((spent / targetBudget) * 100)) : 0;

  const handleAddStop = () => {
    if (!newStopTitle.trim() && !newStopDest.trim()) return;

    const stop: ItineraryStop = {
      id: `stop_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      dayNumber: newStopDay,
      title: newStopTitle.trim() || newStopDest.trim(),
      destination: newStopDest.trim(),
      lat: newStopLat,
      lng: newStopLng,
      notes: newStopNotes.trim() || undefined,
    };

    setEnvelope((prev) => ({
      ...prev,
      itinerary: [...prev.itinerary, stop].sort((a, b) => a.dayNumber - b.dayNumber),
    }));

    // Reset stop form
    setNewStopTitle("");
    setNewStopDest("");
    setNewStopLat(undefined);
    setNewStopLng(undefined);
    setNewStopNotes("");
    setIsAddingStop(false);
  };

  const handleDeleteStop = (stopId: string) => {
    setEnvelope((prev) => ({
      ...prev,
      itinerary: prev.itinerary.filter((s) => s.id !== stopId),
    }));
  };

  const handleSaveAll = async () => {
    setSaving(true);
    setError("");
    try {
      const serialized = serializeTripNotes(userNotes, envelope);
      await onSave(serialized);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save envelope updates.");
    } finally {
      setSaving(false);
    }
  };

  // Group itinerary by day
  const daysMap = envelope.itinerary.reduce<Record<number, ItineraryStop[]>>((acc, stop) => {
    const day = stop.dayNumber || 1;
    if (!acc[day]) acc[day] = [];
    acc[day].push(stop);
    return acc;
  }, {});
  const sortedDays = Object.keys(daysMap)
    .map(Number)
    .sort((a, b) => a - b);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[1000] flex items-start justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-sm sm:items-center"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 20, opacity: 0 }}
        className="w-full max-w-2xl rounded-card bg-surface p-6 shadow-2xl border border-line"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-line pb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-accent">
              Trip Envelope &amp; Itinerary
            </span>
            <h2 className="mt-1 text-2xl font-extrabold text-fg">{trip.destination}</h2>
            <p className="text-xs text-muted">
              Allocate target budget, track tagged expenses, and organize your day-by-day stops
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-surface-muted hover:text-fg transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-6 max-h-[70vh] overflow-y-auto pr-1">
          {/* Section 1: Budget Envelope */}
          <div className="flex flex-col gap-3 rounded-2xl bg-surface-muted p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                <DollarSign size={14} /> Budget Allocation
              </span>
              <span className="text-[11px] font-mono text-muted">
                Tag transactions: <code className="bg-surface px-1.5 py-0.5 rounded text-accent font-semibold">trip:{trip.id.slice(0, 8)}</code>
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-muted mb-1">
                  Target Budget ({currencySymbol})
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    step="50"
                    disabled={readOnly}
                    value={envelope.targetBudget ?? ""}
                    onChange={(e) =>
                      setEnvelope((prev) => ({
                        ...prev,
                        targetBudget: e.target.value ? Number(e.target.value) : undefined,
                      }))
                    }
                    placeholder="e.g. 1500"
                    className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm font-semibold outline-none focus:border-accent text-fg"
                  />
                  <select
                    disabled={readOnly}
                    value={envelope.currency || "USD"}
                    onChange={(e) =>
                      setEnvelope((prev) => ({ ...prev, currency: e.target.value }))
                    }
                    className="rounded-xl border border-line bg-surface px-2.5 py-2 text-sm font-semibold text-fg outline-none"
                  >
                    <option value="USD">USD</option>
                    <option value="INR">INR</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col justify-end">
                <div className="flex items-center justify-between text-xs font-semibold pb-1">
                  <span className="text-muted">Spent so far:</span>
                  <span className="text-fg font-bold">
                    {loadingExpenses ? "Calculating…" : `${currencySymbol}${spent.toLocaleString()}`}
                  </span>
                </div>
                {targetBudget > 0 && remaining != null && (
                  <>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          remaining < 0 ? "bg-expense" : "bg-accent"
                        }`}
                        style={{ width: `${pctSpent}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px] pt-1">
                      <span className={remaining < 0 ? "text-expense font-bold" : "text-muted"}>
                        {remaining < 0
                          ? `Over budget by ${currencySymbol}${Math.abs(remaining).toLocaleString()}`
                          : `${currencySymbol}${remaining.toLocaleString()} left`}
                      </span>
                      <span className="text-muted font-mono">{pctSpent}%</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Section 2: Day-by-Day Itinerary */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-fg flex items-center gap-1.5">
                  <Calendar size={15} /> Day-by-Day Itinerary
                </h3>
                <p className="text-xs text-muted">Plan your stops, attractions, and activities</p>
              </div>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => setIsAddingStop(true)}
                  className="inline-flex items-center gap-1 rounded-full bg-container px-3 py-1 text-xs font-semibold text-on-container hover:opacity-90 transition-opacity"
                >
                  <Plus size={13} />
                  <span>Add Stop</span>
                </button>
              )}
            </div>

            {/* Stop Addition Form */}
            {isAddingStop && (
              <div className="flex flex-col gap-3 rounded-2xl bg-surface-muted/80 p-4 border border-line">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-fg">New Itinerary Stop</span>
                  <button
                    type="button"
                    onClick={() => setIsAddingStop(false)}
                    className="text-xs text-muted hover:text-fg"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-muted mb-1">Day #</label>
                    <input
                      type="number"
                      min="1"
                      max="60"
                      value={newStopDay}
                      onChange={(e) => setNewStopDay(Number(e.target.value) || 1)}
                      className="w-full rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-muted mb-1">
                      Activity / Attraction Title *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Morning Hike at Banff Gondola"
                      value={newStopTitle}
                      onChange={(e) => setNewStopTitle(e.target.value)}
                      className="w-full rounded-xl border border-line bg-surface px-3 py-1.5 text-xs text-fg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-muted mb-1">
                    Destination / Landmark (Autocomplete)
                  </label>
                  <DestinationPicker
                    placeholder="Search place or landmark…"
                    onSelect={(dest: DestinationItem) => {
                      setNewStopDest(dest.displayName);
                      setNewStopLat(dest.lat);
                      setNewStopLng(dest.lng);
                    }}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-muted mb-1">Notes</label>
                  <input
                    type="text"
                    placeholder="Tickets, reservation info, timing…"
                    value={newStopNotes}
                    onChange={(e) => setNewStopNotes(e.target.value)}
                    className="w-full rounded-xl border border-line bg-surface px-3 py-1.5 text-xs text-fg"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleAddStop}
                    className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-xs font-semibold text-on-accent transition-transform active:scale-95"
                  >
                    <Check size={13} />
                    <span>Save Stop</span>
                  </button>
                </div>
              </div>
            )}

            {/* List of stops grouped by day */}
            {sortedDays.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-line p-6 text-center text-xs text-muted">
                No itinerary stops added yet. Tap "Add Stop" to schedule Day 1.
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {sortedDays.map((dayNum) => (
                  <div key={dayNum} className="flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-container px-2 py-0.5 text-xs font-bold text-on-container">
                        Day {dayNum}
                      </span>
                      <div className="h-px flex-1 bg-line" />
                    </div>

                    <div className="flex flex-col gap-2 pl-2">
                      {daysMap[dayNum].map((stop) => (
                        <div
                          key={stop.id}
                          className="flex items-start justify-between gap-3 rounded-xl bg-surface-muted p-3 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-fg text-sm">{stop.title}</p>
                            {stop.destination && (
                              <p className="mt-0.5 flex items-center gap-1 text-muted">
                                <MapPin size={12} className="text-accent shrink-0" />
                                <span className="truncate">{stop.destination}</span>
                                {stop.lat !== undefined && stop.lng !== undefined && (
                                  <span className="font-mono text-[10px] text-muted hidden sm:inline">
                                    ({stop.lat.toFixed(2)}, {stop.lng.toFixed(2)})
                                  </span>
                                )}
                              </p>
                            )}
                            {stop.notes && (
                              <p className="mt-1 text-xs text-fg/80 italic">{stop.notes}</p>
                            )}
                          </div>
                          {!readOnly && (
                            <button
                              type="button"
                              onClick={() => handleDeleteStop(stop.id)}
                              className="text-muted hover:text-danger p-1 transition-colors"
                              title="Remove stop"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {error && <p className="mt-3 text-xs font-semibold text-danger">{error}</p>}

        {/* Footer actions */}
        <div className="mt-6 flex items-center justify-end gap-3 border-t border-line pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-4 py-2 text-xs font-semibold text-muted hover:bg-surface-muted transition-colors"
          >
            Cancel
          </button>
          {!readOnly && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveAll}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 text-xs font-semibold text-on-accent transition-transform active:scale-95 disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save Itinerary & Budget"}
            </button>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

