"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ALL_CURRENCIES, getCurrency, POPULAR_CURRENCIES } from "@/lib/currencies";
import { HOME_SECTIONS_ALL, type HomeSectionId, type MoneyPrefs } from "@/lib/moneyPrefs";
import { CurrencySelect } from "@/components/ui/CurrencySelect";
import { AppIcon } from "@/components/icons/AppIcon";
import { MacCard, MacRow, MacSaveButton, MacToggle } from "./MacControls";

export function MoneyPanel() {
  const [prefs, setPrefs] = useState<MoneyPrefs | null>(null);
  const [fxRates, setFxRates] = useState<Record<string, number>>({});
  const [fxDate, setFxDate] = useState<string>("");
  const [accounts, setAccounts] = useState<{ id: string; name: string }[]>([]);
  const [selectedAddCurrency, setSelectedAddCurrency] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/preferences/money").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/fx").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/banking/accounts").then((r) => (r.ok ? r.json() : [])),
    ]).then(([moneyData, fxData, accData]) => {
      if (cancelled) return;
      if (moneyData) setPrefs(moneyData);
      if (fxData?.rates) {
        setFxRates(fxData.rates);
        setFxDate(fxData.asOf || "");
      }
      if (Array.isArray(accData)) {
        setAccounts(accData.map((a: any) => ({ id: `accounts:${a.id}`, name: a.accountName || a.institution || "Account" })));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!prefs) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-muted">
        Loading money preferences...
      </div>
    );
  }

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/preferences/money", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prefs),
      });
      if (res.ok) {
        const updated = await res.json();
        setPrefs(updated);
        setMessage({ text: "Money preferences saved successfully", ok: true });
      } else {
        setMessage({ text: "Failed to save money preferences", ok: false });
      }
    } catch {
      setMessage({ text: "Error saving money preferences", ok: false });
    } finally {
      setSaving(false);
      setTimeout(() => setMessage(null), 4000);
    }
  };

  const updatePrimary = (code: string) => {
    setPrefs((prev) => (prev ? { ...prev, primaryCurrency: code } : null));
  };

  const toggleRateMode = (code: string) => {
    setPrefs((prev) => {
      if (!prev) return null;
      const current = prev.rates[code] ?? { mode: "auto", rate: fxRates[code] ?? 1 };
      const nextMode = current.mode === "auto" ? "fixed" : "auto";
      return {
        ...prev,
        rates: {
          ...prev.rates,
          [code]: {
            ...current,
            mode: nextMode,
            updatedAt: new Date().toISOString().slice(0, 10),
          },
        },
      };
    });
  };

  const updateFixedRate = (code: string, rate: number) => {
    if (isNaN(rate) || rate <= 0) return;
    setPrefs((prev) => {
      if (!prev) return null;
      const current = prev.rates[code] ?? { mode: "fixed", rate };
      return {
        ...prev,
        rates: {
          ...prev.rates,
          [code]: {
            ...current,
            mode: "fixed",
            rate,
            updatedAt: new Date().toISOString().slice(0, 10),
          },
        },
      };
    });
  };

  const addTrackedCurrency = () => {
    if (!selectedAddCurrency) return;
    const code = selectedAddCurrency.toUpperCase();
    setPrefs((prev) => {
      if (!prev) return null;
      const autoRate = fxRates[code] ?? 1;
      return {
        ...prev,
        rates: {
          ...prev.rates,
          [code]: prev.rates[code] ?? { mode: "auto", rate: autoRate },
        },
      };
    });
    setSelectedAddCurrency("");
  };

  // Reordering sections
  const moveSection = (index: number, direction: -1 | 1) => {
    if (!prefs) return;
    const list = [...prefs.homeSections];
    const target = index + direction;
    if (target < 0 || target >= list.length) return;
    const temp = list[index];
    list[index] = list[target];
    list[target] = temp;
    setPrefs({ ...prefs, homeSections: list });
  };

  const toggleSectionHidden = (id: HomeSectionId) => {
    if (!prefs) return;
    const hiddenSet = new Set(prefs.homeHidden);
    if (hiddenSet.has(id)) {
      hiddenSet.delete(id);
    } else {
      hiddenSet.add(id);
    }
    setPrefs({ ...prefs, homeHidden: Array.from(hiddenSet) });
  };

  // Currencies to display in the rates table
  const trackedCodes = Array.from(
    new Set([...POPULAR_CURRENCIES, ...Object.keys(prefs.rates), prefs.primaryCurrency])
  );

  return (
    <div className="space-y-6">
      {message && (
        <div
          className={`rounded-card p-4 text-sm font-medium ${
            message.ok ? "bg-container text-on-container" : "bg-expense/10 text-expense"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* 1. Primary Currency */}
      <MacCard
        title="Primary Currency"
        description="The currency used across Budget totals, Net Worth combined calculations, and day-to-day entries."
      >
        <div className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-sm font-medium text-fg">Active Primary Currency</div>
              <div className="text-xs text-muted">
                Currently set to {prefs.primaryCurrency} ({getCurrency(prefs.primaryCurrency)?.name ?? prefs.primaryCurrency})
              </div>
            </div>
            <div className="w-full sm:w-64">
              <CurrencySelect
                value={prefs.primaryCurrency}
                onChange={updatePrimary}
                allowAll={false}
              />
            </div>
          </div>
        </div>
      </MacCard>

      {/* 2. Exchange Rates: Automatic vs Fixed */}
      <MacCard
        title="Exchange Rates"
        description={`Daily reference rates from Frankfurter and Currency-API (as of ${
          fxDate || "today"
        }). Toggle to Fixed to lock your custom rate.`}
      >
        <div className="divide-y divide-line/40">
          <div className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between bg-surface-muted/30">
            <div className="text-xs text-muted">
              Add a currency pair relative to 1 USD:
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Add currency"
                value={selectedAddCurrency}
                onChange={(e) => setSelectedAddCurrency(e.target.value)}
                className="rounded-xl border border-line bg-surface px-3 py-1.5 text-xs text-fg focus:outline-none focus:ring-1 focus:ring-accent"
              >
                <option value="">Select currency to add...</option>
                {ALL_CURRENCIES.filter((c) => !trackedCodes.includes(c.code)).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.code} · {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={addTrackedCurrency}
                disabled={!selectedAddCurrency}
                className="rounded-xl bg-accent px-3 py-1.5 text-xs font-medium text-on-accent transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                Add
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-muted/50 text-xs font-semibold uppercase text-muted">
                <tr>
                  <th className="py-2.5 pl-4 pr-3">Currency</th>
                  <th className="px-3 py-2.5">Mode</th>
                  <th className="px-3 py-2.5 text-right">Rate (per 1 USD)</th>
                  <th className="px-3 py-2.5 text-right">Last Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/30 text-xs">
                {trackedCodes.map((code) => {
                  const info = getCurrency(code);
                  const setting = prefs.rates[code] ?? { mode: "auto", rate: fxRates[code] ?? 1 };
                  const isAuto = setting.mode === "auto";
                  const displayRate = isAuto ? fxRates[code] ?? setting.rate : setting.rate;

                  return (
                    <tr key={code} className="hover:bg-surface-muted/30">
                      <td className="py-3 pl-4 pr-3 font-medium text-fg">
                        <div className="flex items-center gap-2">
                          <span className="text-base">{info?.flag ?? "🌐"}</span>
                          <div>
                            <div className="font-semibold">{code}</div>
                            <div className="text-[11px] text-muted">{info?.name ?? code}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => toggleRateMode(code)}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            isAuto
                              ? "bg-container text-on-container"
                              : "bg-surface-strong text-fg border border-line"
                          }`}
                        >
                          {isAuto ? "Automatic (API)" : "Fixed (Custom)"}
                        </button>
                      </td>
                      <td className="px-3 py-3 text-right">
                        {isAuto ? (
                          <span className="font-mono text-fg">
                            {typeof displayRate === "number" ? displayRate.toFixed(4) : "1.0000"}
                          </span>
                        ) : (
                          <input
                            aria-label={`Fixed rate for ${code}`}
                            type="number"
                            step="0.0001"
                            min="0.0001"
                            value={setting.rate}
                            onChange={(e) => updateFixedRate(code, parseFloat(e.target.value))}
                            className="w-28 rounded-lg border border-line bg-surface px-2 py-1 text-right font-mono text-xs text-fg focus:outline-none focus:ring-1 focus:ring-accent"
                          />
                        )}
                      </td>
                      <td className="px-3 py-3 text-right text-muted">
                        {isAuto ? fxDate || "Today" : setting.updatedAt || "Custom"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </MacCard>

      {/* 3. Edit Home: Show, Hide, and Reorder Budget Home Sections */}
      <MacCard
        title="Edit Budget Home"
        description="Choose which sections appear on the Budget Home tab and arrange them in your preferred order."
      >
        <div className="divide-y divide-line/30">
          {prefs.homeSections.map((secId, index) => {
            const meta = HOME_SECTIONS_ALL.find((s) => s.id === secId);
            if (!meta) return null;
            const isHidden = prefs.homeHidden.includes(secId);

            return (
              <div
                key={secId}
                className={`flex items-center justify-between p-3.5 text-sm transition-colors ${
                  isHidden ? "opacity-50 bg-surface-muted/20" : "hover:bg-surface-muted/20"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="flex flex-col gap-0.5">
                    <button
                      type="button"
                      aria-label={`Move ${meta.label} up`}
                      onClick={() => moveSection(index, -1)}
                      disabled={index === 0}
                      className="text-muted hover:text-fg disabled:opacity-20"
                    >
                      ▲
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${meta.label} down`}
                      onClick={() => moveSection(index, 1)}
                      disabled={index === prefs.homeSections.length - 1}
                      className="text-muted hover:text-fg disabled:opacity-20"
                    >
                      ▼
                    </button>
                  </div>
                  <div>
                    <div className="font-medium text-fg">{meta.label}</div>
                    <div className="text-xs text-muted">
                      {isHidden ? "Hidden from Budget Home" : "Visible"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted">{isHidden ? "Show" : "Hide"}</span>
                  <MacToggle
                    checked={!isHidden}
                    onChange={() => toggleSectionHidden(secId)}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </MacCard>

      {/* 4. Default Account & Scheduled Window */}
      <MacCard
        title="Defaults & Scheduling"
        description="Configure default transaction settings and upcoming obligations window."
      >
        <MacRow
          label="Default Account"
          sub="Pre-selected account when creating new day-to-day transactions"
        >
          <select
            aria-label="Default Account"
            value={prefs.defaultAccountId || ""}
            onChange={(e) =>
              setPrefs((prev) =>
                prev ? { ...prev, defaultAccountId: e.target.value || null } : null
              )
            }
            className="rounded-xl border border-line bg-surface px-3 py-1.5 text-xs text-fg focus:outline-none focus:ring-1 focus:ring-accent"
          >
            <option value="">No default (select each time)</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
              </option>
            ))}
          </select>
        </MacRow>

        <MacRow
          label="Upcoming Bills Window"
          sub="How many days in advance upcoming obligations appear on Budget Home"
        >
          <div className="flex items-center gap-2">
            <input
              aria-label="Upcoming Days"
              type="number"
              min={1}
              max={90}
              value={prefs.upcomingDays}
              onChange={(e) =>
                setPrefs((prev) =>
                  prev ? { ...prev, upcomingDays: parseInt(e.target.value, 10) || 7 } : null
                )
              }
              className="w-16 rounded-lg border border-line bg-surface px-2 py-1 text-center font-mono text-xs text-fg focus:outline-none focus:ring-1 focus:ring-accent"
            />
            <span className="text-xs text-muted">days</span>
          </div>
        </MacRow>
      </MacCard>

      {/* 5. Quick Links to Budget Editors */}
      <MacCard
        title="Budget Editors & Data"
        description="Quick links to manage categories, automated merchant titles, accounts, and backups."
      >
        <div className="grid grid-cols-1 gap-2 p-4 sm:grid-cols-2">
          <Link
            href="/budget?tab=categories"
            className="flex items-center justify-between rounded-xl border border-line p-3 text-xs font-medium text-fg hover:bg-surface-muted transition-colors"
          >
            <div className="flex items-center gap-2">
              <AppIcon name="budget" size={16} />
              <span>Categories & Emojis</span>
            </div>
            <span className="text-muted">→</span>
          </Link>

          <Link
            href="/budget?tab=titles"
            className="flex items-center justify-between rounded-xl border border-line p-3 text-xs font-medium text-fg hover:bg-surface-muted transition-colors"
          >
            <div className="flex items-center gap-2">
              <AppIcon name="edit" size={16} />
              <span>Auto-Category Titles</span>
            </div>
            <span className="text-muted">→</span>
          </Link>

          <Link
            href="/budget?tab=accounts"
            className="flex items-center justify-between rounded-xl border border-line p-3 text-xs font-medium text-fg hover:bg-surface-muted transition-colors"
          >
            <div className="flex items-center gap-2">
              <AppIcon name="bank" size={16} />
              <span>Accounts Management</span>
            </div>
            <span className="text-muted">→</span>
          </Link>

          <Link
            href="/settings?section=data"
            className="flex items-center justify-between rounded-xl border border-line p-3 text-xs font-medium text-fg hover:bg-surface-muted transition-colors"
          >
            <div className="flex items-center gap-2">
              <AppIcon name="document" size={16} />
              <span>Import & Export Data</span>
            </div>
            <span className="text-muted">→</span>
          </Link>
        </div>
      </MacCard>

      {/* Save Button */}
      <div className="flex justify-end pt-2">
        <MacSaveButton saving={saving} onClick={handleSave} type="button" />
      </div>
    </div>
  );
}
