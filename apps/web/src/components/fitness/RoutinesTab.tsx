"use client";

import { useState } from "react";
import { Dumbbell, Play, Plus, ChevronDown } from "@/components/icons/lucide";
import { DEFAULT_ROUTINES, EXERCISE_CATALOG, type RoutineDef } from "./openGymData";

export function RoutinesTab({
  onStartRoutine,
}: {
  onStartRoutine: (routine: RoutineDef) => void;
}) {
  const [routines] = useState<RoutineDef[]>(DEFAULT_ROUTINES);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-fg">Weekly Workout Splits</h3>
          <p className="text-xs text-muted">
            Pre-built hypertrophy and strength splits following progressive overload
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {routines.map((r) => (
          <div
            key={r.id}
            className="rounded-3xl border border-line bg-surface p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-10 w-10 place-items-center rounded-2xl bg-container text-on-container">
                    <Dumbbell size={18} />
                  </span>
                  <div>
                    <h4 className="text-sm font-bold text-fg">{r.name}</h4>
                    <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold text-accent">
                      {r.split} Split
                    </span>
                  </div>
                </div>
              </div>
              <p className="text-xs text-muted leading-relaxed mb-4">{r.description}</p>

              {/* Target Exercises */}
              <div className="space-y-1.5 border-t border-line/60 pt-3">
                <span className="text-[11px] font-semibold text-muted uppercase tracking-wider block mb-1">
                  Target Exercises ({r.exercises.length})
                </span>
                {r.exercises.map((item, idx) => {
                  const def = EXERCISE_CATALOG.find((c) => c.id === item.exerciseId);
                  return (
                    <div
                      key={item.exerciseId + idx}
                      className="flex items-center justify-between text-xs py-1 px-2.5 rounded-xl bg-surface-muted/60"
                    >
                      <span className="font-medium text-fg">{def?.name || item.exerciseId}</span>
                      <span className="text-muted font-mono text-[11px]">
                        {item.defaultSets} × {item.defaultReps} reps
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-line/60 flex justify-end">
              <button
                type="button"
                onClick={() => onStartRoutine(r)}
                className="hit inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2 text-xs font-bold text-on-accent hover:opacity-90 transition-opacity shadow-sm"
              >
                <Play size={13} />
                <span>Start Routine</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
