// The numeric fields of a DEXA report, grouped for the form. Keys match the DexaScan model.
export const DEXA_NUMBER_FIELDS = [
  { key: "heightCm", label: "Height", unit: "cm", group: "Overall" },
  { key: "weightKg", label: "Weight", unit: "kg", group: "Overall" },
  { key: "totalMassKg", label: "Total mass", unit: "kg", group: "Overall" },
  { key: "bodyFatPct", label: "Body fat", unit: "%", group: "Composition" },
  { key: "fatMassKg", label: "Fat mass", unit: "kg", group: "Composition" },
  { key: "leanMassKg", label: "Lean mass", unit: "kg", group: "Composition" },
  { key: "fatMassIndex", label: "Fat mass index (FMI)", unit: "kg/m²", group: "Composition" },
  { key: "fatFreeMassIndex", label: "Fat-free mass index (FFMI)", unit: "kg/m²", group: "Composition" },
  { key: "appendicularLeanMassIndex", label: "Appendicular lean mass index (ALMI)", unit: "kg/m²", group: "Composition" },
  { key: "boneMineralContentKg", label: "Bone mineral content (BMC)", unit: "kg", group: "Bone" },
  { key: "boneMineralDensity", label: "Bone mineral density (BMD)", unit: "g/cm²", group: "Bone" },
  { key: "tScore", label: "T-score", unit: "", group: "Bone" },
  { key: "zScore", label: "Z-score", unit: "", group: "Bone" },
  { key: "visceralFatMassKg", label: "Visceral fat mass", unit: "kg", group: "Fat distribution" },
  { key: "visceralFatAreaCm2", label: "Visceral fat area", unit: "cm²", group: "Fat distribution" },
  { key: "androidFatPct", label: "Android fat", unit: "%", group: "Fat distribution" },
  { key: "gynoidFatPct", label: "Gynoid fat", unit: "%", group: "Fat distribution" },
  { key: "agRatio", label: "Android / gynoid ratio", unit: "", group: "Fat distribution" },
  { key: "trunkFatPct", label: "Trunk fat", unit: "%", group: "By region" },
  { key: "armsFatPct", label: "Arms fat", unit: "%", group: "By region" },
  { key: "legsFatPct", label: "Legs fat", unit: "%", group: "By region" },
  { key: "trunkLeanKg", label: "Trunk lean", unit: "kg", group: "By region" },
  { key: "armsLeanKg", label: "Arms lean", unit: "kg", group: "By region" },
  { key: "legsLeanKg", label: "Legs lean", unit: "kg", group: "By region" },
  { key: "restingMetabolicRateKcal", label: "Resting metabolic rate", unit: "kcal", group: "Metabolism" },
] as const;

export type DexaKey = (typeof DEXA_NUMBER_FIELDS)[number]["key"];

// T and Z scores are the only fields that can be negative.
export const DEXA_SIGNED_FIELDS: readonly string[] = ["tScore", "zScore"];
