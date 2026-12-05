"use client";

import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, Copy, Download, Receipt, X } from "@/components/icons/lucide";
import { useState } from "react";
import { expensesApi, formatMoney, type Currency } from "@/lib/expensesClient";
import type { AccountDto, CategoryDto, TransactionDto } from "@/lib/expensesTypes";
import { dateLocale } from "@/lib/displayState";
import { DUR, EASE_OUT, SPRING } from "@/lib/motion";

interface ReceiptDrawerProps {
  transaction: TransactionDto | null;
  account?: AccountDto;
  category?: CategoryDto;
  onClose: () => void;
}

// The reference is masked until it's asked for, and forgotten when the receipt closes.
function ReferenceRow({ id, hint }: { id: string; hint: string }) {
  const [shown, setShown] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  async function toggle() {
    if (shown) return setShown(null);
    const { data } = await expensesApi.paymentReference(id).catch(() => ({ data: undefined }));
    setFailed(!data?.paymentRef);
    setShown(data?.paymentRef ?? null);
  }
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-muted">Reference</span>
      <span className="flex min-w-0 items-baseline gap-2">
        <span className="min-w-0 break-all font-medium">{failed ? "Couldn't load it" : shown ?? hint}</span>
        <button type="button" onClick={() => void toggle()} aria-label={shown ? "Hide the payment reference" : "Show the payment reference"} className="shrink-0 font-semibold underline">{shown ? "Hide" : "Show"}</button>
      </span>
    </div>
  );
}

export function DigitalReceiptDrawer({ transaction, account, category, onClose }: ReceiptDrawerProps) {
  const [copied, setCopied] = useState(false);

  if (!transaction) return null;

  const isIncome = transaction.type === "INCOME";
  const isTransfer = transaction.type === "TRANSFER";
  const refCode = `TXN-${transaction.id.slice(-8).toUpperCase()}`;

  function copyRef() {
    navigator.clipboard.writeText(refCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm"
        />

        {/* Stripe-style Digital Receipt Slip */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20, transition: { duration: DUR.dialogExit / 1000, ease: EASE_OUT } }} // leaving is quicker
          transition={SPRING}
          className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-white/20 bg-gradient-to-b from-[#ffffff] to-[#f8f9fc] text-[#1a1f36] shadow-[0_24px_60px_rgba(0,0,0,0.3)] dark:from-[#1A1F2C] dark:to-[#11141F] dark:text-[#F7F8F8]"
        >
          {/* Top colored accent band */}
          <div
            className={`h-2.5 w-full ${
              isIncome
                ? "bg-gradient-to-r from-emerald-400 to-teal-500"
                : isTransfer
                ? "bg-gradient-to-r from-blue-400 to-accent"
                : "bg-gradient-to-r from-accent via-accent2 to-[#00D4B6]"
            }`}
          />

          <div className="p-6">
            {/* Header with close */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/10 text-accent dark:bg-white/10 dark:text-accent2">
                  <Receipt size={16} />
                </span>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    Stripe Receipt
                  </span>
                  <p className="text-xs font-mono text-gray-500">{refCode}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-1 text-gray-400 hover:bg-black/5 hover:text-gray-700 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {/* Main Amount */}
            <div className="my-6 text-center">
              <p className="text-xs font-medium uppercase tracking-wider text-gray-400">
                {isIncome ? "Payment Received" : isTransfer ? "Transferred Amount" : "Amount Paid"}
              </p>
              <h2 className="mt-1 text-3xl font-extrabold tracking-tight">
                {isIncome ? "+" : isTransfer ? "" : "-"}
                {formatMoney(Number(transaction.amount), transaction.currency as Currency)}
              </h2>
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 size={13} />
                <span>Cleared & Settled</span>
              </div>
            </div>

            {/* Receipt Details Box */}
            <div className="space-y-3 rounded-2xl border border-black/5 bg-black/[0.02] p-4 text-xs dark:border-white/10 dark:bg-white/[0.03]">
              <div className="flex justify-between">
                <span className="text-gray-500">Merchant / Title</span>
                <span className="font-semibold text-right">{transaction.merchant || transaction.description}</span>
              </div>

              {transaction.description && transaction.merchant && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Description</span>
                  <span className="font-medium text-right text-gray-600 dark:text-gray-600">{transaction.description}</span>
                </div>
              )}

              <div className="flex justify-between">
                <span className="text-gray-500">Account</span>
                <span className="font-medium">{account?.name ?? "Default Account"}</span>
              </div>

              <div className="flex justify-between">
                <span className="text-gray-500">Category</span>
                <span className="font-medium text-accent dark:text-accent2">{category?.name ?? "General"}</span>
              </div>

              <div className="flex justify-between">
                <span className="text-gray-500">Date</span>
                <span className="font-mono text-gray-600 dark:text-gray-600">
                  {new Date(`${transaction.date}T00:00:00Z`).toLocaleDateString(dateLocale(), {
                    weekday: "short",
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                    timeZone: "UTC",
                  })}
                </span>
              </div>

              {(transaction.paymentMethod || transaction.paymentApp) && (
                <div className="flex justify-between gap-3">
                  <span className="text-muted">Paid with</span>
                  <span className="min-w-0 break-words text-right font-medium">{[transaction.paymentMethod, transaction.paymentApp].filter(Boolean).join(" · ")}</span>
                </div>
              )}
              {transaction.paymentRefHint && <ReferenceRow key={transaction.id} id={transaction.id} hint={transaction.paymentRefHint} />}

              {transaction.tags.length > 0 && (
                <div className="flex items-center justify-between border-t border-black/5 pt-2 dark:border-white/10">
                  <span className="text-gray-500">Tags</span>
                  <div className="flex flex-wrap gap-1 justify-end">
                    {transaction.tags.map((t) => (
                      <span key={t} className="rounded bg-black/5 px-1.5 py-0.5 font-mono text-[10px] text-gray-600 dark:bg-white/10 dark:text-gray-600">
                        #{t}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Quick Actions */}
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={copyRef}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-black/10 py-2.5 text-xs font-semibold transition hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
              >
                <Copy size={13} />
                {copied ? "Copied!" : "Copy Reference"}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-xs font-semibold text-on-accent shadow-sm transition hover:bg-accent-hover"
              >
                <Download size={13} />
                Print Receipt
              </button>
            </div>
          </div>

          {/* Serrated Tear-off Bottom Edge Pattern */}
          <div className="flex h-3 w-full overflow-hidden bg-black/[0.04] dark:bg-white/5">
            {Array.from({ length: 24 }).map((_, i) => (
              <span
                key={i}
                className="inline-block h-3 w-4 -rotate-45 transform border-r border-t border-black/10 bg-transparent dark:border-white/10"
              />
            ))}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

