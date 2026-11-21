// Clinical Reference Ranges for Blood Reports (Sarvix M3 compliant)
// Provides standard evidence-based thresholds and status evaluation for blood biomarkers.

export type BiomarkerStatus = "optimal" | "borderline" | "out_of_range";

export interface BiomarkerRange {
  id: string;
  name: string;
  unit: string;
  category: "Glycemic" | "Lipids" | "Vitamins" | "Hormones";
  referenceRangeText: string;
  evaluate: (value: number, sex?: "male" | "female") => {
    status: BiomarkerStatus;
    badgeLabel: "Optimal" | "Borderline" | "Out of Range";
    note: string;
  };
}

export const BIOMARKER_RANGES: Record<string, BiomarkerRange> = {
  vitamin_d: {
    id: "vitamin_d",
    name: "Vitamin D (25-OH)",
    unit: "ng/mL",
    category: "Vitamins",
    referenceRangeText: "30 - 100 ng/mL",
    evaluate: (val: number) => {
      if (val >= 30 && val <= 100) {
        return { status: "optimal", badgeLabel: "Optimal", note: "Healthy bone & immune function" };
      }
      if (val >= 20 && val < 30) {
        return { status: "borderline", badgeLabel: "Borderline", note: "Insufficient (20 - 29 ng/mL)" };
      }
      return { status: "out_of_range", badgeLabel: "Out of Range", note: val < 20 ? "Deficient (< 20 ng/mL)" : "Excess (> 100 ng/mL)" };
    },
  },
  hba1c: {
    id: "hba1c",
    name: "HbA1c",
    unit: "%",
    category: "Glycemic",
    referenceRangeText: "< 5.7%",
    evaluate: (val: number) => {
      if (val < 5.7) {
        return { status: "optimal", badgeLabel: "Optimal", note: "Normal glucose metabolism" };
      }
      if (val >= 5.7 && val <= 6.4) {
        return { status: "borderline", badgeLabel: "Borderline", note: "Prediabetes range (5.7 - 6.4%)" };
      }
      return { status: "out_of_range", badgeLabel: "Out of Range", note: "Elevated / Diabetes range (≥ 6.5%)" };
    },
  },
  fasting_glucose: {
    id: "fasting_glucose",
    name: "Fasting Glucose",
    unit: "mg/dL",
    category: "Glycemic",
    referenceRangeText: "70 - 99 mg/dL",
    evaluate: (val: number) => {
      if (val >= 70 && val <= 99) {
        return { status: "optimal", badgeLabel: "Optimal", note: "Normal fasting level" };
      }
      if (val >= 100 && val <= 125) {
        return { status: "borderline", badgeLabel: "Borderline", note: "Impaired fasting glucose (100 - 125 mg/dL)" };
      }
      return { status: "out_of_range", badgeLabel: "Out of Range", note: val < 70 ? "Hypoglycemia (< 70 mg/dL)" : "Hyperglycemia (≥ 126 mg/dL)" };
    },
  },
  total_cholesterol: {
    id: "total_cholesterol",
    name: "Total Cholesterol",
    unit: "mg/dL",
    category: "Lipids",
    referenceRangeText: "< 200 mg/dL",
    evaluate: (val: number) => {
      if (val < 200) {
        return { status: "optimal", badgeLabel: "Optimal", note: "Desirable (< 200 mg/dL)" };
      }
      if (val >= 200 && val <= 239) {
        return { status: "borderline", badgeLabel: "Borderline", note: "Borderline high (200 - 239 mg/dL)" };
      }
      return { status: "out_of_range", badgeLabel: "Out of Range", note: "High cardiovascular risk (≥ 240 mg/dL)" };
    },
  },
  ldl_cholesterol: {
    id: "ldl_cholesterol",
    name: "LDL Cholesterol",
    unit: "mg/dL",
    category: "Lipids",
    referenceRangeText: "< 100 mg/dL",
    evaluate: (val: number) => {
      if (val < 100) {
        return { status: "optimal", badgeLabel: "Optimal", note: "Optimal atherogenic risk" };
      }
      if (val >= 100 && val <= 159) {
        return { status: "borderline", badgeLabel: "Borderline", note: "Near optimal to borderline (100 - 159 mg/dL)" };
      }
      return { status: "out_of_range", badgeLabel: "Out of Range", note: "High atherogenic risk (≥ 160 mg/dL)" };
    },
  },
  hdl_cholesterol: {
    id: "hdl_cholesterol",
    name: "HDL Cholesterol",
    unit: "mg/dL",
    category: "Lipids",
    referenceRangeText: "≥ 60 mg/dL",
    evaluate: (val: number, sex = "male") => {
      if (val >= 60) {
        return { status: "optimal", badgeLabel: "Optimal", note: "Cardioprotective high HDL" };
      }
      const lowThreshold = sex === "female" ? 50 : 40;
      if (val >= lowThreshold) {
        return { status: "borderline", badgeLabel: "Borderline", note: `Acceptable (${lowThreshold} - 59 mg/dL)` };
      }
      return { status: "out_of_range", badgeLabel: "Out of Range", note: `Major risk factor (< ${lowThreshold} mg/dL)` };
    },
  },
  triglycerides: {
    id: "triglycerides",
    name: "Triglycerides",
    unit: "mg/dL",
    category: "Lipids",
    referenceRangeText: "< 150 mg/dL",
    evaluate: (val: number) => {
      if (val < 150) {
        return { status: "optimal", badgeLabel: "Optimal", note: "Normal fasting level" };
      }
      if (val >= 150 && val <= 199) {
        return { status: "borderline", badgeLabel: "Borderline", note: "Borderline high (150 - 199 mg/dL)" };
      }
      return { status: "out_of_range", badgeLabel: "Out of Range", note: "High triglyceride load (≥ 200 mg/dL)" };
    },
  },
  testosterone: {
    id: "testosterone",
    name: "Total Testosterone",
    unit: "ng/dL",
    category: "Hormones",
    referenceRangeText: "300 - 1000 ng/dL (M)",
    evaluate: (val: number, sex = "male") => {
      if (sex === "female") {
        if (val >= 15 && val <= 70) {
          return { status: "optimal", badgeLabel: "Optimal", note: "Normal female range (15 - 70 ng/dL)" };
        }
        return { status: "out_of_range", badgeLabel: "Out of Range", note: val < 15 ? "Low female androgen" : "Elevated female androgen" };
      }
      // Male standard
      if (val >= 300 && val <= 1000) {
        return { status: "optimal", badgeLabel: "Optimal", note: "Normal male androgen range (300 - 1000 ng/dL)" };
      }
      if (val >= 250 && val < 300) {
        return { status: "borderline", badgeLabel: "Borderline", note: "Borderline low androgen (250 - 299 ng/dL)" };
      }
      return { status: "out_of_range", badgeLabel: "Out of Range", note: val < 250 ? "Hypogonadism / low T (< 250 ng/dL)" : "Elevated supra-physiological" };
    },
  },
};

/**
 * Returns Sarvix M3 pill styling tokens corresponding to biomarker status.
 * Never hardcodes arbitrary colors; uses semantic design tokens.
 */
export function getBiomarkerBadgeTokens(status: BiomarkerStatus): {
  badgeClass: string;
  dotClass: string;
} {
  switch (status) {
    case "optimal":
      return {
        badgeClass: "bg-container text-on-container border border-outline/20",
        dotClass: "bg-accent",
      };
    case "borderline":
      return {
        badgeClass: "bg-tint-yellow text-fg border border-amber-300/40",
        dotClass: "bg-amber-500",
      };
    case "out_of_range":
      return {
        badgeClass: "bg-expense/10 text-expense border border-expense/20",
        dotClass: "bg-expense",
      };
  }
}

