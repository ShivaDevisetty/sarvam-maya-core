"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Dumbbell, Play, Plus, Trash2, X, ChevronDown, CheckCircle2 } from "@/components/icons/lucide";
import { Timer, Flame, Trophy, Pause, RotateCcw } from "lucide-react";
import { EXERCISE_CATALOG, calcOneRepMax, type ExerciseDef, type RoutineDef } from "./openGymData";

export interface LoggedSet {
  id: string;
  type: "warmup" | "normal" | "drop" | "failure";
  weightKg: number;
  reps: number;
  completed: boolean;
}

export interface LoggedExercise {
  exerciseId: string;
  sets: LoggedSet[];
}

export function WorkoutLoggerModal({
  initialRoutine,
  onClose,
  onSave,
}: {
  initialRoutine?: RoutineDef | null;
  onClose: () => void;
  onSave: (payload: {
    type: string;
    durationMin: number;
    intensity: string;
    notes: string;
  }) => Promise<void>;
}) {
  const [workoutType, setWorkoutType] = useState(initialRoutine?.split.toLowerCase() || "strength");
  const [title, setTitle] = useState(initialRoutine?.name || "Strength Workout");
  const [startTime] = useState(Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [exercises, setExercises] = useState<LoggedExercise[]>(() => {
    if (initialRoutine) {
      return initialRoutine.exercises.map((e) => ({
        exerciseId: e.exerciseId,
        sets: Array.from({ length: e.defaultSets }, (_, i) => ({
          id: `set_${Date.now()}_${i}`,
          type: "normal",
          weightKg: 60,
          reps: e.defaultReps,
          completed: false,
        })),
      }));
    }
    return [
      {
        exerciseId: "bench-press",
        sets: [
          { id: "s1", type: "warmup", weightKg: 40, reps: 10, completed: true },
          { id: "s2", type: "normal", weightKg: 80, reps: 8, completed: false },
          { id: "s3", type: "normal", weightKg: 80, reps: 8, completed: false },
        ],
      },
    ];
  });

  // Rest Timer State
  const [restSeconds, setRestSeconds] = useState(90);
  const [restRemaining, setRestRemaining] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [showCatalog, setShowCatalog] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [selectedMuscle, setSelectedMuscle] = useState<string>("All");
  const [saving, setSaving] = useState(false);

  // Elapsed workout timer
  useEffect(() => {
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [startTime]);

  // Rest countdown timer
  useEffect(() => {
    if (!timerRunning || restRemaining <= 0) return;
    const t = setInterval(() => {
      setRestRemaining((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [timerRunning, restRemaining]);

  function startRestTimer(seconds = restSeconds) {
    setRestRemaining(seconds);
    setTimerRunning(true);
  }

  // Live Metrics
  const totalVolume = exercises.reduce((sum, ex) => {
    return (
      sum +
      ex.sets.reduce((sSum, set) => {
        return sSum + (set.completed ? set.weightKg * set.reps : 0);
      }, 0)
    );
  }, 0);

  const completedSetsCount = exercises.reduce(
    (acc, ex) => acc + ex.sets.filter((s) => s.completed).length,
    0
  );

  function toggleSetComplete(exIndex: number, setIndex: number) {
    setExercises((prev) => {
      const copy = [...prev];
      const ex = { ...copy[exIndex] };
      const sets = [...ex.sets];
      const target = { ...sets[setIndex] };
      target.completed = !target.completed;
      sets[setIndex] = target;
      ex.sets = sets;
      copy[exIndex] = ex;
      return copy;
    });

    // Auto-start rest timer upon set completion
    if (!exercises[exIndex].sets[setIndex].completed) {
      startRestTimer(restSeconds);
    }
  }

  function addSet(exIndex: number) {
    setExercises((prev) => {
      const copy = [...prev];
      const ex = { ...copy[exIndex] };
      const last = ex.sets[ex.sets.length - 1];
      ex.sets = [
        ...ex.sets,
        {
          id: `set_${Date.now()}_${Math.random()}`,
          type: "normal",
          weightKg: last ? last.weightKg : 60,
          reps: last ? last.reps : 10,
          completed: false,
        },
      ];
      copy[exIndex] = ex;
      return copy;
    });
  }

  function removeSet(exIndex: number, setIndex: number) {
    setExercises((prev) => {
      const copy = [...prev];
      const ex = { ...copy[exIndex] };
      ex.sets = ex.sets.filter((_, i) => i !== setIndex);
      copy[exIndex] = ex;
      return copy;
    });
  }

  function removeExercise(exIndex: number) {
    setExercises((prev) => prev.filter((_, i) => i !== exIndex));
  }

  function addExerciseFromCatalog(exerciseId: string) {
    setExercises((prev) => [
      ...prev,
      {
        exerciseId,
        sets: [
          { id: `set_${Date.now()}_1`, type: "warmup", weightKg: 40, reps: 10, completed: false },
          { id: `set_${Date.now()}_2`, type: "normal", weightKg: 60, reps: 8, completed: false },
          { id: `set_${Date.now()}_3`, type: "normal", weightKg: 60, reps: 8, completed: false },
        ],
      },
    ]);
    setShowCatalog(false);
  }

  async function handleFinish() {
    setSaving(true);
    const durationMin = Math.max(1, Math.round(elapsedSeconds / 60));
    const exerciseSummaries = exercises
      .map((ex) => {
        const def = EXERCISE_CATALOG.find((c) => c.id === ex.exerciseId);
        const name = def?.name || ex.exerciseId;
        const comp = ex.sets.filter((s) => s.completed);
        const maxKg = Math.max(0, ...comp.map((s) => s.weightKg));
        return `${name}: ${comp.length} sets (max ${maxKg} kg)`;
      })
      .join(" · ");

    const notes = `OpenGym Session: ${title}. Total volume: ${totalVolume.toLocaleString()} kg. ${exerciseSummaries}`;

    try {
      await onSave({
        type: workoutType,
        durationMin,
        intensity: totalVolume > 5000 ? "hard" : "moderate",
        notes,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const filteredCatalog = EXERCISE_CATALOG.filter((ex) => {
    const matchesSearch = ex.name.toLowerCase().includes(catalogSearch.toLowerCase());
    const matchesMuscle = selectedMuscle === "All" || ex.muscle === selectedMuscle;
    return matchesSearch && matchesMuscle;
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="workout-logger-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-md animate-fade-in"
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl bg-surface border border-line shadow-2xl overflow-hidden">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-4 bg-surface/90">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-accent text-on-accent shadow-sm">
              <Dumbbell size={20} />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={title}
                  id="workout-logger-title"
                  aria-label="Workout title"
                  onChange={(e) => setTitle(e.target.value)}
                  className="text-base sm:text-lg font-bold text-fg bg-transparent border-b border-transparent hover:border-line focus:border-accent outline-none"
                />
              </div>
              <p className="text-xs text-muted">
                Active OpenGym Tracker · {formatTime(elapsedSeconds)} elapsed
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleFinish}
              disabled={saving}
              className="hit flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 text-xs font-bold text-on-accent hover:opacity-90 transition-opacity shadow-sm disabled:opacity-60"
            >
              <Check size={14} />
              <span>{saving ? "Saving..." : "Finish Workout"}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close workout logger"
              className="hit rounded-full p-2 text-muted hover:text-fg hover:bg-surface-muted transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Floating KPI HUD & Rest Timer Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 px-6 py-3 border-b border-line bg-surface-muted/50 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-muted">Volume:</span>
            <span className="font-bold text-fg">{totalVolume.toLocaleString()} kg</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-muted">Completed Sets:</span>
            <span className="font-bold text-income">{completedSetsCount}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-muted">Rest Timer:</span>
            <div className="flex items-center gap-1.5 font-bold">
              <Timer size={13} className={timerRunning ? "text-accent animate-pulse" : "text-muted"} />
              <span className={timerRunning ? "text-accent font-mono" : "text-fg"}>
                {timerRunning ? formatTime(restRemaining) : `${restSeconds}s`}
              </span>
            </div>
          </div>
          <div className="flex items-center justify-end gap-1.5">
            {[30, 60, 90, 120].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => {
                  setRestSeconds(sec);
                  startRestTimer(sec);
                }}
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition-all ${
                  restSeconds === sec
                    ? "bg-container text-on-container"
                    : "bg-surface-muted text-muted hover:text-fg"
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>

        {/* Exercises Scroll View */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {exercises.map((ex, exIndex) => {
            const def = EXERCISE_CATALOG.find((c) => c.id === ex.exerciseId);
            return (
              <div
                key={ex.exerciseId + exIndex}
                className="rounded-2xl border border-line bg-surface p-4 shadow-sm"
              >
                {/* Exercise Header */}
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-line/60">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-7 w-7 place-items-center rounded-xl bg-container text-on-container text-xs font-bold">
                      {exIndex + 1}
                    </span>
                    <div>
                      <h4 className="text-sm font-bold text-fg">{def?.name || ex.exerciseId}</h4>
                      <p className="text-[11px] text-muted">
                        {def?.muscle} · {def?.equipment}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeExercise(exIndex)}
                    className="hit rounded-full p-1.5 text-muted hover:text-danger hover:bg-danger/10 transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                {/* Sets Table */}
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-[11px] uppercase tracking-wider text-muted border-b border-line/40">
                        <th className="py-2 px-1 w-12 text-center">Set</th>
                        <th className="py-2 px-2 w-28">Type</th>
                        <th className="py-2 px-2">Weight (kg)</th>
                        <th className="py-2 px-2">Reps</th>
                        <th className="py-2 px-2 text-center w-20">Est. 1RM</th>
                        <th className="py-2 px-2 text-center w-14">Done</th>
                        <th className="py-2 px-1 w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line/30">
                      {ex.sets.map((set, setIndex) => {
                        const oneRm = calcOneRepMax(set.weightKg, set.reps);
                        return (
                          <tr
                            key={set.id}
                            className={`transition-colors ${
                              set.completed ? "bg-income/5" : "hover:bg-surface-muted/30"
                            }`}
                          >
                            <td className="py-2 px-1 text-center font-bold text-muted">
                              {setIndex + 1}
                            </td>
                            <td className="py-2 px-2">
                              <select
                                value={set.type}
                                onChange={(e) => {
                                  const copy = [...exercises];
                                  copy[exIndex].sets[setIndex].type = e.target.value as any;
                                  setExercises(copy);
                                }}
                                className="rounded-lg bg-surface-muted px-2 py-1 text-xs text-fg border border-line focus:outline-none"
                              >
                                <option value="warmup">Warmup</option>
                                <option value="normal">Normal</option>
                                <option value="drop">Drop</option>
                                <option value="failure">Failure</option>
                              </select>
                            </td>
                            <td className="py-2 px-2">
                              <input
                                type="number"
                                inputMode="decimal"
                                min={0}
                                step={0.5}
                                value={set.weightKg}
                                onChange={(e) => {
                                  const copy = [...exercises];
                                  copy[exIndex].sets[setIndex].weightKg = Number(e.target.value) || 0;
                                  setExercises(copy);
                                }}
                                className="w-20 rounded-lg bg-surface-muted px-2.5 py-1 text-xs font-semibold text-fg border border-line text-center focus:outline-none focus:ring-1 focus:ring-accent"
                              />
                            </td>
                            <td className="py-2 px-2">
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                step={1}
                                value={set.reps}
                                onChange={(e) => {
                                  const copy = [...exercises];
                                  copy[exIndex].sets[setIndex].reps = Number(e.target.value) || 0;
                                  setExercises(copy);
                                }}
                                className="w-16 rounded-lg bg-surface-muted px-2.5 py-1 text-xs font-semibold text-fg border border-line text-center focus:outline-none focus:ring-1 focus:ring-accent"
                              />
                            </td>
                            <td className="py-2 px-2 text-center text-muted font-medium">
                              {oneRm > 0 ? `${oneRm} kg` : "-"}
                            </td>
                            <td className="py-2 px-2 text-center">
                              <button
                                type="button"
                                onClick={() => toggleSetComplete(exIndex, setIndex)}
                                className={`hit grid h-7 w-7 place-items-center rounded-xl transition-all ${
                                  set.completed
                                    ? "bg-income text-white shadow-sm"
                                    : "bg-surface-muted border border-line text-muted hover:text-fg"
                                }`}
                              >
                                <Check size={14} />
                              </button>
                            </td>
                            <td className="py-2 px-1 text-center">
                              <button
                                type="button"
                                onClick={() => removeSet(exIndex, setIndex)}
                                className="hit p-1 text-muted hover:text-danger transition-colors"
                              >
                                <X size={12} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Add Set Button */}
                <div className="mt-3 pt-2 flex items-center justify-between border-t border-line/40">
                  <button
                    type="button"
                    onClick={() => addSet(exIndex)}
                    className="hit inline-flex items-center gap-1.5 rounded-full bg-surface-muted border border-line px-3 py-1.5 text-xs font-semibold text-fg hover:bg-container hover:text-on-container transition-colors"
                  >
                    <Plus size={13} />
                    <span>Add Set</span>
                  </button>
                  <span className="text-[11px] text-muted">
                    Subtotal:{" "}
                    {ex.sets
                      .reduce((acc, s) => acc + (s.completed ? s.weightKg * s.reps : 0), 0)
                      .toLocaleString()}{" "}
                    kg
                  </span>
                </div>
              </div>
            );
          })}

          {/* Add Exercise Action */}
          <div className="pt-2 flex justify-center">
            <button
              type="button"
              onClick={() => setShowCatalog(true)}
              className="hit inline-flex items-center gap-2 rounded-full bg-container px-6 py-2.5 text-xs font-bold text-on-container hover:opacity-90 transition-opacity shadow-sm"
            >
              <Plus size={14} />
              <span>Add Exercise to Workout</span>
            </button>
          </div>
        </div>

        {/* Exercise Catalog Picker Modal */}
        {showCatalog && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div className="w-full max-w-lg rounded-3xl bg-surface border border-line p-5 shadow-2xl flex flex-col gap-4 max-h-[80vh]">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <h3 className="text-sm font-bold text-fg">Select Exercise from Catalog</h3>
                <button
                  type="button"
                  onClick={() => setShowCatalog(false)}
                  className="hit rounded-full p-1 text-muted hover:text-fg"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Search & Muscle Filters */}
              <input
                type="text"
                placeholder="Search exercise..."
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                className="w-full rounded-2xl bg-surface-muted p-2.5 text-xs text-fg placeholder:text-muted border border-line outline-none focus:ring-1 focus:ring-accent"
              />

              <div className="flex flex-wrap gap-1.5">
                {["All", "Chest", "Back", "Shoulders", "Arms", "Legs", "Core"].map((muscle) => (
                  <button
                    key={muscle}
                    type="button"
                    onClick={() => setSelectedMuscle(muscle)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                      selectedMuscle === muscle
                        ? "bg-accent text-on-accent"
                        : "bg-surface-muted text-muted hover:text-fg"
                    }`}
                  >
                    {muscle}
                  </button>
                ))}
              </div>

              {/* Exercise List */}
              <div className="flex-1 overflow-y-auto space-y-1.5 divide-y divide-line/30">
                {filteredCatalog.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => addExerciseFromCatalog(ex.id)}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-surface-muted transition-colors flex items-center justify-between group"
                  >
                    <div>
                      <h4 className="text-xs font-bold text-fg group-hover:text-accent transition-colors">
                        {ex.name}
                      </h4>
                      <p className="text-[10px] text-muted">
                        {ex.muscle} · {ex.equipment}
                      </p>
                    </div>
                    <Plus size={14} className="text-muted group-hover:text-accent" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
