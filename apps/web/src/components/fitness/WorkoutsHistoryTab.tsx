"use client";

import { useMemo, useState } from "react";
import { Dumbbell, Plus, Trash2, Calendar, CheckCircle2 } from "@/components/icons/lucide";
import { Timer, Flame, Trophy } from "lucide-react";
import { dateLocale } from "@/lib/displayState";

export interface WorkoutRecord {
  id: string;
  date: string;
  type: string;
  durationMin: number;
  intensity: string;
  caloriesBurned?: number | null;
  distanceKm?: number | null;
  notes?: string | null;
}

export function WorkoutsHistoryTab({
  workouts,
  onStartWorkout,
  onDeleteWorkout,
}: {
  workouts: WorkoutRecord[];
  onStartWorkout: () => void;
  onDeleteWorkout: (id: string) => Promise<void>;
}) {
  const [filterType, setFilterType] = useState<string>("all");

  const niceDate = (d: string) =>
    new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString(dateLocale(), {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });

  const filtered = useMemo(() => {
    if (filterType === "all") return workouts;
    return workouts.filter((w) => w.type.toLowerCase() === filterType.toLowerCase());
  }, [workouts, filterType]);

  const totalMin = workouts.reduce((acc, w) => acc + (w.durationMin || 0), 0);
  const totalHours = Math.round((totalMin / 60) * 10) / 10;
  const hardWorkouts = workouts.filter((w) => w.intensity === "hard").length;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Metrics Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
          <span className="text-xs font-semibold text-muted">Total Sessions</span>
          <p className="mt-1 text-2xl font-bold text-fg">{workouts.length}</p>
          <span className="text-[11px] text-income font-medium">Logged workouts</span>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
          <span className="text-xs font-semibold text-muted">Training Time</span>
          <p className="mt-1 text-2xl font-bold text-fg">{totalHours} <small className="text-xs font-normal text-muted">hrs</small></p>
          <span className="text-[11px] text-muted">{totalMin} total minutes</span>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
          <span className="text-xs font-semibold text-muted">Hard Intensity</span>
          <p className="mt-1 text-2xl font-bold text-fg">{hardWorkouts}</p>
          <span className="text-[11px] text-accent font-medium">Peak performance</span>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm flex flex-col justify-between">
          <span className="text-xs font-semibold text-muted">Active Routine</span>
          <button
            type="button"
            onClick={onStartWorkout}
            className="hit mt-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-xs font-bold text-on-accent hover:opacity-90 shadow-sm transition-all"
          >
            <Plus size={14} />
            <span>Start Session</span>
          </button>
        </div>
      </div>

      {/* Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {["all", "push", "pull", "legs", "upper", "lower", "full_body", "cardio", "yoga"].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider transition-all ${
                filterType === t
                  ? "bg-container text-on-container shadow-sm"
                  : "bg-surface-muted text-muted hover:text-fg"
              }`}
            >
              {t.replace("_", " ")}
            </button>
          ))}
        </div>
        <span className="text-xs text-muted font-medium">
          Showing {filtered.length} of {workouts.length} workouts
        </span>
      </div>

      {/* Workout Sessions List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface p-10 text-center">
            <Dumbbell size={28} className="mx-auto text-muted mb-2" />
            <p className="text-sm font-semibold text-fg">No workouts found for this filter</p>
            <p className="text-xs text-muted mt-1">Start a new OpenGym session to begin tracking</p>
          </div>
        ) : (
          filtered.map((w) => {
            const isHard = w.intensity === "hard";
            return (
              <div
                key={w.id}
                className="rounded-2xl border border-line bg-surface p-4 sm:p-5 shadow-sm hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-surface-muted text-accent font-bold">
                    <Dumbbell size={18} />
                  </span>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-fg capitalize">
                        {w.type.replace("_", " ")} Session
                      </h4>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          isHard
                            ? "bg-danger/15 text-danger"
                            : "bg-container text-on-container"
                        }`}
                      >
                        {w.intensity}
                      </span>
                    </div>
                    <p className="text-xs text-muted mt-0.5">
                      {niceDate(w.date)} · {w.durationMin} minutes
                      {w.distanceKm ? ` · ${w.distanceKm} km` : ""}
                    </p>
                    {w.notes && (
                      <p className="text-xs text-fg/80 mt-2 bg-surface-muted/50 rounded-xl px-3 py-1.5 border border-line/40">
                        {w.notes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-line/40">
                  <button
                    type="button"
                    onClick={() => onDeleteWorkout(w.id)}
                    className="hit rounded-full p-2 text-muted hover:text-danger hover:bg-danger/10 transition-colors"
                    title="Delete workout record"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
