"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Activity, Dumbbell, Moon, Search } from "lucide-react";
import { cardHover, formSlide, listContainer, listItem, pageEnter } from "@/lib/motion";
import { Card } from "@/components/ui/Card";
import { FilterPills } from "@/components/ui/FilterPills";
import { IconChip } from "@/components/ui/IconChip";
import { StatTile } from "@/components/ui/StatTile";

type Exercise = {
  name: string;
  muscle: string;
  equipment: string;
  description: string;
};

const EXERCISES: Exercise[] = [
  { name: "Barbell Bench Press", muscle: "Chest", equipment: "Barbell", description: "Press the bar from your chest while keeping your shoulder blades set." },
  { name: "Incline Dumbbell Press", muscle: "Chest", equipment: "Dumbbells", description: "Press dumbbells upward from an incline bench with controlled depth." },
  { name: "Push-Up", muscle: "Chest", equipment: "Bodyweight", description: "Lower your chest with a braced body, then press the floor away." },
  { name: "Barbell Back Squat", muscle: "Legs", equipment: "Barbell", description: "Squat under control with your knees tracking over your toes." },
  { name: "Romanian Deadlift", muscle: "Hamstrings", equipment: "Barbell", description: "Hinge at the hips and lower the bar while keeping a long spine." },
  { name: "Walking Lunge", muscle: "Legs", equipment: "Bodyweight", description: "Step forward and lower until both knees are comfortably bent." },
  { name: "Leg Press", muscle: "Legs", equipment: "Machine", description: "Drive the platform away without locking your knees." },
  { name: "Pull-Up", muscle: "Back", equipment: "Bodyweight", description: "Pull your chest toward the bar while keeping your ribs controlled." },
  { name: "Lat Pulldown", muscle: "Back", equipment: "Cable", description: "Pull the bar toward your upper chest without swinging." },
  { name: "Seated Cable Row", muscle: "Back", equipment: "Cable", description: "Row toward your torso and squeeze your shoulder blades together." },
  { name: "One-Arm Dumbbell Row", muscle: "Back", equipment: "Dumbbells", description: "Brace on a bench and pull the dumbbell toward your hip." },
  { name: "Overhead Press", muscle: "Shoulders", equipment: "Barbell", description: "Press overhead while keeping your glutes and core tight." },
  { name: "Dumbbell Lateral Raise", muscle: "Shoulders", equipment: "Dumbbells", description: "Raise the dumbbells to shoulder height with a soft elbow bend." },
  { name: "Face Pull", muscle: "Shoulders", equipment: "Cable", description: "Pull the rope toward your face and rotate your hands outward." },
  { name: "Barbell Curl", muscle: "Biceps", equipment: "Barbell", description: "Curl without swinging and lower the bar slowly." },
  { name: "Triceps Pushdown", muscle: "Triceps", equipment: "Cable", description: "Press the handle down while keeping your elbows close." },
  { name: "Dumbbell Goblet Squat", muscle: "Legs", equipment: "Dumbbells", description: "Hold one dumbbell at your chest and squat between your hips." },
  { name: "Kettlebell Swing", muscle: "Glutes", equipment: "Kettlebell", description: "Snap the hips forward and let the kettlebell float to chest height." },
  { name: "Plank", muscle: "Core", equipment: "Bodyweight", description: "Hold a straight line from shoulders to heels while bracing your core." },
  { name: "Hanging Knee Raise", muscle: "Core", equipment: "Bodyweight", description: "Raise your knees under control without swinging." },
];

interface FitnessEntry {
  id: string;
  date: string;
  weightKg: number | null;
  workoutDone: boolean;
  workoutType: string | null;
  caloriesIn: number | null;
  proteinG: number | null;
  sleepHours: number | null;
  waterLiters: number | null;
}

