// Budget's add flow (ADR 0019): the number pad's sums, which kind of record each "type" becomes, and what's still
// missing before Save. No @/ imports: check:budget runs it under plain ts-node.

export const OPS = "+−×÷";
export type MoneyKind = "EXPENSE" | "INCOME" | "TRANSFER";
export type AddType = "default" | "upcoming" | "subscription" | "repetitive" | "lent" | "borrowed";

export const ADD_TYPES: { id: AddType; label: string; note: string }[] = [
  { id: "default", label: "Default", note: "Saves to Transactions." },
  { id: "upcoming", label: "Upcoming", note: "Goes to Scheduled as a bill due on the date below. Mark it paid there." },
  { id: "subscription", label: "Subscription", note: "Goes to Subscriptions. It renews on the date below." },
  { id: "repetitive", label: "Repetitive", note: "Saves to Transactions now, marked as repeating." },
  { id: "lent", label: "Lent", note: "Goes to Loans › Owed & lent until it's paid back." },
  { id: "borrowed", label: "Borrowed", note: "Goes to Loans › Owed & lent until you pay it back." },
];

// A transfer is only ever a transaction (now, or marked as repeating).
export const typesFor = (kind: MoneyKind) => (kind === "TRANSFER" ? ADD_TYPES.filter((t) => t.id === "default" || t.id === "repetitive") : ADD_TYPES);

// Some types fix the direction: a bill, a subscription or a loan you gave is money out; a loan you took is money in.
export function kindFor(type: AddType, kind: MoneyKind): MoneyKind {
  if (type === "upcoming" || type === "subscription" || type === "lent") return "EXPENSE";
  if (type === "borrowed") return "INCOME";
  return kind;
}

// The number pad: digits, one point and two decimals per number, and + − × ÷ between numbers (a second operator
// replaces the first). Returns the expression unchanged when the key isn't allowed there.
export function pressKey(expr: string, key: string): string {
  const current = expr.split(/[+−×÷]/).pop() ?? "";
  let next = expr;
  if (key === "back") next = expr.slice(0, -1);
  else if (key === "clear") next = "";
  else if (OPS.includes(key)) {
    if (!expr) return expr;
    next = OPS.includes(expr.slice(-1)) ? expr.slice(0, -1) + key : expr + key;
  } else if (key === ".") {
    if (current.includes(".")) return expr;
    next = expr + (current === "" ? "0." : ".");
  } else if (/^\d$/.test(key)) {
    if (/\.\d\d$/.test(current)) return expr;
    next = current === "0" ? expr.slice(0, -1) + key : expr + key;
  } else return expr;
  return next.length > 24 ? expr : next;
}

// × and ÷ before + and −, rounded to cents. A trailing operator is ignored while it's being typed.
export function evalExpr(expr: string): { value: number } | { error: string } {
  let e = expr;
  while (e && OPS.includes(e.slice(-1))) e = e.slice(0, -1);
  if (!e) return { value: 0 };
  const nums = e.split(/[+−×÷]/).map(Number);
  const ops = e.match(/[+−×÷]/g) ?? [];
  if (nums.some((n) => !Number.isFinite(n))) return { error: "That isn't a number." };
  const terms = [nums[0]];
  const adds: string[] = [];
  for (let i = 0; i < ops.length; i++) {
    const b = nums[i + 1];
    if (ops[i] === "×") terms.push(terms.pop()! * b);
    else if (ops[i] === "÷") {
      if (b === 0) return { error: "Can't divide by 0." };
      terms.push(terms.pop()! / b);
    } else { adds.push(ops[i]); terms.push(b); }
  }
  const total = adds.reduce((sum, op, i) => (op === "+" ? sum + terms[i + 1] : sum - terms[i + 1]), terms[0]);
  return { value: Math.round(total * 100) / 100 };
}
export const amountOf = (expr: string) => { const r = evalExpr(expr); return "value" in r ? r.value : 0; };

// An amount from elsewhere (the receipt scanner, "lunch 12.50"), as something the pad can keep editing.
export const exprFrom = (amount: unknown) => {
  const n = Number(amount);
  return Number.isFinite(n) && n > 0 ? String(Math.round(n * 100) / 100) : "";
};

export type AddDraft = {
  kind: MoneyKind; type: AddType; amount: number; title: string; categoryId: string; person: string;
  accountId: string; accountCurrency: string | null; toAccountId: string;
  goal: { accountId: string | null; categoryId: string | null; currency: string } | null;
};

// What Save still needs, in words ("Still needed: a category, an amount above 0").
export function missing(d: AddDraft): string[] {
  const out: string[] = [];
  if (!(d.amount > 0)) out.push("an amount above 0");
  if (d.goal) {
    if (d.goal.accountId && (!d.accountId || d.accountId === d.goal.accountId || d.accountCurrency !== d.goal.currency)) out.push(`an account in ${d.goal.currency} to move it from`);
    else if (!d.goal.accountId && d.goal.categoryId && !d.accountId) out.push("an account");
    return out;
  }
  if (!d.accountId && d.type !== "lent" && d.type !== "borrowed") out.push("an account");
  if (d.kind === "TRANSFER") {
    if (!d.toAccountId || d.toAccountId === d.accountId) out.push("a different account to move it to");
  } else if (d.type === "lent" || d.type === "borrowed") {
    if (!d.person.trim()) out.push("who it's with");
  } else if (d.type === "upcoming" || d.type === "subscription") {
    if (!d.title.trim() && !d.categoryId) out.push("a title or a category");
  } else if (!d.categoryId) out.push("a category");
  return out;
}

// The budgets an expense counts toward: same currency, and the category is one of the budget's (none = all spending).
export function countsToward(budgets: { name: string; categoryIds: string[]; currency: string }[], categoryId: string, currency: string | null) {
  if (!categoryId || !currency) return [];
  return budgets.filter((b) => b.currency === currency && (b.categoryIds.length === 0 || b.categoryIds.includes(categoryId))).map((b) => b.name);
}
