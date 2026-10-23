"use client";

import React, { useState } from "react";
import type { Row } from "@/lib/bankingSections";
import { formatMoney } from "@/lib/bankingSections";

export interface InteractiveWalletProps {
  title?: string;
  rows: Row[];
  sectionKey: "cards" | "accounts" | string;
  leatherTheme?: "dark" | "green" | "cognac" | "midnight" | "hunter" | string;
  currency?: string;
  totalBalanceOverride?: number;
  balanceLabel?: string;
  isActive?: boolean;
  onWalletClick?: () => void;
  onCardClick?: (row: Row) => void;
  onAddCard?: () => void;
  className?: string;
}

export function InteractiveWallet({
  title,
  rows,
  sectionKey,
  leatherTheme = "green",
  currency = "USD",
  totalBalanceOverride,
  balanceLabel: customBalanceLabel,
  isActive = false,
  onWalletClick,
  onCardClick,
  onAddCard,
  className = "",
}: InteractiveWalletProps) {
  const [isRevealed, setIsRevealed] = useState(false);

  // Total balance computation
  const computedBalance = rows.reduce((sum, r) => {
    const val = typeof r.currentBalance === "number" ? r.currentBalance : parseFloat(r.currentBalance) || 0;
    return sum + val;
  }, 0);

  const finalBalance = totalBalanceOverride !== undefined ? totalBalanceOverride : computedBalance;
  const formattedBalance = formatMoney(finalBalance, currency);

  const isCards = sectionKey === "cards";
  const balanceLabel = customBalanceLabel || (isCards ? "Total Balance Owed" : "Total Balance");

  // Leather theme colors
  const getLeatherStyles = () => {
    switch (leatherTheme) {
      case "dark":
      case "midnight":
        return {
          pocketFill: "#14171f",
          pocketStroke: "#2b3240",
          pocketLabel: "#7a8a9e",
          backBg: "linear-gradient(180deg, #101217 0%, #171b24 100%)",
        };
      case "cognac":
        return {
          pocketFill: "#3b2014",
          pocketStroke: "#623824",
          pocketLabel: "#b88365",
          backBg: "linear-gradient(180deg, #2b170e 0%, #4a2819 100%)",
        };
      case "green":
      case "hunter":
      default:
        return {
          pocketFill: "#1e341e",
          pocketStroke: "#3d5635",
          pocketLabel: "#698263",
          backBg: "linear-gradient(180deg, #172717 0%, #253e25 100%)",
        };
    }
  };

  const leather = getLeatherStyles();

  // Pick or assign a theme for each card
  const getTheme = (row: Row, index: number): string => {
    const name = `${row.cardName || ""} ${row.issuer || ""} ${row.bankName || ""}`.toLowerCase();
    if (name.includes("stripe")) return "stripe";
    if (name.includes("wise")) return "wise";
    if (name.includes("paypal")) return "paypal";
    if (name.includes("apple") || name.includes("titanium") || name.includes("black")) return "titanium";
    if (name.includes("amex") || name.includes("gold") || name.includes("express")) return "gold";
    if (name.includes("sapphire") || name.includes("chase") || name.includes("blue")) return "sapphire";
    if (name.includes("emerald") || name.includes("fidelity") || name.includes("green")) return "emerald";
    if (name.includes("rose") || name.includes("citi") || name.includes("red")) return "rose";

    const presets = ["stripe", "wise", "paypal", "sapphire", "gold", "titanium", "emerald", "rose"];
    return presets[index % presets.length];
  };

  // Limit rendering to up to 8 stacked cards so it stays sharp and performant
  const displayRows = rows.slice(0, 8);
  const count = displayRows.length;

  return (
    <div 
      className={`flex flex-col items-center justify-center py-2 ${className}`}
      onClick={onWalletClick}
    >
      {title && (
        <div className="mb-2 flex items-center justify-between w-[280px] px-1">
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-gray-400">
            {title}
          </span>
          <span className="text-[11px] font-mono text-gray-500">
            {rows.length} {rows.length === 1 ? "card" : "cards"}
          </span>
        </div>
      )}

      <div
        className={`wallet ${isRevealed ? "wallet--revealed" : ""} ${
          isActive ? "ring-2 ring-accent/40 rounded-[28px]" : ""
        }`}
        role="region"
        aria-label={`${balanceLabel} Leather Wallet`}
      >
        {/* Back leather container */}
        <div 
          className="wallet-back" 
          style={{ background: leather.backBg }}
        />

        {/* Empty state: If no cards exist yet */}
        {count === 0 && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              onAddCard?.();
            }}
            className="card stripe"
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
          const minBottom = 38;
          const maxBottom = Math.min(108, 38 + (count - 1) * 20);
          const step = count > 1 ? (maxBottom - minBottom) / (count - 1) : 0;
          const bottomPx = Math.round(minBottom + (count - 1 - idx) * step);

          const hoverY = -(22 + (count - 1 - idx) * 24);
          const hoverRot = (idx % 2 === 0 ? -1 : 1) * (1.8 + (idx % 3) * 1.1);
          const cardLift = hoverY - 18;

          const theme = getTheme(row, idx);
          const brandTitle = row.cardName || row.issuer || row.bankName || "Card";
          const holderLabel = isCards ? "Holder" : "Account";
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
              fill={leather.pocketFill}
            />
            <path
              d="M 8 22 C 8 16, 12 16, 15 16 C 23 16, 27 29, 40 29 L 240 29 C 253 29, 257 16, 265 16 C 268 16, 272 16, 272 22 L 272 120 C 272 150, 255 152, 240 152 L 40 152 C 25 152, 8 152, 8 120 Z"
              stroke={leather.pocketStroke}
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
            <div style={{ color: leather.pocketLabel, fontSize: "12px", fontWeight: 500 }}>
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
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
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
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
