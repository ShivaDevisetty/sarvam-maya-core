import assert from "assert";
import { parseExpenseInput } from "./inAppParser";

console.log("Running inAppParser checks...");

// Test 1: "Spent $14 at Chipotle for lunch"
const t1 = parseExpenseInput("Spent $14 at Chipotle for lunch");
assert.strictEqual(t1.type, "EXPENSE");
if (t1.type === "EXPENSE") {
  assert.strictEqual(t1.amount, 14);
  assert.strictEqual(t1.category, "Food & Dining");
  assert.strictEqual(t1.merchant, "Chipotle");
  assert.strictEqual(t1.dateLabel, "Today");
}

// Test 2: "$45 at Trader Joe's yesterday"
const t2 = parseExpenseInput("$45 at Trader Joe's yesterday");
assert.strictEqual(t2.type, "EXPENSE");
if (t2.type === "EXPENSE") {
  assert.strictEqual(t2.amount, 45);
  assert.strictEqual(t2.category, "Groceries");
  assert.strictEqual(t2.merchant, "Trader Joe's");
  assert.strictEqual(t2.dateLabel, "Yesterday");
}

// Test 3: "Uber ride $23.50"
const t3 = parseExpenseInput("Uber ride $23.50");
assert.strictEqual(t3.type, "EXPENSE");
if (t3.type === "EXPENSE") {
  assert.strictEqual(t3.amount, 23.5);
  assert.strictEqual(t3.category, "Transportation");
  assert.ok(t3.merchant.includes("Uber"));
}

// Test 4: "convert 100 EUR to USD"
const t4 = parseExpenseInput("convert 100 EUR to USD");
assert.strictEqual(t4.type, "CURRENCY_CONVERT");
if (t4.type === "CURRENCY_CONVERT") {
  assert.strictEqual(t4.amount, 100);
  assert.strictEqual(t4.from, "EUR");
  assert.strictEqual(t4.to, "USD");
}

// Test 5: "convert $50 to INR"
const t5 = parseExpenseInput("convert $50 to INR");
assert.strictEqual(t5.type, "CURRENCY_CONVERT");
if (t5.type === "CURRENCY_CONVERT") {
  assert.strictEqual(t5.amount, 50);
  assert.strictEqual(t5.from, "USD");
  assert.strictEqual(t5.to, "INR");
}

// Test 6: "Netflix subscription $15.99"
const t6 = parseExpenseInput("Netflix subscription $15.99");
assert.strictEqual(t6.type, "EXPENSE");
if (t6.type === "EXPENSE") {
  assert.strictEqual(t6.amount, 15.99);
  assert.strictEqual(t6.category, "Entertainment");
  assert.ok(t6.merchant.includes("Netflix"));
}

// Test 7: "Electricity bill $85"
const t7 = parseExpenseInput("Electricity bill $85");
assert.strictEqual(t7.type, "EXPENSE");
if (t7.type === "EXPENSE") {
  assert.strictEqual(t7.amount, 85);
  assert.strictEqual(t7.category, "Utilities");
}

console.log("All inAppParser checks passed!");

