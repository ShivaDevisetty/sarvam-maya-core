// Standard OpenGym Exercise Catalog & Routines
// Follows Cashew styling, units in kg, compatible with Next.js & mobile

export interface ExerciseDef {
  id: string;
  name: string;
  muscle: "Chest" | "Back" | "Shoulders" | "Arms" | "Legs" | "Core";
  equipment: "Barbell" | "Dumbbell" | "Cable" | "Machine" | "Bodyweight";
  description: string;
}

export interface RoutineDef {
  id: string;
  name: string;
  split: string;
  description: string;
  exercises: { exerciseId: string; defaultSets: number; defaultReps: number }[];
}

export const EXERCISE_CATALOG: ExerciseDef[] = [
  // Chest
  { id: "bench-press", name: "Barbell Bench Press", muscle: "Chest", equipment: "Barbell", description: "Compound chest press for pectoral mass and pressing strength." },
  { id: "incline-db-press", name: "Incline Dumbbell Press", muscle: "Chest", equipment: "Dumbbell", description: "Upper chest focus with free range of motion." },
  { id: "cable-fly", name: "Cable Chest Fly", muscle: "Chest", equipment: "Cable", description: "Constant tension pectoral fly with peak contraction." },
  { id: "dips", name: "Chest Dips", muscle: "Chest", equipment: "Bodyweight", description: "Forward lean bodyweight pressing for lower chest & triceps." },
  { id: "machine-chest-press", name: "Machine Chest Press", muscle: "Chest", equipment: "Machine", description: "Stabilized chest press for controlled hypertrophy." },

  // Back
  { id: "barbell-row", name: "Barbell Bent-Over Row", muscle: "Back", equipment: "Barbell", description: "Heavy compound row for back thickness, lats, and rhomboids." },
  { id: "pull-ups", name: "Pull-Ups", muscle: "Back", equipment: "Bodyweight", description: "Vertical pulling for lat width and scapular control." },
  { id: "lat-pulldown", name: "Lat Pulldown", muscle: "Back", equipment: "Cable", description: "Seated vertical pull targeting latissimus dorsi." },
  { id: "seated-cable-row", name: "Seated Cable Row", muscle: "Back", equipment: "Cable", description: "Horizontal cable pulling for mid-back and rear delts." },
  { id: "deadlift", name: "Conventional Deadlift", muscle: "Back", equipment: "Barbell", description: "Posterior chain power: erectors, glutes, hamstrings, and traps." },

  // Shoulders
  { id: "ohp", name: "Overhead Press (OHP)", muscle: "Shoulders", equipment: "Barbell", description: "Standing vertical press for anterior and lateral deltoids." },
  { id: "lateral-raise", name: "Dumbbell Lateral Raise", muscle: "Shoulders", equipment: "Dumbbell", description: "Isolation movement for lateral delts and shoulder width." },
  { id: "face-pull", name: "Cable Face Pull", muscle: "Shoulders", equipment: "Cable", description: "Rear delt and rotator cuff health with external rotation." },
  { id: "db-shoulder-press", name: "Dumbbell Shoulder Press", muscle: "Shoulders", equipment: "Dumbbell", description: "Seated overhead press for balanced shoulder development." },

  // Legs
  { id: "barbell-squat", name: "Barbell Back Squat", muscle: "Legs", equipment: "Barbell", description: "Primary quad and hip extensor compound strength builder." },
  { id: "romanian-deadlift", name: "Romanian Deadlift (RDL)", muscle: "Legs", equipment: "Barbell", description: "Hip-hinge targeting hamstrings and gluteus maximus." },
  { id: "leg-press", name: "Leg Press", muscle: "Legs", equipment: "Machine", description: "Heavy quad stimulus with reduced spinal loading." },
  { id: "leg-curl", name: "Hamstring Leg Curl", muscle: "Legs", equipment: "Machine", description: "Knee flexion isolation for hamstring hypertrophy." },
  { id: "calf-raise", name: "Standing Calf Raise", muscle: "Legs", equipment: "Machine", description: "Plantar flexion for gastrocnemius development." },
  { id: "walking-lunges", name: "Dumbbell Walking Lunges", muscle: "Legs", equipment: "Dumbbell", description: "Unilateral leg stability, quads, and glutes." },

  // Arms
  { id: "barbell-curl", name: "Barbell Bicep Curl", muscle: "Arms", equipment: "Barbell", description: "Supinated arm flexion for bicep mass." },
  { id: "hammer-curl", name: "Dumbbell Hammer Curl", muscle: "Arms", equipment: "Dumbbell", description: "Neutral grip targeting brachialis and forearm flexors." },
  { id: "tricep-pushdown", name: "Cable Tricep Pushdown", muscle: "Arms", equipment: "Cable", description: "Tricep lateral and medial head isolation." },
  { id: "skull-crushers", name: "Lying Tricep Extension", muscle: "Arms", equipment: "Barbell", description: "Overhead tricep stretch targeting the long head." },

  // Core
  { id: "hanging-leg-raise", name: "Hanging Leg Raise", muscle: "Core", equipment: "Bodyweight", description: "Lower abdominal compression and hip flexor strength." },
  { id: "ab-wheel", name: "Ab Wheel Rollout", muscle: "Core", equipment: "Bodyweight", description: "Anti-extension core stability and rectus abdominis." },
  { id: "cable-woodchopper", name: "Cable Woodchopper", muscle: "Core", equipment: "Cable", description: "Rotational core strength for internal/external obliques." }
];