export default function FitnessPage() {
  const [entries, setEntries] = useState<FitnessEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showExercises, setShowExercises] = useState(false);
  const [exerciseQuery, setExerciseQuery] = useState("");
  const [muscleFilter, setMuscleFilter] = useState("All");
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);

  async function loadEntries() {
    setLoading(true);
    const res = await fetch("/api/fitness");
    if (res.ok) {
      const data = await res.json();
      setEntries(data);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadEntries();
  }, []);

  async function handleSubmit(formData: FormData) {
    const payload = {
      date: formData.get("date"),
      weightKg: numOrNull(formData.get("weightKg")),
      workoutDone: formData.get("workoutDone") === "on",
      workoutType: formData.get("workoutType") || null,
      caloriesIn: numOrNull(formData.get("caloriesIn")),
      proteinG: numOrNull(formData.get("proteinG")),
      sleepHours: numOrNull(formData.get("sleepHours")),
      waterLiters: numOrNull(formData.get("waterLiters")),
    };

    const res = await fetch("/api/fitness", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      setShowForm(false);
      loadEntries();
    }
  }

  const chartData = [...entries]
    .reverse()
    .filter((e) => e.weightKg !== null)
    .map((e) => ({ date: new Date(e.date).toLocaleDateString(undefined, { month: "short", day: "numeric" }), weight: e.weightKg }));

  const muscles = ["All", ...Array.from(new Set(EXERCISES.map((exercise) => exercise.muscle)))];
  const filteredExercises = EXERCISES.filter((exercise) =>
    (muscleFilter === "All" || exercise.muscle === muscleFilter) &&
    exercise.name.toLowerCase().includes(exerciseQuery.toLowerCase()),
  );

  return (
    <motion.div {...pageEnter} className="flex flex-col gap-6 p-5 sm:p-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <IconChip icon={Dumbbell} tint="mint" size={20} />
          <div><h1 className="text-3xl font-bold">Fitness</h1>
          <p className="text-sm text-gray-500">Weight, workouts, calories and sleep, tracked over time.</p>
          </div>
        </div>
        <button
          onClick={() => setShowExercises((v) => !v)}
          className="flex items-center gap-2 rounded-card bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          <Dumbbell size={16} />
          Exercise library
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3"><StatTile tint="mint" icon={<IconChip icon={Activity} tint="mint" size={16} />} label="Workouts logged" value={entries.filter((entry) => entry.workoutDone).length} sublabel="recent entries" /><StatTile tint="yellow" icon={<IconChip icon={Dumbbell} tint="yellow" size={16} />} label="Latest weight" value={entries[0]?.weightKg ? `${entries[0].weightKg} kg` : "--"} sublabel="body check-in" /><StatTile tint="lilac" icon={<IconChip icon={Moon} tint="lilac" size={16} />} label="Latest sleep" value={entries[0]?.sleepHours ? `${entries[0].sleepHours}h` : "--"} sublabel="last logged" /></div>

      {showExercises && (
        <motion.section initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="rounded-card bg-tint-mint p-6 shadow-[0_16px_40px_rgba(86,76,150,0.10)]">
          <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-semibold">Exercise library</h2>
              <p className="text-sm text-gray-500">Choose a movement to add it to your workout log.</p>
            </div>
            <label className="flex items-center gap-2 rounded-card border border-surface-muted px-3 py-2 text-sm">
              <Search size={16} className="text-gray-400" />
              <input value={exerciseQuery} onChange={(event) => setExerciseQuery(event.target.value)} placeholder="Search exercises" className="w-full bg-transparent outline-none sm:w-44" />
            </label>
          </div>
          <FilterPills options={muscles.map((muscle) => ({ value: muscle, label: muscle }))} value={muscleFilter} onChange={setMuscleFilter} />
          <motion.div variants={listContainer} initial="initial" animate="animate" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {filteredExercises.map((exercise) => <motion.button key={exercise.name} variants={listItem} {...cardHover} onClick={() => { setSelectedExercise(exercise); setShowForm(true); }} className="rounded-card border border-surface-muted p-3 text-left hover:border-accent hover:bg-surface-muted">
              <p className="text-sm font-medium">{exercise.name}</p>
              <p className="mt-1 text-xs text-accent">{exercise.muscle} · {exercise.equipment}</p>
              <p className="mt-2 line-clamp-2 text-xs text-gray-500">{exercise.description}</p>
            </motion.button>)}
          </motion.div>
        </motion.section>
      )}

      <AnimatePresence initial={false}>
      {showForm && (
        <motion.form
          {...formSlide}
          action={handleSubmit}
          className="grid grid-cols-2 gap-4 overflow-hidden rounded-card border border-surface-muted bg-surface p-6 md:grid-cols-4"
        >
          <Field label="Date" name="date" type="date" required defaultToday />
          <Field label="Weight (kg)" name="weightKg" type="number" step="0.1" />
          <Field label="Sleep (hrs)" name="sleepHours" type="number" step="0.1" />
          <Field label="Water (L)" name="waterLiters" type="number" step="0.1" />
          <Field label="Calories" name="caloriesIn" type="number" />
          <Field label="Protein (g)" name="proteinG" type="number" />
          <Field label="Exercise" name="workoutType" type="text" placeholder="Push / Pull / Legs" defaultValue={selectedExercise?.name} />
          <label className="flex items-center gap-2 self-end pb-2 text-sm">
            <input type="checkbox" name="workoutDone" className="h-4 w-4" />
            Workout done today
          </label>
          <div className="col-span-full flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => { setShowForm(false); setSelectedExercise(null); }}
              className="rounded-card px-4 py-2 text-sm text-gray-500 hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button type="submit" className="rounded-card bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90">
              Save entry
            </button>
          </div>
        </motion.form>
      )}
      </AnimatePresence>

      {chartData.length > 1 && (
        <Card tint="yellow">
          <h2 className="mb-4 text-sm font-semibold text-gray-500">Weight trend</h2>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={chartData}>
              <XAxis dataKey="date" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} domain={["dataMin - 2", "dataMax + 2"]} />
              <Tooltip />
              <Line type="monotone" dataKey="weight" stroke="var(--accent-color)" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      )}

      <Card tint="mint" padding="compact">
        <div className="border-b border-surface-muted px-6 py-3 text-sm font-semibold text-gray-500">Recent entries</div>
        {loading ? (
          <div className="p-6 text-sm text-gray-500">Loading…</div>
        ) : entries.length === 0 ? (
          <div className="p-6 text-sm text-gray-500">No entries yet — log your first one above.</div>
        ) : (
          <motion.table variants={listContainer} initial="initial" animate="animate" className="w-full text-sm">
            <thead>
              <tr className="text-left text-gray-500">
                <th className="px-6 py-2 font-medium">Date</th>
                <th className="px-6 py-2 font-medium">Weight</th>
                <th className="px-6 py-2 font-medium">Workout</th>
                <th className="px-6 py-2 font-medium">Sleep</th>
                <th className="px-6 py-2 font-medium">Calories</th>
                <th className="px-6 py-2 font-medium">Protein</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <motion.tr key={e.id} variants={listItem} className="border-t border-surface-muted">
                  <td className="px-6 py-2">{new Date(e.date).toLocaleDateString()}</td>
                  <td className="px-6 py-2">{e.weightKg ? `${e.weightKg} kg` : "—"}</td>
                  <td className="px-6 py-2">{e.workoutDone ? e.workoutType || "Done" : "—"}</td>
                  <td className="px-6 py-2">{e.sleepHours ? `${e.sleepHours}h` : "—"}</td>
                  <td className="px-6 py-2">{e.caloriesIn ?? "—"}</td>
                  <td className="px-6 py-2">{e.proteinG ? `${e.proteinG}g` : "—"}</td>
                </motion.tr>
              ))}
            </tbody>
          </motion.table>
        )}
      </Card>
    </motion.div>
  );
}

function numOrNull(v: FormDataEntryValue | null) {
  if (!v || v === "") return null;
  return Number(v);
}

function Field({
  label,
  name,
  type,
  step,
  required,
  placeholder,
  defaultToday,
  defaultValue,
}: {
  label: string;
  name: string;
  type: string;
  step?: string;
  required?: boolean;
  placeholder?: string;
  defaultToday?: boolean;
  defaultValue?: string;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-gray-500">{label}</span>
      <input
        name={name}
        type={type}
        step={step}
        required={required}
        placeholder={placeholder}
        defaultValue={defaultValue ?? (defaultToday ? new Date().toISOString().slice(0, 10) : undefined)}
        className="rounded-card border border-surface-muted bg-transparent px-3 py-2 outline-none focus:border-accent"
      />
    </label>
  );
}
