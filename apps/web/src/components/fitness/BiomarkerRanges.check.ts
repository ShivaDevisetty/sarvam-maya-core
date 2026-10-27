import assert from "node:assert/strict";
import { BIOMARKER_RANGES, getBiomarkerBadgeTokens } from "./BiomarkerRanges";

// Test 1: Vitamin D (optimal vs deficient)
const vitDOpt = BIOMARKER_RANGES.vitamin_d.evaluate(45);
assert.equal(vitDOpt.status, "optimal");
assert.equal(vitDOpt.badgeLabel, "Optimal");

const vitDDef = BIOMARKER_RANGES.vitamin_d.evaluate(15);
assert.equal(vitDDef.status, "out_of_range");
assert.equal(vitDDef.badgeLabel, "Out of Range");

// Test 2: HbA1c (normal vs prediabetes vs diabetes)
const a1cNormal = BIOMARKER_RANGES.hba1c.evaluate(5.2);
assert.equal(a1cNormal.status, "optimal");

const a1cPre = BIOMARKER_RANGES.hba1c.evaluate(5.9);
assert.equal(a1cPre.status, "borderline");
assert.equal(a1cPre.badgeLabel, "Borderline");

const a1cHigh = BIOMARKER_RANGES.hba1c.evaluate(6.8);
assert.equal(a1cHigh.status, "out_of_range");

// Test 3: Fasting Glucose
const glucoseOpt = BIOMARKER_RANGES.fasting_glucose.evaluate(85);
assert.equal(glucoseOpt.status, "optimal");

// Test 4: Tokens mapping
const optTokens = getBiomarkerBadgeTokens("optimal");
assert(optTokens.badgeClass.includes("bg-container"));

const outTokens = getBiomarkerBadgeTokens("out_of_range");
assert(outTokens.badgeClass.includes("text-expense"));

console.log("All BiomarkerRanges tests passed!");

