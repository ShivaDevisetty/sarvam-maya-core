"use client";

import React, { useState } from "react";
import { Pencil, Trash2, FileText, Lock, ExternalLink } from "lucide-react";
import type { Row, Option, Field } from "@/lib/bankingSections";
import { formatMoney } from "@/lib/bankingSections";

// Base64 images from user's provided specification
const CHIP_IMAGE_BASE64 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADIAAAAyCAMAAAAp4XiDAAAABGdBTUEAALGPC/xhBQAAACBjSFJN" +
  "AAB6JgAAgIQAAPoAAACA6AAAdTAAAOpgAAA6mAAAF3CculE8AAAB6VBMVEUAAACNcTiVeUKVeUOY" +
  "fEaafEeUeUSYfEWZfEaykleyklaXe0SWekSZZjOYfEWYe0WXfUWXe0WcgEicfkiXe0SVekSXekSW" +
  "ekKYe0a9nF67m12ZfUWUeEaXfESVekOdgEmVeUWWekSniU+VeUKVeUOrjFKYfEWliE6WeESZe0GS" +
  "e0WYfES7ml2Xe0WXeESUeEOWfEWcf0eWfESXe0SXfEWYekSVeUKXfEWxklawkVaZfEWWekOUekOW" +
  "ekSYfESZe0eXekWYfEWZe0WZe0eVeUSWeETAnmDCoWLJpmbxy4P1zoXwyoLIpWbjvXjivnjgu3bf" +
  "u3beunWvkFWxkle/nmDivXiWekTnwXvkwHrCoWOuj1SXe0TEo2TDo2PlwHratnKZfEbQrWvPrWua" +
  "fUfbt3PJp2agg0v0zYX0zYSfgkvKp2frxX7mwHrlv3rsxn/yzIPgvHfduXWXe0XuyIDzzISsjVO1" +
  "lVm0lFitjVPzzIPqxX7duna0lVncuHTLqGjvyIHeuXXxyYGZfUayk1iyk1e2lln1zYTEomO2llrb" +
  "tnOafkjFpGSbfkfZtXLhvHfkv3nqxH3mwXujhU3KqWizlFilh06khk2fgkqsjlPHpWXJp2erjVOh" +
  "g0yWe0SliE+XekShhEvAn2D///+gx8TWAAAARnRSTlMACVCTtsRl7Pv7+vxkBab7pZv5+ZlL/UnU" +
  "/f3SJCVe+Fx39naA9/75XSMh0/3SSkia+pil/KRj7Pr662JPkrbP7OLQ0JFOijI1MwAAAAFiS0dE" +
  "orDd34wAAAAJcEhZcwAACxMAAAsTAQCanBgAAAAHdElNRQfnAg0IDx2lsiuJAAACLElEQVRIx2Ng" +
  "GAXkAUYmZhZWPICFmYkRVQcbOwenmzse4MbFzc6DpIGXj8PD04sA8PbhF+CFaxEU8iWkAQT8hEVg" +
  "OkTF/InR4eUVICYO1SIhCRMLDAoKDvFDVhUaEhwUFAjjSUlDdMiEhcOEItzdI6OiYxA6YqODIt3d" +
  "I2DcuDBZsBY5eVTr4xMSYcyk5BRUOXkFsBZFJTQnp6alQxgZmVloUkrKYC0qqmji2WE5EEZuWB6a" +
  "lKoKdi35YQUQRkFYPpFaCouKIYzi6EDitJSUlsGY5RWVRGjJLyxNy4ZxqtIqqvOxaVELQwZFZdkI" +
  "JVU1RSiSalAt6rUwUBdWG1CP6pT6gNqwOrgCdQyHNYR5YQFhDXj8MiK1IAeyN6aORiyBjByVTc0F" +
  "qBoKWpqwRCVSgilOaY2OaUPw29qjOzqLvTAchpos47u6EZyYnngUSRwpuTe6D+6qaFQdOPNLRzOM" +
  "1dzhRZyW+CZouHk3dWLXglFcFIflQhj9YWjJGlZcaKAVSvjyPrRQ0oQVKDAQHlYFYUwIm4gqExGm" +
  "BSkutaVQJeomwViTJqPK6OhCy2Q9sQBk8cY0DxjTJw0lAQWK6cOKfgNhpKK7ZMpUeF3jPa28BCET" +
  "amiEqJKM+X1gxvWXpoUjVIVPnwErw71nmpgiqiQGBjNzbgs3j1nus+fMndc+Cwm0T52/oNR9lsdC" +
  "S24ra7Tq1cbWjpXV3sHRCb1idXZ0sGdltXNxRateRwHRAACYHutzk/2I5QAAACV0RVh0ZGF0ZTpj" +
  "cmVhdGUAMjAyMy0wMi0xM1QwODoxNToyOSswMDowMEUnN7UAAAAldEVYdGRhdGU6bW9kaWZ5ADIw" +
  "MjMtMDItMTNUMDg6MTU6MjkrMDA6MDA0eo8JAAAAKHRFWHRkYXRlOnRpbWVzdGFtcAAyMDIzLTAy" +
  "LTEzVDA4OjE1OjI5KzAwOjAwY2+u1gAAAABJRU5ErkJggg==";

