export const WORKOUT_TYPES = ["Push", "Pull", "Legs", "Upper", "Lower", "Full body", "Cardio", "Other"] as const;
export type WorkoutType = (typeof WORKOUT_TYPES)[number];
