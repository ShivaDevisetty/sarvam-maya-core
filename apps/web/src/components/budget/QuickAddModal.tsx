"use client";

import { useState } from "react";
import { CategoryPicker } from "@/components/ui/CategoryPicker";
import { AppIcon } from "@/components/icons/AppIcon";

type AddKind = "transaction" | "budget" | "goal" | "subscription" | "scheduled" | "loan";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  currency: string;
  accounts: { id: string; name: string }[];
  categories: { id: string; name: string; icon: string; color: string }[];
  initialKind?: AddKind;
};

const inputClass = "w-full rounded-[15px] bg-surface-muted px-4 py-2.5 text-sm text-fg outline-none focus:ring-2 focus:ring-accent";

export function QuickAddModal({
  isOpen,
  onClose,
  onSuccess,
  currency,
  accounts,
  categories,
  initialKind = "transaction",
}: Props) {
  const [kind, setKind] = useState<AddKind>(initialKind);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Transaction form
  const [txType, setTxType] = useState<"EXPENSE" | "INCOME" | "TRANSFER">("EXPENSE");
  const [txAmount, setTxAmount] = useState("");
  const [txDesc, setTxDesc] = useState("");
  const [txMerchant, setTxMerchant] = useState("");
  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [txCategoryId, setTxCategoryId] = useState("");
  const [txAccountId, setTxAccountId] = useState(accounts[0]?.id || "");
  const [txNotes, setTxNotes] = useState("");

  // Budget form
  const [budgetName, setBudgetName] = useState("");
  const [budgetAmount, setBudgetAmount] = useState("");
  const [budgetPeriod, setBudgetPeriod] = useState("monthly");
  const [budgetCatId, setBudgetCatId] = useState("");

  // Goal form
  const [goalName, setGoalName] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalCurrent, setGoalCurrent] = useState("0");
  const [goalDate, setGoalDate] = useState("");

  // Subscription form
  const [subName, setSubName] = useState("");
  const [subAmount, setSubAmount] = useState("");
  const [subCycle, setSubCycle] = useState("monthly");
  const [subRenewal, setSubRenewal] = useState(() => new Date().toISOString().slice(0, 10));

  // Bill form
  const [billName, setBillName] = useState("");
  const [billAmount, setBillAmount] = useState("");
  const [billDueDate, setBillDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [billRecurring, setBillRecurring] = useState(true);

  // Loan form
  const [loanLender, setLoanLender] = useState("");
  const [loanAmount, setLoanAmount] = useState("");
  const [loanType, setLoanType] = useState("borrowed");
  const [loanNotes, setLoanNotes] = useState("");

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (kind === "transaction") {
        const amt = parseFloat(txAmount);
        if (isNaN(amt) || amt <= 0) throw new Error("Enter a valid amount");
        const res = await fetch("/api/expenses/transactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: txType,
            amount: amt,
            description: txDesc || (txType === "EXPENSE" ? "Expense" : "Income"),
            merchant: txMerchant || null,
            date: txDate,
            currency: currency === "ALL" ? "USD" : currency,
            categoryId: txCategoryId || null,
            accountId: txAccountId || null,
            notes: txNotes || null,
            tags: [],
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Failed to create transaction");
        }
      } else if (kind === "budget") {
        const amt = parseFloat(budgetAmount);
        if (isNaN(amt) || amt <= 0) throw new Error("Enter a valid amount");
        const res = await fetch("/api/budget/budgets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: budgetName || "New Budget",
            amount: amt,
            currency: currency === "ALL" ? "USD" : currency,
            period: budgetPeriod,
            categoryIds: budgetCatId ? [budgetCatId] : [],
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Failed to create budget");
        }
      } else if (kind === "goal") {
        const amt = parseFloat(goalTarget);
        if (isNaN(amt) || amt <= 0) throw new Error("Enter a valid target amount");
        const res = await fetch("/api/budget/goals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: goalName || "New Goal",
            targetAmount: amt,
            currentAmount: parseFloat(goalCurrent) || 0,
            currency: currency === "ALL" ? "USD" : currency,
            targetDate: goalDate || null,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Failed to create goal");
        }
      } else if (kind === "subscription") {
        const amt = parseFloat(subAmount);
        if (isNaN(amt) || amt <= 0) throw new Error("Enter a valid amount");
        const res = await fetch("/api/budget/subscriptions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: subName || "Subscription",
            amount: amt,
            currency: currency === "ALL" ? "USD" : currency,
            billingCycle: subCycle,
            nextRenewal: subRenewal,
            active: true,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Failed to create subscription");
        }
      } else if (kind === "scheduled") {
        const amt = parseFloat(billAmount);
        if (isNaN(amt) || amt <= 0) throw new Error("Enter a valid amount");
        const res = await fetch("/api/budget/scheduled", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: billName || "Scheduled Bill",
            amount: amt,
            currency: currency === "ALL" ? "USD" : currency,
            dueDate: billDueDate,
            recurring: billRecurring,
            paid: false,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Failed to create bill");
        }
      } else if (kind === "loan") {
        const amt = parseFloat(loanAmount);
        if (isNaN(amt) || amt <= 0) throw new Error("Enter a valid amount");
        const res = await fetch("/api/budget/loans", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lender: loanLender || (loanType === "lent" ? "Money Lent" : "Loan"),
            currentBalance: amt,
            currency: currency === "ALL" ? "USD" : currency,
            loanType,
            notes: loanNotes || null,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Failed to create loan");
        }
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "An error occurred");
    } finally {
      setLoading(false);
    }
  }

  const KINDS: { id: AddKind; label: string }[] = [
    { id: "transaction", label: "Transaction" },
    { id: "budget", label: "Budget" },
    { id: "goal", label: "Goal" },
    { id: "subscription", label: "Subscription" },
    { id: "scheduled", label: "Scheduled Bill" },
    { id: "loan", label: "Loan" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-card bg-surface p-6 shadow-2xl transition-all">
        <div className="flex items-center justify-between pb-4 border-b border-surface-muted">
          <h2 className="text-xl font-bold text-fg">Add to Budget</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-muted hover:bg-surface-muted hover:text-fg"
          >
            <AppIcon name="close" size={18} />
          </button>
        </div>

        {/* Tab selection */}
        <div className="flex flex-wrap gap-1.5 py-3">
          {KINDS.map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => { setKind(k.id); setError(null); }}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                kind === k.id
                  ? "bg-container text-on-container"
                  : "bg-surface-muted text-muted hover:text-fg"
              }`}
            >
              {k.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-danger/10 p-3 text-xs font-medium text-danger">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-2">
          {kind === "transaction" && (
            <>
              <div className="flex gap-2">
                {(["EXPENSE", "INCOME", "TRANSFER"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTxType(t)}
                    className={`flex-1 rounded-[12px] py-1.5 text-xs font-semibold transition ${
                      txType === t
                        ? t === "EXPENSE" ? "bg-expense text-white" : t === "INCOME" ? "bg-income text-white" : "bg-accent text-on-accent"
                        : "bg-surface-muted text-muted"
                    }`}
                  >
                    {t[0] + t.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-muted mb-1">Amount</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="0.00"
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-muted mb-1">Description</label>
                <input
                  type="text"
                  placeholder="Coffee, Groceries, etc."
                  value={txDesc}
                  onChange={(e) => setTxDesc(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-muted mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted mb-1">Account</label>
                  <select
                    value={txAccountId}
                    onChange={(e) => setTxAccountId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">No Account</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-muted mb-1">Category</label>
                <CategoryPicker
                  value={txCategoryId}
                  onChange={(id) => setTxCategoryId(id)}
                  categories={categories}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-muted mb-1">Merchant / Payee</label>
                <input
                  type="text"
                  placeholder="Starbucks, Apple, etc."
                  value={txMerchant}
                  onChange={(e) => setTxMerchant(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-muted mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="Additional notes…"
                  value={txNotes}
                  onChange={(e) => setTxNotes(e.target.value)}
                  className={inputClass}
                />
              </div>
            </>
          )}

          {kind === "budget" && (
            <>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Budget Name</label>
                <input
                  type="text"
                  required
                  placeholder="Monthly Groceries, Dining Out"
                  value={budgetName}
                  onChange={(e) => setBudgetName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-muted mb-1">Limit Amount</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="500.00"
                    value={budgetAmount}
                    onChange={(e) => setBudgetAmount(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted mb-1">Period</label>
                  <select
                    value={budgetPeriod}
                    onChange={(e) => setBudgetPeriod(e.target.value)}
                    className={inputClass}
                  >
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Category</label>
                <CategoryPicker
                  value={budgetCatId}
                  onChange={(id) => setBudgetCatId(id)}
                  categories={categories}
                />
              </div>
            </>
          )}

          {kind === "goal" && (
            <>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Goal Name</label>
                <input
                  type="text"
                  required
                  placeholder="Emergency Fund, Vacation"
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-muted mb-1">Target Amount</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="5000.00"
                    value={goalTarget}
                    onChange={(e) => setGoalTarget(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted mb-1">Current Saved</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={goalCurrent}
                    onChange={(e) => setGoalCurrent(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Target Date (Optional)</label>
                <input
                  type="date"
                  value={goalDate}
                  onChange={(e) => setGoalDate(e.target.value)}
                  className={inputClass}
                />
              </div>
            </>
          )}

          {kind === "subscription" && (
            <>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Subscription Name</label>
                <input
                  type="text"
                  required
                  placeholder="Netflix, Spotify, GitHub"
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-muted mb-1">Amount</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="15.00"
                    value={subAmount}
                    onChange={(e) => setSubAmount(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted mb-1">Billing Cycle</label>
                  <select
                    value={subCycle}
                    onChange={(e) => setSubCycle(e.target.value)}
                    className={inputClass}
                  >
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="weekly">Weekly</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Next Renewal Date</label>
                <input
                  type="date"
                  required
                  value={subRenewal}
                  onChange={(e) => setSubRenewal(e.target.value)}
                  className={inputClass}
                />
              </div>
            </>
          )}

          {kind === "scheduled" && (
            <>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Bill Name</label>
                <input
                  type="text"
                  required
                  placeholder="Electricity, Rent, Insurance"
                  value={billName}
                  onChange={(e) => setBillName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-muted mb-1">Amount</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="120.00"
                    value={billAmount}
                    onChange={(e) => setBillAmount(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted mb-1">Due Date</label>
                  <input
                    type="date"
                    required
                    value={billDueDate}
                    onChange={(e) => setBillDueDate(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="billRecurring"
                  checked={billRecurring}
                  onChange={(e) => setBillRecurring(e.target.checked)}
                  className="rounded text-accent focus:ring-accent"
                />
                <label htmlFor="billRecurring" className="text-xs text-fg">Recurring regular bill</label>
              </div>
            </>
          )}

          {kind === "loan" && (
            <>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Person or Institution</label>
                <input
                  type="text"
                  required
                  placeholder="Bank name, Friend name"
                  value={loanLender}
                  onChange={(e) => setLoanLender(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-muted mb-1">Outstanding Balance</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="1000.00"
                    value={loanAmount}
                    onChange={(e) => setLoanAmount(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted mb-1">Direction</label>
                  <select
                    value={loanType}
                    onChange={(e) => setLoanType(e.target.value)}
                    className={inputClass}
                  >
                    <option value="borrowed">I Borrowed (Debt / Liability)</option>
                    <option value="lent">I Lent (Money Owed to Me)</option>
                    <option value="mortgage">Mortgage</option>
                    <option value="student">Student Loan</option>
                    <option value="personal">Personal Loan</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="Terms, repayment notes..."
                  value={loanNotes}
                  onChange={(e) => setLoanNotes(e.target.value)}
                  className={inputClass}
                />
              </div>
            </>
          )}

          <div className="flex justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full px-5 py-2 text-sm font-semibold text-muted hover:bg-surface-muted hover:text-fg transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-full bg-accent px-6 py-2 text-sm font-semibold text-on-accent transition hover:opacity-95 disabled:opacity-50"
            >
              {loading ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
