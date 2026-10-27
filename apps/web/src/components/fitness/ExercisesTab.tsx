"use client";

import { useState } from "react";
import { Dumbbell, Search } from "@/components/icons/lucide";
import { Trophy } from "lucide-react";
import { EXERCISE_CATALOG, calcOneRepMax, type ExerciseDef } from "./openGymData";

export function ExercisesTab() {
  const [search, setSearch] = useState("");
  const [selectedMuscle, setSelectedMuscle] = useState<string>("All");
  const [selectedEquipment, setSelectedEquipment] = useState<string>("All");

  // 1RM Calculator State
  const [calcWeight, setCalcWeight] = useState(100);
  const [calcReps, setCalcReps] = useState(5);
  const estimatedMax = calcOneRepMax(calcWeight, calcReps);

  const filtered = EXERCISE_CATALOG.filter((ex) => {
    const matchesSearch =
      ex.name.toLowerCase().includes(search.toLowerCase()) ||
      ex.description.toLowerCase().includes(search.toLowerCase());
    const matchesMuscle = selectedMuscle === "All" || ex.muscle === selectedMuscle;
    const matchesEquipment = selectedEquipment === "All" || ex.equipment === selectedEquipment;
    return matchesSearch && matchesMuscle && matchesEquipment;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 1RM Calculator Widget */}
      <div className="rounded-3xl border border-line bg-surface p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-2.5 mb-3">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-accent text-on-accent">
            <Trophy size={16} />
          </span>
          <div>
            <h3 className="text-sm font-bold text-fg">One-Rep Max (1RM) Estimator</h3>
            <p className="text-xs text-muted">Epley Formula: Weight × (1 + Reps / 30)</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
          <div>
            <label className="text-[11px] font-semibold text-muted block mb-1">Weight Lifted (kg)</label>
            <input
              type="number"
              min={1}
              value={calcWeight}
              onChange={(e) => setCalcWeight(Number(e.target.value) || 0)}
              className="w-full rounded-2xl bg-surface-muted px-3.5 py-2 text-xs font-bold text-fg border border-line outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-muted block mb-1">Reps Completed</label>
            <input
              type="number"
              min={1}
              max={30}
              value={calcReps}
              onChange={(e) => setCalcReps(Number(e.target.value) || 0)}
              className="w-full rounded-2xl bg-surface-muted px-3.5 py-2 text-xs font-bold text-fg border border-line outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
          <div className="rounded-2xl bg-container p-3 text-center">
            <span className="text-[10px] font-bold uppercase tracking-wider text-on-container/80 block">
              Estimated 1RM
            </span>
            <span className="text-xl sm:text-2xl font-bold text-on-container">{estimatedMax} kg</span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="text"
            placeholder="Search exercises by name or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-2xl bg-surface pl-9 pr-4 py-2 text-xs text-fg placeholder:text-muted border border-line outline-none focus:ring-1 focus:ring-accent shadow-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {["All", "Chest", "Back", "Shoulders", "Arms", "Legs", "Core"].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setSelectedMuscle(m)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-all ${
                selectedMuscle === m
                  ? "bg-accent text-on-accent shadow-sm"
                  : "bg-surface-muted text-muted hover:text-fg"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Exercise Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
        {filtered.map((ex) => (
          <div
            key={ex.id}
            className="rounded-2xl border border-line bg-surface p-4 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-2 mb-2">
                <h4 className="text-xs font-bold text-fg">{ex.name}</h4>
                <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-muted shrink-0">
                  {ex.equipment}
                </span>
              </div>
              <p className="text-[11px] text-muted leading-relaxed mb-3">{ex.description}</p>
            </div>
            <div className="flex items-center justify-between border-t border-line/40 pt-2 text-[10px]">
              <span className="font-semibold text-accent">{ex.muscle}</span>
              <span className="text-muted">Standard Compound</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
