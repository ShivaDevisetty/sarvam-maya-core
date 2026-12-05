"use client";

import { useState } from "react";
import { Segmented } from "@/components/ui/Segmented";
import { Sheet, useSheetClose } from "@/components/ui/Sheet";
import { AppIcon } from "@/components/icons/AppIcon";

// Pricing, the paywall and checkout as a prototype (ADR 0029, P03, P04): every price is an example, there is no card
// field, no payment provider, no billing API and no entitlement. Nothing is locked: Free keeps everything the app does.
// The last step says plainly that nothing was charged.
const EXAMPLE = { monthly: "₹199", yearly: "₹1,999" } as const;

export function PricingPreview() {
  const [period, setPeriod] = useState<"monthly" | "yearly">("monthly");
  const [step, setStep] = useState<null | "paywall" | "checkout" | "done">(null);
  return (
    <section aria-labelledby="pricing-preview" className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="pricing-preview" className="text-[15px] font-semibold">Plans, as a preview</h3>
        <Segmented label="Billing period" value={period} onChange={setPeriod} options={[{ value: "monthly", label: "Monthly" }, { value: "yearly", label: "Yearly" }]} />
      </div>
      <p className="mt-1 max-w-prose text-sm text-muted">A prototype: example prices only. Nothing is for sale and nothing here charges you.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="rounded-card bg-surface p-4 shadow-card">
          <p className="font-semibold">Free</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">₹0</p>
          <p className="mt-1 text-sm text-muted">Everything SARVIX does today. It stays free.</p>
          <p className="mt-3 inline-flex rounded-full bg-container px-3 py-1 text-xs font-semibold text-on-container">Your plan</p>
        </div>
        <div className="rounded-card bg-container p-4 text-on-container shadow-card">
          <p className="font-semibold">Plus <span className="ms-1 rounded-full bg-surface px-2 py-0.5 text-xs text-fg">Concept</span></p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{EXAMPLE[period]}<span className="text-sm font-medium"> / {period === "monthly" ? "month" : "year"}</span></p>
          <p className="mt-1 text-xs font-semibold">Example price, not a real offer</p>
          <button type="button" onClick={() => setStep("paywall")} className="sx-press mt-3 min-h-[44px] rounded-full bg-accent px-5 text-sm font-semibold text-on-accent">See the upgrade (simulated)</button>
        </div>
      </div>
      {step && (
        <Sheet label={step === "done" ? "Nothing was charged" : "Upgrade preview"} onClose={() => setStep(null)}>
          <UpgradeSteps step={step} period={period} onNext={setStep} />
        </Sheet>
      )}
    </section>
  );
}

function UpgradeSteps({ step, period, onNext }: { step: "paywall" | "checkout" | "done"; period: "monthly" | "yearly"; onNext: (s: "checkout" | "done") => void }) {
  const close = useSheetClose();
  const price = `${EXAMPLE[period]} / ${period === "monthly" ? "month" : "year"}`;
  const steps = ["Plan", "Review", "Done"];
  const at = step === "paywall" ? 0 : step === "checkout" ? 1 : 2;
  return (
    <div className="grid gap-4 p-5">
      <ol className="flex flex-wrap gap-2 text-xs" aria-label="Steps">
        {steps.map((s, i) => <li key={s} aria-current={i === at ? "step" : undefined} className={`rounded-full px-3 py-1 font-semibold ${i === at ? "bg-accent text-on-accent" : i < at ? "bg-container text-on-container" : "bg-surface-muted text-muted"}`}>{i < at ? "✓ " : ""}{s}</li>)}
      </ol>
      {step === "paywall" && (
        <>
          <h2 className="text-xl font-semibold">SARVIX Plus <span className="text-sm font-medium text-muted">(a concept)</span></h2>
          <ul className="grid gap-2 text-sm">
            {["Longer forecasts", "Custom reports", "Early features"].map((b) => <li key={b} className="flex items-center gap-2"><AppIcon name="check" size={18} className="text-accent-text" />{b} <span className="text-muted">· planned</span></li>)}
          </ul>
          <p className="text-sm"><span className="font-semibold tabular-nums">{price}</span> · <span className="text-muted">example price</span></p>
          <p className="rounded-2xl bg-surface-muted p-3 text-sm">Prototype: there&apos;s no checkout and nothing is locked. Free keeps everything it has today.</p>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => close?.()} className="min-h-[44px] rounded-full bg-surface-muted px-5 text-sm font-semibold">Not now</button>
            <button type="button" onClick={() => onNext("checkout")} className="sx-press min-h-[44px] rounded-full bg-accent px-5 text-sm font-semibold text-on-accent">Continue (simulated)</button>
          </div>
        </>
      )}
      {step === "checkout" && (
        <>
          <h2 className="text-xl font-semibold">Review</h2>
          <dl className="grid grid-cols-[1fr_auto] gap-y-2 text-sm">
            <dt>Plus, {period}</dt><dd className="font-semibold tabular-nums">{price}</dd>
            <dt>Payment method</dt><dd className="text-muted">Not available in the prototype</dd>
          </dl>
          <p className="rounded-2xl bg-surface-muted p-3 text-sm">There are no card fields and no payment provider. The button below only shows what would happen.</p>
          <div className="flex justify-end"><button type="button" onClick={() => onNext("done")} className="sx-press min-h-[44px] rounded-full bg-accent px-5 text-sm font-semibold text-on-accent">Confirm (simulated)</button></div>
        </>
      )}
      {step === "done" && (
        <>
          <h2 className="text-xl font-semibold">Nothing was charged</h2>
          <p className="text-sm">This is a prototype. No payment was taken, your plan is still Free, and every feature stays available.</p>
          <div className="flex justify-end"><button type="button" onClick={() => close?.()} className="sx-press min-h-[44px] rounded-full bg-accent px-5 text-sm font-semibold text-on-accent">OK</button></div>
        </>
      )}
    </div>
  );
}
