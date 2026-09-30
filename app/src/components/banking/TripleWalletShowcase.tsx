"use client";

import React, { useEffect, useState } from "react";
import type { Row } from "@/lib/bankingSections";
import { InteractiveWallet } from "./InteractiveWallet";

export interface TripleWalletShowcaseProps {
  creditCards?: Row[];
  debitCards?: Row[];
  otherCards?: Row[];
  activeTab?: string;
  currency?: string;
  onSelectTab?: (tab: any) => void;
  onCardClick?: (row: Row, sectionKey: string) => void;
  onAddCard?: (sectionKey: string) => void;
  className?: string;
}

export function TripleWalletShowcase({
  creditCards: initialCreditCards,
  debitCards: initialDebitCards,
  otherCards: initialOtherCards,
  activeTab = "cards",
  currency = "USD",
  onSelectTab,
  onCardClick,
  onAddCard,
  className = "",
}: TripleWalletShowcaseProps) {
  const [creditCards, setCreditCards] = useState<Row[]>(initialCreditCards || []);
  const [debitCards, setDebitCards] = useState<Row[]>(initialDebitCards || []);
  const [otherCards, setOtherCards] = useState<Row[]>(initialOtherCards || []);
  const [loading, setLoading] = useState(false);

  // If data was not passed in via props, fetch from the banking APIs
  useEffect(() => {
    if (initialCreditCards) setCreditCards(initialCreditCards);
    if (initialDebitCards) setDebitCards(initialDebitCards);
    if (initialOtherCards) setOtherCards(initialOtherCards);

    // If any group is missing, load in background
    if (!initialCreditCards || !initialDebitCards || !initialOtherCards) {
      let cancelled = false;
      const get = async (url: string) => {
        try {
          const r = await fetch(url);
          return r.ok ? await r.json() : [];
        } catch {
          return [];
        }
      };

      setLoading(true);
      Promise.all([
        initialCreditCards ? Promise.resolve(initialCreditCards) : get("/api/banking/cards"),
        initialDebitCards ? Promise.resolve(initialDebitCards) : get("/api/banking/accounts"),
        initialOtherCards
          ? Promise.resolve(initialOtherCards)
          : Promise.all([get("/api/banking/investments"), get("/api/banking/cash"), get("/api/banking/loans")]),
      ]).then(([cards, accounts, others]) => {
        if (cancelled) return;
        setCreditCards(cards);
        setDebitCards(accounts);

        if (initialOtherCards) {
          setOtherCards(initialOtherCards);
        } else {
          // Normalize investments, cash, loans into card-like rows for the wallet
          const [invList, cashList, loanList] = others as [Row[], Row[], Row[]];
          const mappedInvestments = invList.map((item) => ({
            id: item.id,
            cardName: item.institution || "Investment",
            issuer: item.accountType || "Brokerage",
            currentBalance: item.currentValue ?? 0,
            currency: item.currency ?? "USD",
            last4: "INV",
            cardholder: "PORTFOLIO",
          }));
          const mappedCash = cashList.map((item) => ({
            id: item.id,
            cardName: `Cash (${item.location || "Holding"})`,
            issuer: "Liquid Reserve",
            currentBalance: item.amount ?? 0,
            currency: item.currency ?? "USD",
            last4: "CASH",
            cardholder: "CASH ON HAND",
          }));
          const mappedLoans = loanList.map((item) => ({
            id: item.id,
            cardName: item.lender || "Loan",
            issuer: String(item.loanType || "Loan").replace(/_/g, " "),
            currentBalance: item.currentBalance ?? 0,
            currency: item.currency ?? "USD",
            last4: "LOAN",
            cardholder: "LIABILITY",
          }));
          setOtherCards([...mappedInvestments, ...mappedCash, ...mappedLoans]);
        }
        setLoading(false);
      });

      return () => {
        cancelled = true;
      };
    }
  }, [initialCreditCards, initialDebitCards, initialOtherCards]);

  // Compute separate balances for each wallet
  const creditBalance = creditCards.reduce((sum, r) => {
    const val = typeof r.currentBalance === "number" ? r.currentBalance : parseFloat(r.currentBalance) || 0;
    return sum + val;
  }, 0);

  const debitBalance = debitCards.reduce((sum, r) => {
    const val = typeof r.currentBalance === "number" ? r.currentBalance : parseFloat(r.currentBalance) || 0;
    return sum + val;
  }, 0);

  const otherBalance = otherCards.reduce((sum, r) => {
    const val =
      typeof r.currentBalance === "number"
        ? r.currentBalance
        : typeof r.currentValue === "number"
        ? r.currentValue
        : typeof r.amount === "number"
        ? r.amount
        : parseFloat(r.currentBalance || r.currentValue || r.amount) || 0;
    return sum + val;
  }, 0);

  return (
    <div
      className={`rounded-card border border-surface-muted bg-surface/60 p-6 backdrop-blur-xl shadow-[0_16px_40px_rgba(86,76,150,0.10)] transition ${className}`}
    >
      {/* Header bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-surface-muted pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold tracking-tight">Personal Digital Wallets</h2>
            <span className="rounded-full bg-accent/10 px-2.5 py-0.5 text-xs font-semibold text-accent">
              3 Distinct Wallets
            </span>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            Each wallet tracks its own cards, fanning physics, and balance — hover any wallet to reveal balances and cards
          </p>
        </div>

        {/* Quick tab switcher buttons */}
        {onSelectTab && (
          <div className="flex items-center gap-1.5 rounded-xl border border-surface-muted bg-surface p-1">
            <button
              onClick={() => onSelectTab("cards")}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                activeTab === "cards" ? "bg-indigo-600 text-white" : "text-gray-500 hover:bg-surface-muted"
              }`}
            >
              Credit ({creditCards.length})
            </button>
            <button
              onClick={() => onSelectTab("accounts")}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                activeTab === "accounts" ? "bg-emerald-600 text-white" : "text-gray-500 hover:bg-surface-muted"
              }`}
            >
              Debit ({debitCards.length})
            </button>
            <button
              onClick={() => onSelectTab("investments")}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                activeTab === "investments" || activeTab === "loans" || activeTab === "cash"
                  ? "bg-amber-600 text-white"
                  : "text-gray-500 hover:bg-surface-muted"
              }`}
            >
              Other ({otherCards.length})
            </button>
          </div>
        )}
      </div>

      {/* 3 Wallets in the Same Space */}
      <div className="grid grid-cols-1 items-end justify-items-center gap-8 md:grid-cols-2 xl:grid-cols-3">
        {/* Wallet 1: Credit Cards (Obsidian / Midnight Leather) */}
        <InteractiveWallet
          title="Credit Cards"
          rows={creditCards}
          sectionKey="cards"
          leatherTheme="dark"
          currency={currency}
          totalBalanceOverride={creditBalance}
          balanceLabel="Total Balance Owed"
          isActive={activeTab === "cards"}
          onWalletClick={() => onSelectTab?.("cards")}
          onCardClick={(row) => onCardClick?.(row, "cards")}
          onAddCard={() => onAddCard?.("cards")}
        />

        {/* Wallet 2: Debit Cards (Forest Green Leather) */}
        <InteractiveWallet
          title="Debit Cards"
          rows={debitCards}
          sectionKey="accounts"
          leatherTheme="green"
          currency={currency}
          totalBalanceOverride={debitBalance}
          balanceLabel="Total Bank Balance"
          isActive={activeTab === "accounts"}
          onWalletClick={() => onSelectTab?.("accounts")}
          onCardClick={(row) => onCardClick?.(row, "accounts")}
          onAddCard={() => onAddCard?.("accounts")}
        />

        {/* Wallet 3: All Other Cards (Rich Cognac Leather) */}
        <InteractiveWallet
          title="All Other Cards"
          rows={otherCards}
          sectionKey="other"
          leatherTheme="cognac"
          currency={currency}
          totalBalanceOverride={otherBalance}
          balanceLabel="Total Other Balance"
          isActive={activeTab === "investments" || activeTab === "loans" || activeTab === "cash"}
          onWalletClick={() => onSelectTab?.("investments")}
          onCardClick={(row) => onCardClick?.(row, "other")}
          onAddCard={() => onAddCard?.("investments")}
        />
      </div>

      {/* Revolut-style Quick Actions Strip */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-surface-muted pt-4 text-xs">
        <div className="flex items-center gap-2 text-gray-500 font-medium">
          <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Revolut & Stripe Security Active · Encrypted Storage</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectTab?.("cashflow")}
            className="flex items-center gap-1.5 rounded-full border border-surface-muted bg-surface px-3 py-1.5 font-medium text-gray-600 transition hover:border-accent hover:text-accent dark:text-gray-300"
          >
            <span>Transfer / Cashflow</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab?.("documents")}
            className="flex items-center gap-1.5 rounded-full border border-surface-muted bg-surface px-3 py-1.5 font-medium text-gray-600 transition hover:border-accent hover:text-accent dark:text-gray-300"
          >
            <span>Statements</span>
          </button>

          <button
            type="button"
            onClick={() => onAddCard?.("cards")}
            className="flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 font-semibold text-white shadow-sm transition hover:opacity-90"
          >
            <span>+ Add New Card</span>
          </button>
        </div>
      </div>
    </div>
  );
}