const CONTACTLESS_IMAGE_BASE64 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADIAAAAyCAQAAAC0NkA6AAAABGdBTUEAALGPC/xhBQAAACBjSFJN" +
  "AAB6JgAAgIQAAPoAAACA6AAAdTAAAOpgAAA6mAAAF3CculE8AAAAAmJLR0QA/4ePzL8AAAAJcEhZ" +
  "cwAACxMAAAsTAQCanBgAAAAHdElNRQfnAg0IEzgIwaKTAAADDklEQVRYw+1XS0iUURQ+f5qPyjQf" +
  "lGRFEEFK76koKGxRbWyVVLSOgsCgwjZBJJYuKogSIoOonUK4q3U0WVBWFPZYiIE6kuArG3VGzK/F" +
  "fPeMM/MLt99/NuHdfPd888/57jn3nvsQWWj/VcMlvMMd5KRTogqx9iCdIjUUmcGR9ImUYowyP3xN" +
  "GQJoRLVaZ2DaZf8kyjEJALhI28ELioyiwC+Rc3QZwRYyO/DH51hQgWm6DMIh10KmD4u9O16K49it" +
  "VoPOAmcGAWWOepXIRScAoJZ2Frro8oN+EyTT6lWkkg6msZfMSR35QTJmjU0g15tIGSJ08ZZMJkJk" +
  "HpNZgSkyXosS13TkJpZ62mPIJvOSzC1bp8vRhhCakEk7G9/o4gmZdbpsTcKu0m63FbnBP9Qrc15z" +
  "bkbemfgNDtEOI8NO5L5O9VYyRYgmJayZ9nPaxZrSjW4+F6Uw9yQqIiIZwhp2huQTf6OIvCZyGM6g" +
  "DJBZbyXifJXr7FZjGXsdxADxI7HUJFB6iWvsIhFpkoiIiGTJfjJfiCuJg2ZEspq9EHGVpYgzKqwJ" +
  "qSAOEwuJQ/pxPvE3cYltJCLdxBLiSKKIE5HxJKcTRNeadxfhDiuYw44zVs1dxKwRk/uCxIiQkxKB" +
  "sSctRVAge9g1E15EHE6yRUaJecRxcWlukdRIbGFOSZCMWQA/iWauIP3slREHXPyliqBcrrD71Amz" +
  "Z+rD1Mt2Yr8TZc/UR4/YtFnbijnHi3UrN9vKQ9rPaJf867ZiaqDB+czeKYmd3pNa6fuI75MiC0uX" +
  "XSR5aEMf7s7a6r/PudVXkjFb/SsrCRfROk0Fx6+H1i9kkTGn/E1vEmt1m089fh+RKdQ5O+xNJPUi" +
  "cUIjO0Dm7HwvErEr0YxeibL1StSh37STafE4I7zcBdRq1DiOkdmlTJVnkQTBTS7X1FYyvfO4piaI" +
  "nKbDCDaT2anLudYXCRFsQBgAcIF2/Okwgvz5+Z4tsw118dzruvIvjhTB+HOuWy8UvovEH6beitBK" +
  "xDyxm9MmISKCWrzB7bSlaqGlsf0FC0gMjzTg6GgAAAAldEVYdGRhdGU6Y3JlYXRlADIwMjMtMDIt" +
  "MTNUMDg6MTk6NTYrMDA6MDCjlq7LAAAAJXRFWHRkYXRlOm1vZGlmeQAyMDIzLTAyLTEzVDA4OjE5" +
  "OjU2KzAwOjAw0ssWdwAAACh0RVh0ZGF0ZTp0aW1lc3RhbXAAMjAyMy0wMi0xM1QwODoxOTo1Nisw" +
  "MDowMIXeN6gAAAAASUVORK5CYII=";