export const DEFAULT_ROUTINES: RoutineDef[] = [
  {
    id: "ppl-push",
    name: "Push Day (Hypertrophy)",
    split: "Push",
    description: "Focus on chest, shoulders, and triceps with progressive overload.",
    exercises: [
      { exerciseId: "bench-press", defaultSets: 4, defaultReps: 8 },
      { exerciseId: "incline-db-press", defaultSets: 3, defaultReps: 10 },
      { exerciseId: "ohp", defaultSets: 3, defaultReps: 8 },
      { exerciseId: "lateral-raise", defaultSets: 4, defaultReps: 12 },
      { exerciseId: "tricep-pushdown", defaultSets: 3, defaultReps: 12 }
    ]
  },
  {
    id: "ppl-pull",
    name: "Pull Day (Lats & Posterior)",
    split: "Pull",
    description: "Back thickness, vertical width, rear delts, and bicep volume.",
    exercises: [
      { exerciseId: "deadlift", defaultSets: 3, defaultReps: 5 },
      { exerciseId: "pull-ups", defaultSets: 4, defaultReps: 8 },
      { exerciseId: "barbell-row", defaultSets: 3, defaultReps: 10 },
      { exerciseId: "face-pull", defaultSets: 3, defaultReps: 15 },
      { exerciseId: "barbell-curl", defaultSets: 3, defaultReps: 10 }
    ]
  },
  {
    id: "ppl-legs",
    name: "Leg Day (Quads & Posterior)",
    split: "Legs",
    description: "Heavy squatting, hinge mechanics, and unilateral volume.",
    exercises: [
      { exerciseId: "barbell-squat", defaultSets: 4, defaultReps: 6 },
      { exerciseId: "romanian-deadlift", defaultSets: 3, defaultReps: 8 },
      { exerciseId: "leg-press", defaultSets: 3, defaultReps: 12 },
      { exerciseId: "leg-curl", defaultSets: 3, defaultReps: 12 },
      { exerciseId: "calf-raise", defaultSets: 4, defaultReps: 15 }
    ]
  },
  {
    id: "upper-power",
    name: "Upper Body Power",
    split: "Upper",
    description: "Heavy compound upper body pressing and pulling.",
    exercises: [
      { exerciseId: "bench-press", defaultSets: 5, defaultReps: 5 },
      { exerciseId: "barbell-row", defaultSets: 5, defaultReps: 5 },
      { exerciseId: "ohp", defaultSets: 3, defaultReps: 8 },
      { exerciseId: "pull-ups", defaultSets: 3, defaultReps: 8 }
    ]
  },
  {
    id: "fullbody-5x5",
    name: "Full Body 5x5 Strength",
    split: "Full Body",
    description: "Classic foundational barbell strength progression.",
    exercises: [
      { exerciseId: "barbell-squat", defaultSets: 5, defaultReps: 5 },
      { exerciseId: "bench-press", defaultSets: 5, defaultReps: 5 },
      { exerciseId: "barbell-row", defaultSets: 5, defaultReps: 5 }
    ]
  }
];

export function calcOneRepMax(weightKg: number, reps: number): number {
  if (reps <= 1) return weightKg;
  // Epley formula: 1RM = Weight * (1 + Reps/30)
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}
