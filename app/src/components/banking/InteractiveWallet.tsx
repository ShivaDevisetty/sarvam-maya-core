"use client";

import React, { useState } from "react";
import type { Row } from "@/lib/bankingSections";
import { formatMoney } from "@/lib/bankingSections";

export interface InteractiveWalletProps {
  title?: string;
  rows: Row[];
  sectionKey?: "cards" | "accounts" | "other" | string;
  currency?: string;
  totalBalanceOverride?: number;
  balanceLabel?: string;
  leatherTheme?: "dark" | "green" | "cognac" | string;
  onCardClick?: (row: Row) => void;
  onAddCard?: () => void;
  onWalletClick?: () => void;
  className?: string;
  isActive?: boolean;
}

export function InteractiveWallet({
  title,
  rows,
  sectionKey = "cards",
  currency = "USD",
  totalBalanceOverride,
  balanceLabel: customBalanceLabel,
  leatherTheme: customLeatherTheme,
  onCardClick,
  onAddCard,
  onWalletClick,
  className = "",
  isActive = false,
}: InteractiveWalletProps) {
  const [isRevealed, setIsRevealed] = useState(false);

  // Auto-detect theme if not explicitly specified
  const leatherTheme: "dark" | "green" | "cognac" =
    customLeatherTheme === "dark" || customLeatherTheme === "green" || customLeatherTheme === "cognac"
      ? customLeatherTheme
      : sectionKey === "cards"
      ? "dark"
      : sectionKey === "accounts"
      ? "green"
      : "cognac";

  // Total balance computation
  const computedBalance =
    totalBalanceOverride !== undefined
      ? totalBalanceOverride
      : rows.reduce((sum, r) => {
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

  const formattedBalance = formatMoney(computedBalance, currency);

  const isCards = sectionKey === "cards";
  const defaultLabel = isCards
    ? "Total Balance Owed"
    : sectionKey === "accounts"
    ? "Total Bank Balance"
    : "Total Other Balance";

  const balanceLabel = customBalanceLabel || defaultLabel;
  const walletTitle = title || (isCards ? "Credit Cards" : sectionKey === "accounts" ? "Debit Cards" : "All Other Cards");

  // Pick or assign a theme for each card
  const getTheme = (row: Row, index: number): string => {
    const name = `${row.cardName || ""} ${row.issuer || ""} ${row.bankName || ""} ${row.institution || ""} ${row.accountType || ""}`.toLowerCase();
    if (name.includes("stripe")) return "stripe";
    if (name.includes("wise")) return "wise";
    if (name.includes("paypal")) return "paypal";
    if (name.includes("apple") || name.includes("titanium") || name.includes("black")) return "titanium";
    if (name.includes("amex") || name.includes("gold") || name.includes("express")) return "gold";
    if (name.includes("sapphire") || name.includes("chase") || name.includes("blue")) return "sapphire";
    if (name.includes("emerald") || name.includes("fidelity") || name.includes("green") || name.includes("vanguard")) return "emerald";
    if (name.includes("rose") || name.includes("citi") || name.includes("red")) return "rose";

    const presets = ["stripe", "wise", "paypal", "sapphire", "gold", "titanium", "emerald", "rose"];
    return presets[index % presets.length];
  };

  // Limit rendering to up to 8 stacked cards so it stays sharp and performant
  const displayRows = rows.slice(0, 8);
  const count = displayRows.length;

  // Visual leather colors based on theme
  const themeColors = {
    green: {
      pocketFill: "#1e341e",
      stitchStroke: "#3d5635",
      subtextColor: "#698263",
      accentBadge: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
    },
    dark: {
      pocketFill: "#141720",
      stitchStroke: "#6366f1",
      subtextColor: "#818cf8",
      accentBadge: "bg-indigo-500/10 text-indigo-500 border-indigo-500/20",
    },
    cognac: {
      pocketFill: "#382010",
      stitchStroke: "#b45309",
      subtextColor: "#f59e0b",
      accentBadge: "bg-amber-500/10 text-amber-600 border-amber-500/20",
    },
  }[leatherTheme];

  return (
    <div
      onClick={onWalletClick}
      className={`wallet-showcase-box flex flex-col items-center justify-center p-3 rounded-2xl transition duration-300 ${
        isActive ? "wallet-showcase-box--active bg-surface/70 shadow-lg" : "hover:bg-surface/40"
      } ${className}`}
    >
      {/* Header Pill / Wallet Title */}
      <div className="mb-3 flex items-center justify-between w-full max-w-[280px] px-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold tracking-tight text-gray-800 dark:text-gray-100">
            {walletTitle}
          </span>
          <span
            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide ${themeColors.accentBadge}`}
          >
            {count} {count === 1 ? "card" : "cards"}
          </span>
        </div>
        {isActive && (
          <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-accent">
            <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
            Active
          </span>
        )}
      </div>

      {/* The 3D Interactive Leather Wallet */}
      <div
        className={`wallet wallet--${leatherTheme} ${isRevealed ? "wallet--revealed" : ""}`}
        role="region"
        aria-label={`${walletTitle} ${balanceLabel} Leather Wallet`}
      >
        {/* Back leather layer */}
        <div className="wallet-back" />

        {/* Empty state: If no cards exist in this wallet */}
        {count === 0 && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              onAddCard?.();
            }}
            className={`card ${leatherTheme === "dark" ? "stripe" : leatherTheme === "green" ? "wise" : "gold"}`}
            style={{
              bottom: "40px",
              zIndex: 10,
              cursor: "pointer",
            }}
          >
            <div className="card-inner">
              <div className="card-top">
                <span>{isCards ? "New Card" : "New Account"}</span>
                <div className="chip" />
              </div>
              <div className="card-bottom">
                <div className="card-info">
                  <span className="label">Action</span>
                  <span className="value">+ Click to Add</span>
                </div>
                <div className="card-number-wrapper">
                  <span className="hidden-stars">**** 0000</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Dynamic Cards Stack */}
        {displayRows.map((row, idx) => {
          // Dynamic vertical positioning:
          // Back-most card (idx = 0) has highest bottom; front-most (idx = count - 1) rests at 38px
          const minBottom = 38;
          const maxBottom = Math.min(108, 38 + (count - 1) * 20);
          const step = count > 1 ? (maxBottom - minBottom) / (count - 1) : 0;
          const bottomPx = Math.round(minBottom + (count - 1 - idx) * step);

          // Staggered pop-up metrics: back cards pop higher so all cards fan out cleanly
          const hoverY = -(22 + (count - 1 - idx) * 24);
          const hoverRot = (idx % 2 === 0 ? -1 : 1) * (1.8 + (idx % 3) * 1.1);
          const cardLift = hoverY - 18;

          const theme = getTheme(row, idx);
          const brandTitle = row.cardName || row.issuer || row.bankName || row.institution || row.lender || "Card";
          const holderLabel = isCards ? "Holder" : sectionKey === "accounts" ? "Account" : "Asset";
          const holderValue = (row.cardholder || row.issuer || row.accountType || row.bankName || "STUDIO LLC").toUpperCase();
          const last4 = row.last4 ? String(row.last4) : "4242";
          const fullFakeNumber = `5524 9910 ${last4.padStart(4, "0")}`;

          return (
            <div
              key={row.id}
              onClick={(e) => {
                e.stopPropagation();
                onCardClick?.(row);
              }}
              className={`card ${theme}`}
              style={
                {
                  bottom: `${bottomPx}px`,
                  zIndex: 10 + idx * 4,
                  animationDelay: `${0.1 * (idx + 1)}s`,
                  "--wallet-hover-y": `${hoverY}px`,
                  "--wallet-hover-rot": `${hoverRot}deg`,
                  "--wallet-card-lift": `${cardLift}px`,
                } as React.CSSProperties
              }
              title={`Click to view or edit ${brandTitle}`}
            >
              <div className="card-inner">
                <div className="card-top">
                  <span>
                    {theme === "paypal" ? (
                      <>
                        Pay<b style={{ color: "#0079C1" }}>Pal</b>
                      </>
                    ) : (
                      brandTitle
                    )}
                  </span>
                  <div className="chip" />
                </div>
                <div className="card-bottom">
                  <div className="card-info">
                    <span className="label">{holderLabel}</span>
                    <span className="value">{holderValue}</span>
                  </div>
                  <div className="card-number-wrapper">
                    <span className="hidden-stars">**** {last4}</span>
                    <span className="card-number">{fullFakeNumber}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Front Stitched Leather Pocket */}
        <div className="pocket">
          <svg className="pocket-svg" viewBox="0 0 280 160" fill="none">
            <path
              d="M 0 20 C 0 10, 5 10, 10 10 C 20 10, 25 25, 40 25 L 240 25 C 255 25, 260 10, 270 10 C 275 10, 280 10, 280 20 L 280 120 C 280 155, 260 160, 240 160 L 40 160 C 20 160, 0 155, 0 120 Z"
              fill={themeColors.pocketFill}
            />
            <path
              d="M 8 22 C 8 16, 12 16, 15 16 C 23 16, 27 29, 40 29 L 240 29 C 253 29, 257 16, 265 16 C 268 16, 272 16, 272 22 L 272 120 C 272 150, 255 152, 240 152 L 40 152 C 25 152, 8 152, 8 120 Z"
              stroke={themeColors.stitchStroke}
              strokeWidth="1.5"
              strokeDasharray="6 4"
            />
          </svg>

          {/* Pocket Content (Balance & Eye Reveal Toggle) */}
          <div className="pocket-content">
            <div style={{ position: "relative", height: "24px", width: "100%" }}>
              <div className="balance-stars">******</div>
              <div className="balance-real">{formattedBalance}</div>
            </div>
            <div style={{ color: themeColors.subtextColor, fontSize: "12px", fontWeight: 500 }}>
              {balanceLabel}
            </div>
            <div
              className="eye-icon-wrapper"
              onClick={(e) => {
                e.stopPropagation();
                setIsRevealed((prev) => !prev);
              }}
              title={isRevealed ? "Hide balance" : "Click to keep balance revealed"}
            >
              <svg
                className="eye-icon eye-slash"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8z" />
                <circle cx="12" cy="12" r="3" />
                <line x1="3" y1="3" x2="21" y2="21" />
              </svg>
              <svg
                className="eye-icon eye-open"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
