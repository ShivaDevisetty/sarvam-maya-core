"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { AppIcon } from "@/components/icons/AppIcon";
import { dayFirstLocale, parseReceipt } from "@/lib/scan";
import { matchCategoryRule } from "@/lib/categoryRules";
import { loadImportSettings } from "@/lib/expensesClient";
import type { CategoryDto } from "@/lib/expensesTypes";

interface ReceiptScannerModalProps {
  categories: CategoryDto[];
  onClose: () => void;
  onApply: (parsed: {
    amount: string;
    date: string;
    merchant: string;
    currency: "USD" | "INR";
    categoryId?: string;
  }) => void;
}

export function ReceiptScannerModal({ categories, onClose, onApply }: ReceiptScannerModalProps) {
  useEffect(() => { void loadImportSettings(); }, []); // this account's merchant rules
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string>("");
  const [rawText, setRawText] = useState<string>("");
  const [merchant, setMerchant] = useState<string>("");
  const [amount, setAmount] = useState<string>("");
  const [date, setDate] = useState<string>("");
  const [currency, setCurrency] = useState<"USD" | "INR">("USD");
  const [detectedCategory, setDetectedCategory] = useState<CategoryDto | null>(null);
  const [showRawText, setShowRawText] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFile = useCallback(
    async (selectedFile: File) => {
      setFile(selectedFile);
      setPreviewUrl(URL.createObjectURL(selectedFile));
      setError("");
      setProgress(0);
      setRawText("");

      try {
        const { recognize } = await import("@/lib/ocr");
        const text = await recognize(selectedFile, (fraction) => {
          setProgress(Math.round(fraction * 100));
        });

        if (!text || text.replace(/\s/g, "").length < 4) {
          setError("No readable text found. Try a sharper, well-lit photo taken flat and straight on.");
          return;
        }

        setRawText(text);

        // Parse fields using client-side receipt parser
        const parsed = parseReceipt(text, dayFirstLocale());
        const extractedMerchant = parsed.merchant || "";
        const extractedAmount = parsed.amount !== null ? parsed.amount.toFixed(2) : "";
        const extractedDate = parsed.date || new Date().toISOString().slice(0, 10);
        const extractedCurrency = parsed.currency || "USD";

        setMerchant(extractedMerchant);
        setAmount(extractedAmount);
        setDate(extractedDate);
        setCurrency(extractedCurrency);

        // Run smart category rules on detected merchant
        if (extractedMerchant) {
          const matched = matchCategoryRule(extractedMerchant, categories);
          if (matched) {
            const cat = categories.find((c) => c.id === matched.categoryId);
            setDetectedCategory(cat || null);
          } else {
            setDetectedCategory(null);
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to run client-side OCR on this file.");
      } finally {
        setProgress(null);
      }
    },
    [categories]
  );

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile && droppedFile.type.startsWith("image/")) {
      processFile(droppedFile);
    }
  };

  const handleApply = () => {
    onApply({
      amount,
      date,
      merchant,
      currency,
      categoryId: detectedCategory?.id,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-3xl border border-line bg-surface p-6 shadow-2xl transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line pb-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-tint-peach text-fg">
              <AppIcon name="scan" size={20} />
            </span>
            <div>
              <h3 className="text-base font-bold text-fg">Client-Side Receipt &amp; Invoice OCR</h3>
              <p className="text-xs text-muted">100% In-Browser Tesseract WASM · Zero cloud uploads</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-full text-muted transition hover:bg-surface-muted hover:text-fg"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="mt-4 space-y-4">
          {/* Upload / Drop Zone */}
          {!file && (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-line bg-surface-muted/30 p-8 text-center transition hover:border-accent hover:bg-surface-muted/60"
            >
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-container text-on-container">
                <AppIcon name="upload" size={24} />
              </div>
              <div>
                <p className="text-sm font-semibold text-fg">Drop receipt or invoice image here</p>
                <p className="text-xs text-muted mt-1">PNG, JPEG, WebP, or iPhone HEIC photos</p>
              </div>
              <button
                type="button"
                className="mt-2 rounded-full border border-line bg-container px-4 py-1.5 text-xs font-semibold text-on-container shadow-sm hover:opacity-90"
              >
                Browse Files
              </button>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.heic,.heif"
            className="hidden"
            onChange={(e) => {
              const selected = e.target.files?.[0];
              if (selected) processFile(selected);
            }}
          />

          {/* Progress Bar */}
          {progress !== null && (
            <div className="space-y-2 rounded-2xl border border-line bg-surface-muted/30 p-4">
              <div className="flex justify-between text-xs font-medium text-fg">
                <span>Reading receipt text locally…</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-line">
                <div
                  className="h-full bg-accent transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {/* Error notice */}
          {error && (
            <div className="rounded-2xl border border-danger/20 bg-danger/10 p-3 text-xs text-danger">
              {error}
            </div>
          )}

          {/* Parsed Results Preview */}
          {rawText && (
            <div className="space-y-3">
              {previewUrl && (
                <div className="relative flex items-center justify-center overflow-hidden rounded-2xl border border-line bg-surface-muted/30 p-2 max-h-36">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Receipt preview"
                    className="max-h-32 rounded-lg object-contain"
                  />
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Extracted Fields
                </span>
                {file && (
                  <button
                    type="button"
                    onClick={() => {
                      setFile(null);
                      setPreviewUrl(null);
                      setRawText("");
                    }}
                    className="text-xs text-muted hover:text-fg underline"
                  >
                    Scan another
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-medium text-muted">Merchant / Shop</label>
                  <input
                    type="text"
                    value={merchant}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMerchant(val);
                      const matched = matchCategoryRule(val, categories);
                      if (matched) {
                        const cat = categories.find((c) => c.id === matched.categoryId);
                        setDetectedCategory(cat || null);
                      }
                    }}
                    className="w-full rounded-xl border border-line bg-surface-muted/40 px-3 py-2 text-sm text-fg outline-none focus:border-accent"
                    placeholder="Merchant name"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Total Amount</label>
                  <div className="flex items-center rounded-xl border border-line bg-surface-muted/40 px-3 py-2">
                    <span className="me-1 text-sm font-semibold text-muted">
                      {currency === "INR" ? "₹" : "$"}
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="w-full bg-transparent text-sm font-semibold text-fg outline-none"
                      placeholder="0.00"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-muted">Transaction Date</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl border border-line bg-surface-muted/40 px-3 py-2 text-sm text-fg outline-none focus:border-accent"
                  />
                </div>

                <div className="col-span-2">
                  <label className="mb-1 block text-xs font-medium text-muted">Smart Auto-Category</label>
                  <div className="flex items-center gap-2 rounded-xl border border-line bg-surface-muted/40 px-3 py-2 text-xs">
                    <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                    <span className="font-semibold text-fg">
                      {detectedCategory ? detectedCategory.name : "None auto-matched (rule engine)"}
                    </span>
                    {detectedCategory && (
                      <span className="ms-auto rounded-full bg-container px-2 py-0.5 text-[10px] font-bold text-on-container">
                        Rule Match
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Raw OCR Text Expandable */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowRawText(!showRawText)}
                  className="flex items-center gap-1.5 text-xs text-muted hover:text-fg"
                >
                  <AppIcon name="document" size={12} />
                  <span>{showRawText ? "Hide raw OCR text" : "View raw OCR text"}</span>
                </button>
                {showRawText && (
                  <pre className="mt-2 max-h-32 overflow-auto rounded-xl border border-line bg-surface-muted/60 p-3 font-mono text-[11px] leading-relaxed text-muted whitespace-pre-wrap">
                    {rawText}
                  </pre>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-6 flex items-center justify-end gap-2 border-t border-line pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-line px-4 py-2 text-xs font-semibold text-muted hover:bg-surface-muted hover:text-fg"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={!amount && !merchant}
            className="rounded-full bg-accent px-5 py-2 text-xs font-semibold text-on-accent shadow-sm transition-transform active:scale-95 disabled:opacity-50"
          >
            Apply to Transaction
          </button>
        </div>
      </div>
    </div>
  );
}

