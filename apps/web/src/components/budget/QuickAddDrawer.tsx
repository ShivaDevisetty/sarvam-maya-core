"use client";

import { useEffect, useRef, useState } from "react";
import { expensesApi, loadImportSettings, formatMoney, type Currency } from "@/lib/expensesClient";
import type { AccountDto, BudgetDto, CategoryDto, GoalDto } from "@/lib/expensesTypes";
import { Sheet, SheetCloseButton } from "@/components/ui/Sheet";
import { Chip } from "@/components/expenses/Chip";
import { ReceiptScannerModal } from "@/components/expenses/ReceiptScannerModal";
import { parseExpenseInput } from "@/lib/inAppParser";
import { matchCategoryRule } from "@/lib/categoryRules";
import { regionFor } from "@/lib/regionalPresets";
import { BrandAutocompleteInput } from "@/components/ui/BrandAutocompleteInput";
import { MerchantAvatar } from "@/components/ui/MerchantAvatar";
import { ADD_TYPES, OPS, amountOf, countsToward, evalExpr, exprFrom, kindFor, missing, pressKey, typesFor, type AddType, type MoneyKind } from "@/lib/quickAddCore";
import { showWhereItWent } from "@/lib/flight";

// Budget's add flow in Sarvix's shape (ADR 0019): the + opens it full height on phones and as a large card on wider
// screens. A header card tinted in the category's colour shows what's being added; four steps (Title, Category,
// Amount on a calculator pad, Details) can be visited in any order. The type picks where it's saved: a transaction (now
// or marked as repeating), a scheduled bill, a subscription, or money lent or borrowed. A goal adds funds the way the
// goal is linked (its account: a transfer in; its category: a transaction there; neither: its saved amount goes up).
export type Kind = "EXPENSE" | "INCOME" | "TRANSFER" | "GOAL" | "OWED";
const STEPS = ["Title", "Category", "Amount", "Details"] as const;
const FREQUENCIES = [["WEEK", "Every week"], ["MONTH", "Every month"], ["QUARTER", "Every quarter"], ["YEAR", "Every year"]] as const;
const CYCLES = [["weekly", "Weekly"], ["monthly", "Monthly"], ["quarterly", "Quarterly"], ["yearly", "Yearly"]] as const;
const PAD = ["1", "2", "3", "÷", "4", "5", "6", "×", "7", "8", "9", "−", ".", "0", "back", "+"];
const PAD_NAMES: Record<string, string> = { back: "Delete", "÷": "Divide", "×": "Multiply", "−": "Minus", "+": "Plus", ".": "Point" };
const KEYS: Record<string, string> = { "/": "÷", "*": "×", x: "×", X: "×", "-": "−", "+": "+", ",": ".", ".": ".", Backspace: "back", Delete: "clear" };
const todayKey = () => new Date().toLocaleDateString("en-CA");

