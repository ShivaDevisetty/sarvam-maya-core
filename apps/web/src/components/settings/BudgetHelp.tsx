"use client";

import { useEffect, useState } from "react";
import { MacCard } from "@/components/settings/MacControls";

// Settings › Guide & FAQ and Settings › Feedback: moved here from Budget's pop-ups on 2026-11-14.

const FAQ = [
  { q: "How does budgeting work?", a: "Budgets are envelopes: set weekly, monthly or custom-cycle budgets for categories, or one ceiling for all spending." },
  { q: "What is budget rollover?", a: "With rollover on, money a budget didn't spend is added to the next cycle's limit." },
  { q: "Where is my data stored?", a: "Budget keeps its database in this browser (IndexedDB), on this device only." },
  { q: "How do I back up or move my data?", a: "Settings › Budget tools › Backup, or export a CSV file you can import again any time." },
];

export function BudgetGuideCard() {
  return (
    <MacCard title="Guide & FAQ" description="How Budget works, in short.">
      <dl className="flex flex-col">
        {FAQ.map(({ q, a }) => (
          <div key={q} className="border-line py-3.5 [&:not(:first-child)]:border-t">
            <dt className="text-[15px] font-semibold text-fg">{q}</dt>
            <dd className="mt-1 text-sm leading-relaxed text-muted">{a}</dd>
          </div>
        ))}
      </dl>
    </MacCard>
  );
}

// Moved as it was in Budget (the owner will customise it later): it thanks you and doesn't send anything yet.
export function BudgetFeedbackCard() {
  const [text, setText] = useState("");
  const [thanks, setThanks] = useState(false);
  useEffect(() => { if (!thanks) return; const t = setTimeout(() => setThanks(false), 4000); return () => clearTimeout(t); }, [thanks]);
  return (
    <MacCard title="Feedback">
      <div className="flex flex-col gap-3">
        <label htmlFor="budget-feedback" className="text-sm text-muted">Have suggestions or feedback for the budget module? Send us your thoughts:</label>
        <textarea id="budget-feedback" rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="Tell us what you'd like to improve..."
          className="w-full rounded-2xl border border-line bg-surface-muted p-3 text-base text-fg placeholder:text-muted focus:outline-none focus:ring-1 focus:ring-accent lg:text-sm" />
        <div className="flex flex-wrap items-center justify-end gap-3">
          <p className="mr-auto text-xs text-muted">For now it says thank you and doesn&apos;t send anything yet.</p>
          {thanks && <p role="status" className="text-sm font-semibold text-accent">Thank you for your feedback!</p>}
          <button type="button" onClick={() => { setText(""); setThanks(true); }} className="h-11 rounded-full bg-accent px-5 text-sm font-bold text-on-accent hover:opacity-90">Submit Feedback</button>
        </div>
      </div>
    </MacCard>
  );
}
