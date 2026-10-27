"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar,
  Camera,
  Car,
  Check,
  DollarSign,
  Film,
  Loader2,
  Plus,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Utensils,
  X,
  Zap,
} from "@/components/icons/lucide";
import { parseExpenseInput, type CashewCategory, type ParseResult } from "@/lib/inAppParser";
import { saveQuickExpenseAction } from "@/lib/expenseActions";

interface CashewQuickAddProps {
  onSaved?: () => void;
  /**
   * Optional custom trigger button. If omitted, renders the standard Cashew AddFAB.
   */
  renderTrigger?: (open: () => void) => React.ReactNode;
  /**
   * If true, suppresses the default FAB so this can be controlled externally.
   */
  hideFab?: boolean;
  isOpenExternal?: boolean;
  onCloseExternal?: () => void;
}

export function CashewQuickAdd({
  onSaved,
  renderTrigger,
  hideFab = false,
  isOpenExternal,
  onCloseExternal,
}: CashewQuickAddProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = isOpenExternal !== undefined ? isOpenExternal : internalOpen;

  const handleOpen = () => {
    setInternalOpen(true);
  };

  const handleClose = () => {
    setInternalOpen(false);
    onCloseExternal?.();
  };

  const [input, setInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [fxRates, setFxRates] = useState<Record<string, number>>({});
  const [scanProgress, setScanProgress] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleReceiptScan(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setScanProgress(0);
    setErrorMessage("");
    try {
      // 1. Client-side receipt downscale & HEIC conversion (<1200px WebP/JPEG @ 0.82)
      const { optimizeReceiptImage } = await import("@/lib/imageOptimizer");
      const { blob: optimizedBlob } = await optimizeReceiptImage(file, {
        maxWidth: 1200,
        maxHeight: 1200,
        quality: 0.82,
      });

      // 2. Client-side OCR via Tesseract using downscaled image
      const { recognize } = await import("@/lib/ocr");
      const optimizedFile = new File([optimizedBlob], file.name.replace(/\.[^/.]+$/, ".jpg"), {
        type: "image/jpeg",
      });
      const text = await recognize(optimizedFile, (p) => setScanProgress(p));

      // 3. Extract transaction details
      const { parseReceipt, dayFirstLocale } = await import("@/lib/scan");
      const r = parseReceipt(text, dayFirstLocale());

      if (r.amount !== null || r.merchant) {
        const parts: string[] = [];
        if (r.amount !== null) parts.push(`$${r.amount.toFixed(2)}`);
        if (r.merchant) parts.push(`at ${r.merchant}`);
        if (r.date) parts.push(`on ${r.date}`);
        setInput(parts.join(" "));
      } else if (text.trim()) {
        const firstLine = text.split("\n").map((l) => l.trim()).filter(Boolean)[0];
        if (firstLine) setInput(firstLine.slice(0, 50));
      } else {
        setErrorMessage("Couldn't read receipt text. Please enter expense manually.");
      }
    } catch (err: unknown) {
      console.warn("Receipt scan failed:", err);
      setErrorMessage("Could not read receipt image. Try a clearer photo.");
    } finally {
      setScanProgress(null);
    }
  }

  // Focus input automatically when modal opens
  useEffect(() => {
    if (isOpen) {
      setSaveSuccess(false);
      setErrorMessage("");
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    } else {
      setInput("");
      setErrorMessage("");
    }
  }, [isOpen]);

  // Fetch FX rates for instant in-sheet currency conversion preview
  useEffect(() => {
    let active = true;
    fetch("/api/fx")
      .then((r) => r.json())
      .then((data) => {
        if (active && data?.rates) setFxRates(data.rates);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Parse in real time on every keystroke with zero API latency (<1ms)
  const parsed: ParseResult = useMemo(() => {
    return parseExpenseInput(input);
  }, [input]);

  // Handle currency conversion calculation
  const conversionEstimate = useMemo(() => {
    if (parsed.type !== "CURRENCY_CONVERT" || !parsed.amount) return null;
    const { amount, from, to } = parsed;
    if (from === to) return amount;
    // Rates are base USD
    const rateFrom = from === "USD" ? 1 : fxRates[from];
    const rateTo = to === "USD" ? 1 : fxRates[to];
    if (!rateFrom || !rateTo) return null;
    const converted = (amount / rateFrom) * rateTo;
    return Math.round(converted * 100) / 100;
  }, [parsed, fxRates]);

  async function handleSave() {
    if (parsed.type !== "EXPENSE") return;
    if (!parsed.amount || parsed.amount <= 0) {
      setErrorMessage("Please enter a valid amount (e.g. $14 or 500 INR)");
      return;
    }

    setSaving(true);
    setErrorMessage("");

    try {
      const res = await saveQuickExpenseAction({
        amount: parsed.amount,
        currency: parsed.currency,
        categoryName: parsed.category,
        merchant: parsed.merchant,
        dateYmd: parsed.dateYmd,
        notes: `Quick-Entry: "${input}"`,
      });

      if (!res.success) {
        setErrorMessage(res.error || "Failed to persist expense.");
        setSaving(false);
        return;
      }

      setSaving(false);
      setSaveSuccess(true);
      onSaved?.();

      setTimeout(() => {
        handleClose();
      }, 800);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error saving expense";
      setErrorMessage(msg);
      setSaving(false);
    }
  }

  // Keyboard shortcut handler (Enter to submit, Escape to close)
  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && parsed.type === "EXPENSE" && parsed.amount) {
      e.preventDefault();
      handleSave();
    } else if (e.key === "Escape") {
      handleClose();
    }
  }

  return (
    <>
      {/* Custom Trigger */}
      {renderTrigger && renderTrigger(handleOpen)}

      {/* Default Cashew AddFAB if no custom trigger and not hidden */}
      {!renderTrigger && !hideFab && (
        <button
          type="button"
          onClick={handleOpen}
          aria-label="Cashew Quick Add"
          title="Cashew Quick Add"
          className="hit fixed bottom-[calc(96px+env(safe-area-inset-bottom))] right-4 z-30 grid h-[60px] w-[60px] place-items-center rounded-[18px] bg-secondary text-on-secondary shadow-[0_6px_18px_rgb(0_0_0/0.22)] transition-transform hover:scale-105 active:scale-95 md:bottom-8 md:right-8 md:h-[70px] md:w-[70px] md:rounded-[22px]"
        >
          <Plus size={30} />
        </button>
      )}

      {/* Material 3 Bottom Sheet / Modal Dialog */}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleClose}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
              aria-hidden="true"
            />

            {/* Bottom Sheet / Modal Window */}
            <motion.div
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0 }}
              transition={{ type: "spring", damping: 28, stiffness: 320 }}
              className="relative z-10 w-full max-w-lg rounded-t-3xl border border-line bg-surface p-6 shadow-2xl md:rounded-3xl"
            >
              {/* Sheet Handle for Mobile */}
              <div className="mx-auto -mt-2 mb-4 h-1.5 w-12 rounded-full bg-surface-muted md:hidden" />

              {/* Header */}
              <div className="flex items-center justify-between pb-3">
                <div className="flex items-center gap-2">
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-container text-on-container">
                    <Sparkles size={16} />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-fg">Cashew Quick-Entry</h3>
                    <p className="text-[11px] text-muted">Zero-API offline natural language parser</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleClose}
                  className="hit rounded-full p-1.5 text-muted hover:bg-surface-muted hover:text-fg transition-colors"
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Natural Language Input Box with Receipt Scanner */}
              <div className="mt-3">
                <div className="relative rounded-2xl bg-surface-muted border border-line focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 transition-all">
                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="e.g. Spent $14 at Chipotle for lunch"
                    className="w-full bg-transparent px-4 py-3.5 pr-20 text-sm font-medium text-fg placeholder:text-muted outline-none"
                  />
                  <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    {input && (
                      <button
                        type="button"
                        onClick={() => setInput("")}
                        className="text-muted hover:text-fg p-1.5"
                        aria-label="Clear input"
                      >
                        <X size={14} />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={scanProgress !== null}
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-xl p-1.5 text-muted hover:bg-surface hover:text-accent transition-colors disabled:opacity-50"
                      title="Scan receipt photo"
                      aria-label="Scan receipt photo"
                    >
                      {scanProgress !== null ? (
                        <Loader2 size={16} className="animate-spin text-accent" />
                      ) : (
                        <Camera size={16} />
                      )}
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,.heic,.heif"
                      capture="environment"
                      className="hidden"
                      onChange={handleReceiptScan}
                    />
                  </div>
                </div>

                {/* Progress bar during receipt scan */}
                {scanProgress !== null && (
                  <div className="mt-2 flex items-center gap-2 rounded-xl bg-container px-3 py-1.5 text-xs text-on-container">
                    <Loader2 size={13} className="animate-spin text-accent" />
                    <span>Downscaling & reading receipt photo… {Math.round(scanProgress * 100)}%</span>
                  </div>
                )}

                {/* Example Suggestions */}
                {!input && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                    <span className="font-semibold text-fg/70">Try:</span>
                    <button
                      type="button"
                      onClick={() => setInput("Spent $14 at Chipotle for lunch")}
                      className="rounded-full bg-surface-muted px-2.5 py-1 text-muted hover:text-fg transition-colors"
                    >
                      $14 at Chipotle
                    </button>
                    <button
                      type="button"
                      onClick={() => setInput("$45 at Trader Joe's yesterday")}
                      className="rounded-full bg-surface-muted px-2.5 py-1 text-muted hover:text-fg transition-colors"
                    >
                      $45 at Trader Joe&apos;s yesterday
                    </button>
                    <button
                      type="button"
                      onClick={() => setInput("convert 100 EUR to USD")}
                      className="rounded-full bg-surface-muted px-2.5 py-1 text-muted hover:text-fg transition-colors"
                    >
                      100 EUR to USD
                    </button>
                  </div>
                )}
              </div>

              {/* Real-time Parsed Preview Chips */}
              {input.trim() && (
                <div className="mt-5 rounded-2xl border border-line/60 bg-surface-muted/40 p-4 space-y-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">
                    Real-Time Parsed Preview
                  </span>

                  {parsed.type === "CURRENCY_CONVERT" ? (
                    /* Currency Conversion Intent Card */
                    <div className="rounded-xl bg-container p-3.5 text-on-container space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="flex items-center gap-1.5">
                          <RefreshCw size={14} className="animate-spin-slow" />
                          <span>Currency Conversion Intent</span>
                        </span>
                        <span className="rounded-full bg-surface/30 px-2 py-0.5 text-[10px] uppercase font-bold">
                          {parsed.from} → {parsed.to}
                        </span>
                      </div>
                      <div className="text-lg font-bold">
                        {parsed.amount.toLocaleString()} {parsed.from} ={" "}
                        <span className="text-accent underline">
                          {conversionEstimate !== null
                            ? `${conversionEstimate.toLocaleString()} ${parsed.to}`
                            : "Calculating..."}
                        </span>
                      </div>
                      <p className="text-[10px] opacity-75">
                        Live ECB reference rate via Frankfurter FX engine
                      </p>
                    </div>
                  ) : (
                    /* Expense Transaction Chips */
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Amount Chip */}
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-container px-3 py-1.5 text-xs font-bold text-on-container shadow-sm">
                        <DollarSign size={13} className="text-accent" />
                        <span>
                          {parsed.amount !== null
                            ? `${parsed.currencySymbol}${parsed.amount.toFixed(2)}`
                            : "Amount pending..."}
                        </span>
                      </div>

                      {/* Category Chip */}
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-container px-3 py-1.5 text-xs font-medium text-on-container shadow-sm">
                        <CategoryPillIcon category={parsed.category} />
                        <span>{parsed.category}</span>
                      </div>

                      {/* Merchant Chip */}
                      {parsed.merchant && (
                        <div className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-3 py-1.5 text-xs font-medium text-fg border border-line">
                          <span className="text-muted text-[11px]">at</span>
                          <span className="font-semibold">{parsed.merchant}</span>
                        </div>
                      )}

                      {/* Date Chip */}
                      <div className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-3 py-1.5 text-xs font-medium text-muted border border-line">
                        <Calendar size={13} />
                        <span>{parsed.dateLabel}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Error Alert */}
              {errorMessage && (
                <div className="mt-3 rounded-xl bg-danger/10 border border-danger/30 p-2.5 text-xs text-danger">
                  {errorMessage}
                </div>
              )}

              {/* Action Buttons */}
              <div className="mt-5 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={handleClose}
                  className="rounded-xl px-4 py-2.5 text-xs font-semibold text-muted hover:bg-surface-muted hover:text-fg transition-colors"
                >
                  Cancel
                </button>

                {parsed.type === "EXPENSE" ? (
                  <button
                    type="button"
                    disabled={saving || saveSuccess || !parsed.amount}
                    onClick={handleSave}
                    className="hit inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent px-5 py-2.5 text-xs font-bold text-on-accent shadow-sm hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 transition-all"
                  >
                    {saveSuccess ? (
                      <>
                        <Check size={15} />
                        <span>Expense Saved!</span>
                      </>
                    ) : saving ? (
                      <span>Saving to Database...</span>
                    ) : (
                      <>
                        <Plus size={15} />
                        <span>Save Expense</span>
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleClose}
                    className="hit inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent px-5 py-2.5 text-xs font-bold text-on-accent shadow-sm hover:opacity-90 active:scale-95 transition-all"
                  >
                    <span>Done</span>
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

function CategoryPillIcon({ category }: { category: CashewCategory }) {
  switch (category) {
    case "Food & Dining":
      return <Utensils size={13} className="text-accent" />;
    case "Groceries":
      return <ShoppingBag size={13} className="text-accent" />;
    case "Transportation":
      return <Car size={13} className="text-accent" />;
    case "Utilities":
      return <Zap size={13} className="text-accent" />;
    case "Entertainment":
      return <Film size={13} className="text-accent" />;
    case "General":
    default:
      return <ShoppingBag size={13} className="text-accent" />;
  }
}