// startKind / startGoalId: open on a kind (a goal's "+ Add funds" opens on its amount with that goal chosen).
export function QuickAddDrawer({ accounts, categories, country = null, currency, onClose, onSaved, startKind = "EXPENSE", startGoalId = "" }: {
  accounts: AccountDto[]; categories: CategoryDto[]; country?: string | null; currency: Currency; onClose: () => void; onSaved: (month?: string, currency?: Currency) => void; startKind?: Kind; startGoalId?: string;
}) {
  const open = accounts.filter((a) => !a.archived);
  const [kind, setKind] = useState<MoneyKind>(startKind === "INCOME" || startKind === "TRANSFER" ? startKind : "EXPENSE");
  const [type, setType] = useState<AddType>(startKind === "OWED" ? "lent" : "default");
  const [step, setStep] = useState(startKind === "GOAL" ? 2 : 0);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [merchant, setMerchant] = useState("");
  const [merchantDomain, setMerchantDomain] = useState("");
  const [tags, setTags] = useState("");
  const [ends, setEnds] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [expr, setExpr] = useState("");
  const [accountId, setAccountId] = useState(open.find((a) => a.currency === currency)?.id ?? open[0]?.id ?? "");
  const [toAccountId, setToAccountId] = useState("");
  const [date, setDate] = useState(todayKey());
  const [frequency, setFrequency] = useState<string>("MONTH");
  const [cycle, setCycle] = useState<string>("monthly");
  const [person, setPerson] = useState("");
  const [owedCurrency, setOwedCurrency] = useState<string>(currency === "INR" ? "INR" : "USD");
  const [goals, setGoals] = useState<GoalDto[]>([]);
  const [goalId, setGoalId] = useState(startGoalId);
  const [budgets, setBudgets] = useState<BudgetDto[]>([]);
  const [typed, setTyped] = useState("");
  const [typedNote, setTypedNote] = useState("");
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void loadImportSettings(); // this account's merchant rules, for the category picked from the merchant
    expensesApi.goals().then(({ data }) => setGoals(data ?? []));
    expensesApi.budgets(todayKey()).then(({ data }) => setBudgets(data ?? []));
  }, []);

  const account = open.find((a) => a.id === accountId);
  const toAccount = open.find((a) => a.id === toAccountId);
  const category = categories.find((c) => c.id === categoryId);
  const goal = kind === "EXPENSE" && type === "default" ? goals.find((g) => g.id === goalId) : undefined;
  const goalCategory = goal?.categoryId ? categories.find((c) => c.id === goal.categoryId) : undefined;
  const transfer = kind === "TRANSFER";
  const owed = type === "lent" || type === "borrowed";
  const amount = amountOf(expr);
  const calc = evalExpr(expr);
  const shownCurrency = owed ? owedCurrency : goal?.currency ?? account?.currency ?? currency;
  const choices = categories.filter((c) => (kind === "INCOME" ? c.isIncome : !c.isIncome));
  const toChoices = open.filter((a) => a.id !== accountId && a.currency === account?.currency);
  // Accounts a goal's transfer can come from: the goal's currency, not the goal's own account.
  const fromChoices = goal?.accountId ? open.filter((a) => a.currency === goal.currency && a.id !== goal.accountId) : open;
  const still = missing({ kind, type, amount, title, categoryId, person, accountId, accountCurrency: account?.currency ?? null, toAccountId, goal: goal ? { accountId: goal.accountId, categoryId: goal.categoryId, currency: goal.currency } : null });
  const done = [title.trim().length > 0, transfer ? Boolean(toAccount) : Boolean(category || goal), amount > 0, still.length === 0];
  const towards = kind === "EXPENSE" && !owed && type !== "upcoming" && type !== "subscription" ? countsToward(budgets, goalCategory?.id ?? categoryId, account?.currency ?? null) : [];

  function go(next: number) {
    setStep(Math.max(0, Math.min(3, next)));
    bodyRef.current?.scrollTo({ top: 0 });
    panelRef.current?.scrollTo({ top: 0 });
  }
  // A type that doesn't fit the new kind (a transfer can't be a bill; money in can't be a loan you gave) goes back to
  // Default, and so does a category of the other direction.
  function pickKind(next: MoneyKind, forType: AddType = type) {
    setKind(next);
    if (category && category.isIncome !== (next === "INCOME")) setCategoryId("");
    setType(typesFor(next).some((t) => t.id === forType) && kindFor(forType, next) === next ? forType : "default");
    setError("");
  }
  const pickType = (next: AddType) => pickKind(kindFor(next, kind), next);
  function pickAccount(id: string) {
    setAccountId(id);
    if (toAccountId === id) setToAccountId("");
  }

  // The pad also takes the keyboard on the Amount step (outside text fields).
  useEffect(() => {
    if (step !== 2 || scanning) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = /^\d$/.test(e.key) ? e.key : KEYS[e.key];
      if (key) { e.preventDefault(); setExpr((x) => pressKey(x, key)); }
      else if (e.key === "Enter" && target.tagName !== "BUTTON") { e.preventDefault(); go(3); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, scanning]);

  // "lunch 12.50 yesterday": the amount, what it was, the day and a matching category, filled in for a check.
  function fillFromText() {
    const parsed = parseExpenseInput(typed);
    if (parsed.type !== "EXPENSE" || !parsed.amount) return setTypedNote("Type an expense with an amount, like “lunch 12.50 yesterday”.");
    pickKind("EXPENSE");
    setType("default");
    setExpr(exprFrom(parsed.amount));
    if (parsed.merchant || parsed.description) setTitle(parsed.merchant || parsed.description);
    if (parsed.dateYmd) setDate(parsed.dateYmd);
    const spending = categories.filter((c) => !c.isIncome);
    const match = spending.find((c) => c.name.toLowerCase() === parsed.category.toLowerCase()) ?? spending.find((c) => parsed.category.toLowerCase().includes(c.name.toLowerCase()));
    if (match) setCategoryId(match.id);
    setTypedNote(match ? "Filled in. Check the details and save." : "Filled in. Pick a category, then save.");
    go(match ? 3 : 1);
  }

  async function post(url: string, body: unknown): Promise<{ error?: string }> {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    return res?.ok ? {} : { error: (await res?.json().catch(() => null))?.error ?? "Couldn't save that. Check your connection and try again." };
  }
  const transaction = (body: Record<string, unknown>) =>
    expensesApi.createTransaction({ merchant: merchant.trim() || null, tags: tags.split(",").map((t) => t.trim()).filter(Boolean), notes: notes.trim() || null, isRecurring: type === "repetitive", frequency: type === "repetitive" ? frequency : null, recurringEnds: type === "repetitive" ? ends || null : null, date, ...body });

  async function save() {
    if (still.length) return setError(`Still needed: ${still.join(", ")}.`);
    setSaving(true);
    setError("");
    const name = title.trim() || category?.name || "";
    let result: { error?: string } = {};
    if (goal) {
      if (goal.accountId) result = await transaction({ type: "TRANSFER", description: name || `Goal: ${goal.name}`, amount, currency: goal.currency, accountId, toAccountId: goal.accountId });
      else if (goal.categoryId) result = await transaction({ type: goalCategory?.isIncome ? "INCOME" : "EXPENSE", description: name || `Goal: ${goal.name}`, amount, currency: goal.currency, accountId, categoryId: goal.categoryId });
      else result = await expensesApi.saveGoal({ id: goal.id, name: goal.name, targetAmount: Number(goal.targetAmount), startAmount: Number(goal.startAmount) + amount, currency: goal.currency, targetDate: goal.targetDate, accountId: null, categoryId: null });
    } else if (transfer) {
      result = await transaction({ type: "TRANSFER", description: title.trim() || "Transfer", amount, currency: account?.currency, accountId, toAccountId });
    } else if (type === "upcoming") {
      result = await post("/api/budget/scheduled", { name, amount, currency: account?.currency ?? currency, dueDate: date, recurring: "false", paid: "false", shared: "false" });
    } else if (type === "subscription") {
      result = await post("/api/budget/subscriptions", { name, amount, currency: account?.currency ?? currency, billingCycle: cycle, nextRenewal: date, active: "true", notes: notes.trim() || null });
    } else if (owed) {
      result = await post("/api/banking/cashflow", { direction: type === "lent" ? "RECEIVABLE" : "PAYABLE", person: person.trim(), amount, currency: owedCurrency, description: name || null });
    } else {
      result = await transaction({ type: kind, description: name || (kind === "INCOME" ? "Income" : "Expense"), amount, currency: account?.currency, accountId, categoryId });
    }
    setSaving(false);
    if (result.error) return setError(result.error);
    showWhereItWent(document.activeElement, "/budget"); // confirmed saved: show it landing in Cashflow (P06)
    onSaved(date.slice(0, 7), goal?.currency ?? (owed ? owedCurrency : account?.currency ?? currency));
    onClose();
  }

  // The scanner is its own full-screen layer: while it's open the drawer steps aside (its fields stay filled), so the
  // two never stack.
  if (scanning) {
    return (
      <ReceiptScannerModal categories={categories} onClose={() => setScanning(false)}
        onApply={(p) => {
          pickKind("EXPENSE");
          setExpr(exprFrom(p.amount));
          if (p.date) setDate(p.date);
          if (p.merchant) {
            setTitle(p.merchant);
            setMerchant(p.merchant);
            setMerchantDomain("");
          }
          if (p.categoryId) setCategoryId(p.categoryId);
          setScanning(false);
          go(3);
        }} />
    );
  }

  const field = "h-12 w-full rounded-2xl bg-surface-muted px-3.5 text-base text-fg outline-none focus:ring-2 focus:ring-accent";
  const label = "flex flex-col gap-1.5 text-[13px] text-muted";
  const chip = (on: boolean) => `hit h-10 shrink-0 rounded-full border px-4 text-sm font-semibold ${on ? "border-transparent bg-container text-on-container" : "border-line text-fg hover:bg-surface-muted"}`;
  const kindLabel = { EXPENSE: "Expense", INCOME: "Income", TRANSFER: "Transfer" }[kind];
  const typeInfo = ADD_TYPES.find((t) => t.id === type)!;
  const headerColor = goal ? goal.color : transfer ? toAccount?.color : category?.color;
  const dateLabel = type === "upcoming" ? "Due on" : type === "subscription" ? "Renews on" : "Date";
  const saveLabel = goal ? "Add to goal" : transfer ? "Save transfer" : type === "upcoming" ? "Schedule bill" : type === "subscription" ? "Save subscription" : owed ? `Save ${type === "lent" ? "loan given" : "loan taken"}` : `Save ${kindLabel.toLowerCase()}`;
  const summary: [string, string, number][] = [
    ["Title", title.trim() || "—", 0],
    [transfer ? "To" : "Category", transfer ? toAccount?.name ?? "—" : goal ? `Goal: ${goal.name}` : category?.name ?? "—", 1],
    ["Amount", formatMoney(amount, shownCurrency), 2],
    [transfer ? "From" : "Account", owed ? "—" : account?.name ?? "—", 2],
    ["Type", typeInfo.label, 3],
    [dateLabel, owed ? "—" : date, 3],
  ];

  const kindSwitch = (
    <div className="grid grid-cols-3 gap-1 rounded-full bg-surface-muted p-1" role="group" aria-label="Kind">
      {(["EXPENSE", "INCOME", "TRANSFER"] as const).map((k) => (
        <button key={k} type="button" aria-pressed={kind === k} onClick={() => pickKind(k)}
          className={`hit h-10 rounded-full text-sm font-semibold ${kind === k ? "bg-container text-on-container" : "text-fg"}`}>
          {k === "EXPENSE" ? <span aria-hidden className="text-expense">▼ </span> : k === "INCOME" ? <span aria-hidden className="text-income">▲ </span> : <span aria-hidden>⇄ </span>}{{ EXPENSE: "Expense", INCOME: "Income", TRANSFER: "Transfer" }[k]}
        </button>
      ))}
    </div>
  );

  return (
    <Sheet label="Add transaction" onClose={onClose} wide dirty={!saving && Boolean(expr || title.trim() || notes.trim() || merchant.trim() || tags.trim() || person.trim() || typed.trim())}>
      <div className="flex items-center gap-2 px-4 pb-2 pt-1 sm:pt-5 md:px-7">
        <h2 className="text-2xl font-extrabold md:text-[28px]">Add transaction</h2>
        <SheetCloseButton className="hit ms-auto grid h-11 w-11 place-items-center rounded-full hover:bg-surface-muted" />
      </div>

      <div ref={bodyRef} className="flex min-h-0 flex-1 flex-col overflow-y-auto [background:inherit] overscroll-contain md:grid md:grid-cols-[340px_1fr] md:overflow-hidden">
        {/* Kind, the tinted header card, type-it, and (wider screens) a summary of every step */}
        <div className="flex flex-col gap-3 px-4 md:overflow-y-auto md:border-e md:border-line md:px-7 md:pb-6">
          <div className={step >= 2 ? "hidden md:block" : ""}>{kindSwitch}</div>
          <div className={`flex items-center gap-4 rounded-card p-3 md:p-4 ${headerColor ? "cat-band" : "bg-surface-muted"}`} style={headerColor ? ({ "--cat": headerColor } as React.CSSProperties) : undefined}>
            <button type="button" onClick={() => go(1)} aria-label={transfer ? "Change where it goes" : "Change category"} className="hit shrink-0 rounded-2xl">
              {goal ? <Chip icon={goal.icon} color={goal.color} size={64} />
                : transfer && toAccount ? <Chip icon={toAccount.icon} color={toAccount.color} logoUrl={toAccount.logoUrl} size={64} />
                : category ? <Chip icon={category.icon} color={category.color} size={64} />
                : <span className="grid h-16 w-16 place-items-center rounded-2xl border-2 border-dashed border-line text-2xl text-muted">?</span>}
            </button>
            <button type="button" onClick={() => go(2)} aria-label="Change amount" className="hit min-w-0 flex-1 text-end">
              <span className="block truncate text-xs font-semibold">{kindLabel} · {typeInfo.label}{account && !owed ? ` · ${account.name}` : ""}</span>
              <span className="block truncate text-[30px] font-extrabold leading-tight tabular-nums md:text-[34px]">{formatMoney(amount, shownCurrency)}</span>
              <span className="block truncate text-sm font-semibold">
                {goal ? `Goal: ${goal.name}` : transfer ? (toAccount ? `→ ${toAccount.name}` : "Pick where it goes") : category?.name ?? "Pick a category"}
              </span>
            </button>
          </div>

          {kind === "EXPENSE" && (
            <div className={step === 0 ? "flex flex-col gap-1" : "hidden flex-col gap-1 md:flex"}>
              <div className="flex gap-2">
                <label className="sr-only" htmlFor="quick-type">Type it, like lunch 12.50 yesterday</label>
                <input id="quick-type" value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); fillFromText(); } }}
                  placeholder="lunch 12.50 yesterday" autoComplete="off" className={`${field} min-w-0 md:text-sm`} />
                <button type="button" onClick={fillFromText} disabled={!typed.trim()} className="hit h-12 shrink-0 rounded-2xl bg-surface-muted px-4 text-sm font-bold text-fg hover:bg-container disabled:text-muted">Fill</button>
                <button type="button" onClick={() => setScanning(true)} className="hit h-12 shrink-0 rounded-2xl bg-surface-muted px-3.5 text-sm font-bold text-fg hover:bg-container">Scan</button>
              </div>
              {typedNote && <p role="status" className="text-[13px] text-muted">{typedNote}</p>}
            </div>
          )}

          <div className="hidden flex-col md:flex">
            <p className="mb-1 mt-2 text-[13px] font-semibold text-muted">So far (click to change)</p>
            {summary.map(([k, v, s]) => (
              <button key={k} type="button" onClick={() => go(s)} className="hit flex items-center justify-between gap-3 rounded-xl px-2 py-2 text-start text-sm hover:bg-surface-muted">
                <span className="shrink-0 text-muted">{k}</span><span className="truncate font-semibold" title={v}>{v}</span>
              </button>
            ))}
          </div>
        </div>

        {/* The steps, the current one, and the buttons */}
        <div className="flex min-h-0 flex-col [background:inherit] md:overflow-hidden">
          <ol aria-label="Steps" className="sticky top-0 z-10 grid grid-cols-4 gap-1 px-4 pb-2 pt-3 [background:inherit] md:static md:px-7 md:pt-0">
            {STEPS.map((name, i) => (
              <li key={name}>
                <button type="button" onClick={() => go(i)} aria-current={step === i ? "step" : undefined}
                  className={`hit flex w-full flex-col items-center gap-0.5 rounded-2xl py-1.5 text-xs font-semibold md:gap-1 md:py-2 ${step === i ? "bg-container text-on-container" : "text-muted hover:bg-surface-muted"}`}>
                  <span className={`grid h-6 w-6 place-items-center rounded-full text-xs md:h-7 md:w-7 ${done[i] ? "bg-accent text-on-accent" : step === i ? "bg-surface text-fg" : "border border-line"}`}>{done[i] ? "✓" : i + 1}</span>
                  {i === 1 && transfer ? "To" : name}
                </button>
              </li>
            ))}
          </ol>

          <div ref={panelRef} className="flex-1 px-4 pb-4 md:overflow-y-auto md:px-7">
            {step === 0 && (
              <div className="flex flex-col gap-3 pt-2">
                <label className={label}>{transfer ? "What's it for? (optional)" : "What was it? (optional)"}
                  <input autoFocus value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); go(1); } }}
                    placeholder={transfer ? "Savings top-up" : "Lunch at Saravana Bhavan"} autoComplete="off" list={type === "upcoming" ? "qa-bill-names" : undefined} className={`${field} h-14 text-lg`} />
                  {type === "upcoming" && <datalist id="qa-bill-names">{regionFor(account?.currency ?? currency, country).bills.map((name) => <option key={name} value={name} />)}</datalist>}
                </label>
                <p className="text-[13px] text-muted">Left empty, it takes the category's name. Press Enter for the next step.</p>
                {!transfer && (
                  <label className={`${label} mt-2`}>Where? (optional)
                    <span className="flex items-center gap-3">
                      {merchant && <MerchantAvatar name={merchant} domain={merchantDomain || undefined} size={44} />}
                      <BrandAutocompleteInput id="qa-merchant" value={merchant} placeholder="Swiggy, Amazon, Shell…" className={`${field} w-full`}
                        onChange={(v) => {
                          setMerchant(v.slice(0, 80)); // the transaction's merchant limit (lib/expensesTypes.ts)
                          setMerchantDomain("");
                          if (!categoryId) {
                            const m = matchCategoryRule(v, choices);
                            if (m) setCategoryId(m.categoryId);
                          }
                        }}
                        onPick={(b) => {
                          setMerchant(b.name);
                          setMerchantDomain(b.domain);
                          // The merchant rules (lib/categoryRules.ts) pick a category when none is chosen yet.
                          if (!categoryId) { const m = matchCategoryRule(b.name, choices); if (m) setCategoryId(m.categoryId); }
                        }} />
                    </span>
                  </label>
                )}
                {!transfer && merchant && category && <p className="text-[13px] text-muted">Category picked from the merchant: <b className="font-semibold text-fg">{category.name}</b>. Change it in the next step.</p>}
              </div>
            )}

            {step === 1 && (
              <div className="flex flex-col gap-4 pt-2">
                {!transfer && (
                  <div className="grid grid-cols-2 gap-2" role="group" aria-label="Spending or income">
                    {(["EXPENSE", "INCOME"] as const).map((k) => (
                      <button key={k} type="button" aria-pressed={kind === k} onClick={() => pickKind(k)} disabled={kindFor(type, k) !== k}
                        className={`hit h-12 rounded-2xl border text-[15px] font-semibold disabled:opacity-40 ${kind === k ? "border-transparent bg-container text-on-container" : "border-line text-fg"}`}>
                        {k === "EXPENSE" ? <><span aria-hidden className="text-expense">▼</span> Expense</> : <><span aria-hidden className="text-income">▲</span> Income</>}
                      </button>
                    ))}
                  </div>
                )}
                {goal && <p className="rounded-2xl bg-surface-muted px-4 py-3 text-sm">This adds to the goal {goal.name}{goal.categoryId ? ", in its own category" : ""}. Choose No goal in Details to pick a category.</p>}
                <p className="-mb-1 text-[13px] text-muted">{transfer ? "Move it to" : kind === "INCOME" ? "Income categories" : "Spending categories"}</p>
                {(transfer ? toChoices : choices).length === 0 ? (
                  <p className="text-sm text-muted">{transfer ? "No other account in this currency. Add one in Accounts." : "No categories yet. Add some in Categories."}</p>
                ) : (
                  <div className="grid grid-cols-4 gap-x-2 gap-y-4 md:grid-cols-6" role="group" aria-label={transfer ? "Accounts" : "Categories"}>
                    {transfer
                      ? toChoices.map((a) => (
                        <button key={a.id} type="button" aria-pressed={toAccountId === a.id} onClick={() => { setToAccountId(a.id); go(2); }} className="flex min-w-0 flex-col items-center gap-1.5 rounded-2xl">
                          <span className={`${a.logoUrl ? "rounded-full" : "rounded-2xl"} ${toAccountId === a.id ? "ring-[3px] ring-accent" : ""}`}><Chip icon={a.icon} color={a.color} logoUrl={a.logoUrl} size={64} /></span>
                          <span className="w-full truncate text-center text-xs font-semibold" title={a.name}>{a.name}</span>
                        </button>
                      ))
                      : choices.map((c) => (
                        <button key={c.id} type="button" aria-pressed={categoryId === c.id} disabled={Boolean(goal)} onClick={() => { setCategoryId(c.id); go(2); }} className="flex min-w-0 flex-col items-center gap-1.5 rounded-2xl disabled:opacity-40">
                          <span className={`rounded-2xl ${categoryId === c.id ? "ring-[3px] ring-accent" : ""}`}><Chip icon={c.icon} color={c.color} size={64} /></span>
                          <span className="w-full truncate text-center text-xs font-semibold" title={c.name}>{c.name}</span>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="flex flex-col gap-3 pt-2">
                {!owed && !(goal && !goal.accountId && !goal.categoryId) && (
                  <div>
                    <p className="mb-1.5 text-[13px] text-muted">{transfer || goal?.accountId ? "From" : kind === "INCOME" ? "Into" : "Account"}</p>
                    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0">
                      {fromChoices.map((a) => <button key={a.id} type="button" aria-pressed={accountId === a.id} onClick={() => pickAccount(a.id)} className={chip(accountId === a.id)}>{a.name} <span className="text-xs opacity-70">{a.currency}</span></button>)}
                    </div>
                  </div>
                )}
                <div className="rounded-card bg-surface-muted px-4 py-1.5 text-end md:py-3" aria-live="polite">
                  <p className="h-5 truncate text-sm text-muted tabular-nums">{/[+−×÷]/.test(expr) ? `${expr.replace(/([+−×÷])/g, " $1 ")} =` : ""}</p>
                  <p className="text-[32px] font-extrabold leading-tight tabular-nums md:text-[44px]">{formatMoney(amount, shownCurrency)}</p>
                  {"error" in calc && <p className="text-xs text-expense">{calc.error}</p>}
                </div>
                <div className="mx-auto grid w-full max-w-[460px] grid-cols-4 gap-2">
                  {PAD.map((k) => (
                    <button key={k} type="button" onClick={() => setExpr((x) => pressKey(x, k))} aria-label={PAD_NAMES[k] ?? k}
                      className={`h-[50px] rounded-2xl text-2xl font-semibold transition-transform active:scale-[0.97] md:h-[60px] ${OPS.includes(k) ? "bg-container text-on-container" : "bg-surface-muted text-fg hover:bg-surface-strong"}`}>
                      {k === "back" ? "⌫" : k}
                    </button>
                  ))}
                </div>
                <p className="hidden text-center text-xs text-muted md:block">You can type too: 0–9 . + − × ÷, Backspace, Enter.</p>
              </div>
            )}

            {step === 3 && (
              <div className="flex flex-col pt-2">
                <section className="border-b border-line pb-4">
                  <p className="mb-2 text-[13px] font-semibold text-muted">Type</p>
                  <div className="flex flex-wrap gap-2">
                    {typesFor(kind).map((t) => <button key={t.id} type="button" aria-pressed={type === t.id} onClick={() => pickType(t.id)} className={chip(type === t.id)}>{t.label}</button>)}
                  </div>
                  <p className="mt-2 text-[13px] text-muted">{typeInfo.note}</p>
                  {type === "repetitive" && (
                    <label className={`${label} mt-3 max-w-[220px]`}>Repeats
                      <select value={frequency} onChange={(e) => setFrequency(e.target.value)} className={field}>{FREQUENCIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
                  )}
                  {type === "repetitive" && (
                    <label className={`${label} mt-3 max-w-[220px]`}>Ends on (optional)
                      <input type="date" value={ends} min={date} onChange={(e) => setEnds(e.target.value)} className={field} /></label>
                  )}
                  {type === "subscription" && (
                    <label className={`${label} mt-3 max-w-[220px]`}>Billed
                      <select value={cycle} onChange={(e) => setCycle(e.target.value)} className={field}>{CYCLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
                  )}
                  {owed && (
                    <div className="mt-3 grid grid-cols-[1fr_auto] gap-3">
                      <label className={label}>{type === "lent" ? "Lent to" : "Borrowed from"}
                        <input value={person} maxLength={80} onChange={(e) => setPerson(e.target.value)} placeholder="Name" autoComplete="off" className={field} /></label>
                      <label className={label}>Currency
                        <select value={owedCurrency} onChange={(e) => setOwedCurrency(e.target.value)} className={field}><option value="USD">USD</option><option value="INR">INR</option></select></label>
                    </div>
                  )}
                </section>

                {/* Money owed has no date of its own (Owed & lent records when it was added). */}
                <section className={owed ? "hidden" : "border-b border-line py-4"}>
                  <label className={`${label} max-w-[260px]`}>{dateLabel}
                    <input type="date" value={date} max={type === "upcoming" || type === "subscription" ? undefined : todayKey()} onChange={(e) => setDate(e.target.value || todayKey())} className={field} /></label>
                </section>

                {!owed && !(goal && !goal.accountId && !goal.categoryId) && (
                  <section className="border-b border-line py-4">
                    <p className="mb-2 text-[13px] font-semibold text-muted">{transfer || goal?.accountId ? "From" : kind === "INCOME" ? "Into" : "Account"}</p>
                    <div className="flex flex-wrap gap-2">
                      {fromChoices.map((a) => <button key={a.id} type="button" aria-pressed={accountId === a.id} onClick={() => pickAccount(a.id)} className={chip(accountId === a.id)}>{a.name} <span className="text-xs opacity-70">{a.currency}</span></button>)}
                    </div>
                    {transfer && (
                      <>
                        <p className="mb-2 mt-3 text-[13px] font-semibold text-muted">To</p>
                        <div className="flex flex-wrap gap-2">
                          {toChoices.map((a) => <button key={a.id} type="button" aria-pressed={toAccountId === a.id} onClick={() => setToAccountId(a.id)} className={chip(toAccountId === a.id)}>{a.name}</button>)}
                        </div>
                      </>
                    )}
                  </section>
                )}

                {kind === "EXPENSE" && type === "default" && goals.length > 0 && (
                  <section className="border-b border-line py-4">
                    <p className="mb-2 text-[13px] font-semibold text-muted">Goal</p>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" aria-pressed={!goal} onClick={() => setGoalId("")} className={chip(!goal)}>No goal</button>
                      {goals.map((g) => <button key={g.id} type="button" aria-pressed={goalId === g.id} onClick={() => setGoalId(g.id)} className={chip(goalId === g.id)}>{g.name}</button>)}
                    </div>
                    {goal && <p className="mt-2 text-[13px] text-muted">{goal.accountId ? "Adds a transfer into the goal's account." : goal.categoryId ? "Adds a transaction in the goal's category." : "Raises the goal's saved amount."}</p>}
                  </section>
                )}

                {towards.length > 0 && (
                  <section className="border-b border-line py-4">
                    <p className="mb-2 text-[13px] font-semibold text-muted">Counts toward</p>
                    <ul className="flex flex-wrap gap-2">{towards.map((b) => <li key={b} className="flex h-10 items-center rounded-full bg-surface-muted px-4 text-sm font-semibold">{b}</li>)}</ul>
                  </section>
                )}

                {!owed && type !== "upcoming" && !(goal && !goal.accountId && !goal.categoryId) && (
                  <section className="py-4">
                    <label className={`${label} mb-3 font-semibold`}>Tags (optional)
                      <input value={tags} maxLength={200} onChange={(e) => setTags(e.target.value)} placeholder="goa-trip, reimbursable" autoComplete="off" className={`${field} font-normal`} /></label>
                    <label className={`${label} font-semibold`}>Notes (optional)
                      <textarea value={notes} rows={3} maxLength={500} onChange={(e) => setNotes(e.target.value)} placeholder="Anything to remember about it"
                        className="resize-none rounded-2xl bg-surface-muted px-3.5 py-3 text-base font-normal text-fg outline-none focus:ring-2 focus:ring-accent" /></label>
                  </section>
                )}
              </div>
            )}
          </div>

          {error && <p role="alert" className="px-4 pb-2 text-sm text-expense md:px-7">{error}</p>}
          <div className="sticky bottom-0 z-10 flex items-center gap-2 border-t border-line px-4 py-3 [background:inherit] md:static md:px-7">
            <button type="button" onClick={() => go(step - 1)} disabled={step === 0} className="hit h-12 rounded-full bg-surface-muted px-5 text-sm font-bold text-fg hover:bg-container disabled:opacity-40">Back</button>
            {step < 3 && <button type="button" onClick={() => go(step + 1)} className="hit h-12 rounded-full bg-surface-muted px-5 text-sm font-bold text-fg hover:bg-container">Next</button>}
            <button type="button" onClick={save} disabled={saving} aria-disabled={still.length > 0} title={still.length ? `Still needed: ${still.join(", ")}` : undefined}
              className={`ms-auto h-12 min-w-[140px] rounded-full bg-accent px-6 text-[15px] font-extrabold text-on-accent ${still.length ? "opacity-50" : ""} disabled:opacity-60`}>
              {saving ? "Saving…" : saveLabel}
            </button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