export interface FlipCreditCardProps {
  row: Row;
  sectionKey: "cards" | "accounts" | string;
  currency?: string;
  onEdit: (row: Row) => void;
  onDelete: (row: Row) => void;
  onToggleDocs?: (rowId: string) => void;
  docsOpen?: boolean;
  renderDocs?: React.ReactNode;
  renderSecrets?: React.ReactNode;
}

export function FlipCreditCard({
  row,
  sectionKey,
  currency = "USD",
  onEdit,
  onDelete,
  onToggleDocs,
  docsOpen = false,
  renderDocs,
  renderSecrets,
}: FlipCreditCardProps) {
  const [isFlipped, setIsFlipped] = useState(false);

  const isCards = sectionKey === "cards";
  const nameStr = `${row.cardName || ""} ${row.issuer || ""} ${row.bankName || ""}`.toLowerCase();

  // Detect card network brand
  let brandName = "MASTERCARD";
  let brandTheme = "theme-mastercard";
  let networkLogo = (
    <svg className="logo" xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 48 48">
      <path fill="#ff9800" d="M32 10A14 14 0 1 0 32 38A14 14 0 1 0 32 10Z" />
      <path fill="#d50000" d="M16 10A14 14 0 1 0 16 38A14 14 0 1 0 16 10Z" />
      <path
        fill="#ff3d00"
        d="M18,24c0,4.755,2.376,8.95,6,11.48c3.624-2.53,6-6.725,6-11.48s-2.376-8.95-6-11.48 C20.376,15.05,18,19.245,18,24z"
      />
    </svg>
  );

  if (nameStr.includes("visa")) {
    brandName = "VISA";
    brandTheme = "theme-visa";
    networkLogo = (
      <svg className="logo" width="38" height="24" viewBox="0 0 48 16" fill="none">
        <text x="0" y="14" fill="#ffffff" fontWeight="bold" fontStyle="italic" fontSize="16" letterSpacing="1">
          VISA
        </text>
      </svg>
    );
  } else if (nameStr.includes("amex") || nameStr.includes("american express")) {
    brandName = "AMEX";
    brandTheme = "theme-amex";
    networkLogo = (
      <svg className="logo" width="42" height="24" viewBox="0 0 50 16" fill="none">
        <rect width="50" height="16" rx="2" fill="#007bc1" />
        <text x="5" y="12" fill="#ffffff" fontWeight="bold" fontSize="9" letterSpacing="0.5">
          AMEX
        </text>
      </svg>
    );
  } else if (nameStr.includes("sapphire") || nameStr.includes("chase")) {
    brandTheme = "theme-sapphire";
  } else if (nameStr.includes("fidelity") || nameStr.includes("emerald")) {
    brandTheme = "theme-emerald";
  }

  // Display details
  const cardTitle = row.cardName || row.bankName || "Debit Card";
  const cardSubtitle = [row.issuer, row.last4 && `••${row.last4}`, row.accountType].filter(Boolean).join(" · ");
  const cardHolder = (row.cardholder || row.accountHolder || row.issuer || "CARDHOLDER").toUpperCase();

  const last4 = row.last4 ? String(row.last4) : "4242";
  const maskedCardNumber = `•••• •••• •••• ${last4}`;

  // Formatted expiry date: "MM/YY" -> "MM / YY"
  const rawExpiry = row.expiration || "12/28";
  const formattedExpiry = rawExpiry.includes("/") ? rawExpiry.replace("/", " / ") : "12 / 28";

  // Financial calculations
  const balance = typeof row.currentBalance === "number" ? row.currentBalance : parseFloat(row.currentBalance) || 0;
  const balanceFormatted = formatMoney(balance, row.currency ?? currency);

  const limit = typeof row.creditLimit === "number" ? row.creditLimit : parseFloat(row.creditLimit) || 0;
  const utilization = limit > 0 ? Math.round((balance / limit) * 100) : null;
  const availableCredit = limit > 0 ? limit - balance : null;

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-surface-muted bg-surface p-5 shadow-[0_16px_40px_rgba(86,76,150,0.10)] transition hover:shadow-lg">
      {/* Header bar: Title, Subtitle, and Action Buttons (Edit, Docs, Delete) */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold">{cardTitle}</h2>
          <p className="truncate text-xs text-gray-500">{cardSubtitle}</p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {onToggleDocs && (
            <button
              onClick={() => onToggleDocs(row.id)}
              aria-label={`Documents for ${cardTitle}`}
              className={`rounded-lg p-2 transition hover:bg-surface-muted hover:text-accent ${
                docsOpen ? "text-accent" : "text-gray-500"
              }`}
              title="View Documents"
            >
              <FileText size={16} />
            </button>
          )}

          {/* Edit button */}
          <button
            onClick={() => onEdit(row)}
            aria-label={`Edit ${cardTitle}`}
            className="flex items-center gap-1 rounded-lg p-2 text-gray-500 transition hover:bg-surface-muted hover:text-accent"
            title="Edit Card Details"
          >
            <Pencil size={16} />
            <span className="hidden text-xs font-semibold sm:inline">Edit</span>
          </button>

          {/* Delete button */}
          <button
            onClick={() => onDelete(row)}
            aria-label={`Delete ${cardTitle}`}
            className="rounded-lg p-2 text-gray-500 transition hover:bg-surface-muted hover:text-red-600"
            title="Delete Card"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {/* 3D Interactive Flip Card */}
      <div className="flex justify-center py-1">
        <div
          className={`flip-card ${isFlipped ? "flip-card--flipped" : ""}`}
          onClick={() => setIsFlipped((prev) => !prev)}
          title="Hover or tap to flip card"
        >
          <div className="flip-card-inner">
            {/* Front of Card */}
            <div className={`flip-card-front ${brandTheme}`}>
              <p className="heading_8264">{brandName}</p>

              {/* Network Logo */}
              {networkLogo}

              {/* EMV Chip */}
              <svg className="chip" viewBox="0 0 50 50">
                <image href={CHIP_IMAGE_BASE64} width="50" height="50" x="0" y="0" />
              </svg>

              {/* Contactless Wave */}
              <svg className="contactless" viewBox="0 0 50 50">
                <image href={CONTACTLESS_IMAGE_BASE64} width="50" height="50" x="0" y="0" />
              </svg>

              {/* Card Number */}
              <p className="number">{maskedCardNumber}</p>

              {/* Expiration date */}
              <div className="valid_thru_wrapper">
                <span className="valid_thru">
                  GOOD
                  <br />
                  THRU
                </span>
                <span className="date_8264">{formattedExpiry}</span>
              </div>

              {/* Cardholder Name */}
              <p className="name">{cardHolder}</p>
            </div>

            {/* Back of Card */}
            <div className="flip-card-back">
              <span className="flip-hint">tap to flip</span>

              {/* Magnetic Stripe */}
              <div className="strip" />

              {/* Signature Panel & CVV */}
              <div className="back-signature-row">
                <div className="mstrip">
                  <span className="text-[9px] italic text-slate-400">Authorized Signature</span>
                </div>
                <div className="sstrip">
                  <p className="code">***</p>
                </div>
              </div>

              {/* Fine Print / Customer Service */}
              <p className="back-notice">
                {row.customerService ? `Customer Service: ${row.customerService} · ` : ""}
                This card is property of issuer. Found cards return to nearest branch. Not valid unless signed.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Financial Metrics & Details */}
      <div className="flex flex-col gap-3 border-t border-surface-muted pt-3">
        <div className="flex items-baseline justify-between">
          <span className="text-xs text-gray-500">
            {isCards ? "Balance owed" : "Current balance"}
          </span>
          <span className={`text-2xl font-bold tracking-tight ${balance < 0 ? "text-red-600" : ""}`}>
            {balanceFormatted}
          </span>
        </div>

        {/* Credit card limit and utilization bar */}
        {isCards && limit > 0 && (
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-gray-500">
                Limit: {formatMoney(limit, row.currency ?? currency)}
              </span>
              <span
                className={`font-semibold ${
                  (utilization ?? 0) > 70
                    ? "text-red-600"
                    : (utilization ?? 0) > 30
                    ? "text-amber-600"
                    : "text-emerald-600"
                }`}
              >
                {utilization}% used
              </span>
            </div>
            {/* Utilization progress bar */}
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  (utilization ?? 0) > 70
                    ? "bg-red-500"
                    : (utilization ?? 0) > 30
                    ? "bg-amber-500"
                    : "bg-emerald-500"
                }`}
                style={{ width: `${Math.min(100, Math.max(2, utilization ?? 0))}%` }}
              />
            </div>
            {availableCredit !== null && (
              <span className="text-[11px] text-gray-400">
                {formatMoney(availableCredit, row.currency ?? currency)} available
              </span>
            )}
          </div>
        )}

        {/* Supplementary fields (APR, Autopay, Website, etc.) */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
          {row.apr !== undefined && row.apr !== null && (
            <div>
              <dt className="text-gray-500">APR</dt>
              <dd className="font-medium">{row.apr}%</dd>
            </div>
          )}

          {row.apy !== undefined && row.apy !== null && (
            <div>
              <dt className="text-gray-500">APY / Rate</dt>
              <dd className="font-medium text-emerald-600">{row.apy}%</dd>
            </div>
          )}

          {row.autopay && (
            <div>
              <dt className="text-gray-500">Autopay</dt>
              <dd className="font-medium capitalize">{String(row.autopay).replace(/_/g, " ")}</dd>
            </div>
          )}

          {row.paymentDueDay && (
            <div>
              <dt className="text-gray-500">Payment Due</dt>
              <dd className="font-medium">Day {row.paymentDueDay} of month</dd>
            </div>
          )}

          {row.website && (
            <div>
              <dt className="text-gray-500">Bank Portal</dt>
              <dd className="truncate font-medium">
                <a
                  href={row.website}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1 text-accent hover:underline"
                >
                  Visit <ExternalLink size={11} />
                </a>
              </dd>
            </div>
          )}
        </div>

        {/* Encrypted / Secret Fields */}
        {renderSecrets && <div className="mt-1">{renderSecrets}</div>}

        {/* Notes */}
        {row.notes && <p className="text-xs text-gray-400 italic">{row.notes}</p>}

        {/* Expandable Documents */}
        {docsOpen && renderDocs && <div className="mt-2">{renderDocs}</div>}
      </div>
    </div>
  );
}
