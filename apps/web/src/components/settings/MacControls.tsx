"use client";

import React, { createContext, useContext } from "react";
import Link from "next/link";
import { ArrowLeft, Save, type LucideIcon } from "@/components/icons/lucide";

// Settings' look (since 2026-11-20, the owner's choice): every section is one More-style panel, a tinted title bar
// over accent headings and flush icon rows. Inside a SettingsPanel, MacCard draws as such a heading and MacRow as such a
// row; anywhere else (the Account page, the install prompt) they keep their card look.
const InPanel = createContext(false);
export const useInSettingsPanel = () => useContext(InPanel);

export function SettingsPanel({ title, onBack, children }: { title: string; onBack?: () => void; children: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-card bg-container/20 shadow-card">
      <div className="relative bg-container/60 px-14 py-4 text-center">
        {onBack && (
          <button type="button" onClick={onBack} aria-label="Back" className="absolute start-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full hover:bg-container">
            <ArrowLeft size={20} />
          </button>
        )}
        <h2 className="text-2xl font-bold text-fg">{title}</h2>
      </div>
      <InPanel.Provider value={true}>
        <div className="pb-3">{children}</div>
      </InPanel.Provider>
    </div>
  );
}

// A row in the panel's style with an icon at the left: a link, a button or plain text, with an optional control.
export function ActionRow({ icon: Icon, title, sub, right, onClick, href, indent }: {
  icon: LucideIcon; title: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode;
  onClick?: () => void; href?: string; indent?: boolean;
}) {
  const body = (
    <>
      <Icon size={26} className="shrink-0 text-fg/75" />
      <span className="min-w-0 flex-1">
        <span className={`block font-bold text-fg ${indent ? "text-[15px]" : "text-base"}`}>{title}</span>
        {sub && <span className="mt-0.5 block text-[13px] text-muted">{sub}</span>}
      </span>
      {right}
    </>
  );
  const cls = `flex w-full items-center gap-5 py-3.5 pe-5 text-start sm:pe-10 ${indent ? "ps-14 sm:ps-20" : "ps-5 sm:ps-10"}`;
  if (href) return <Link href={href} scroll={false} onClick={onClick} className={`${cls} transition-colors hover:bg-container/30`}>{body}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={`${cls} transition-colors hover:bg-container/30`}>{body}</button>;
  return <div className={cls}>{body}</div>;
}

// Something the app can't do yet (the Telegram-style Settings, 2026-12-04): shown so people know it's missing, greyed, with
// the reason, and nothing to focus or tap.
export function UnavailableRow({ icon: Icon, title, reason }: { icon: LucideIcon; title: string; reason: string }) {
  return (
    <div className="flex w-full items-center gap-5 py-3.5 ps-5 pe-5 sm:ps-10 sm:pe-10">
      <Icon size={26} className="shrink-0 text-muted" />
      <span className="min-w-0 flex-1">
        <span className="block break-words text-base font-semibold text-muted">{title}</span>
        <span className="mt-0.5 block break-words text-[13px] text-muted">{reason}</span>
      </span>
      <span className="shrink-0 rounded-full border border-dashed border-muted px-2.5 py-0.5 text-xs text-muted">Not available</span>
    </div>
  );
}

export function MacCard({
  title,
  description,
  children,
  className = "",
}: {
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const inPanel = useContext(InPanel);
  if (inPanel) {
    return (
      <section className={className}>
        {title && (
          <div className="pb-1 ps-5 pe-5 pt-4 sm:ps-10">
            <h3 className="text-sm font-bold text-accent">{title}</h3>
            {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
          </div>
        )}
        <div>{children}</div>
      </section>
    );
  }
  return (
    <div className={`mb-5 ${className}`}>
      {title && (
        <div className="mb-2 px-1">
          <h2 className="text-base font-semibold text-fg">{title}</h2>
          {description && <p className="text-sm text-muted mt-0.5">{description}</p>}
        </div>
      )}
      <div className="overflow-hidden rounded-card bg-surface shadow-md">
        {children}
      </div>
    </div>
  );
}

export function MacRow({
  label,
  sub,
  children,
  className = "",
  onClick,
}: {
  label: React.ReactNode;
  sub?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const inPanel = useContext(InPanel);
  if (inPanel) {
    return (
      <div onClick={onClick} className={`flex items-center justify-between gap-4 py-3.5 ps-5 pe-5 sm:ps-10 sm:pe-10 ${onClick ? "cursor-pointer transition-colors hover:bg-container/30" : ""} ${className}`}>
        <div className="min-w-0 flex-1">
          <div className="text-base font-bold text-fg">{label}</div>
          {sub && <div className="mt-0.5 text-[13px] leading-relaxed text-muted">{sub}</div>}
        </div>
        {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
      </div>
    );
  }
  return (
    <div
      onClick={onClick}
      className={`flex items-center justify-between gap-4 border-b border-line/45 px-4 py-3.5 text-sm last:border-b-0 ${
        onClick ? "cursor-pointer hover:bg-surface-muted/40 transition-colors" : ""
      } ${className}`}
    >
      <div className="min-w-0 flex-1">
        <div className="font-medium text-fg text-sm">{label}</div>
        {sub && <div className="text-xs text-muted mt-0.5 leading-relaxed">{sub}</div>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}

export function MacToggle({
  checked,
  onChange,
  disabled,
  name,
  id,
  "aria-label": ariaLabel,
}: {
  checked: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
  name?: string;
  id?: string;
  "aria-label"?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      id={id}
      name={name}
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange && onChange(!checked)}
      className={`hit-44 relative inline-flex h-8 w-[52px] shrink-0 cursor-pointer items-center rounded-full border-2 transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
        checked ? "border-accent bg-accent" : "border-gray-500 bg-surface-muted"
      } ${disabled ? "opacity-40 cursor-not-allowed" : ""}`}
    >
      {/* Sarvix switch: small outlined thumb when off, large on-accent thumb when on. */}
      <span
        aria-hidden="true"
        className={`pointer-events-none inline-block transform rounded-full transition-all duration-200 ease-in-out ${
          checked ? "h-6 w-6 translate-x-[22px] bg-on-accent" : "h-4 w-4 translate-x-[6px] bg-gray-500"
        }`}
      />
    </button>
  );
}

export function MacField({
  label,
  name,
  defaultValue,
  type = "text",
  placeholder,
  disabled,
  required,
  autoComplete,
  onChange,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  type?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  autoComplete?: string;
  onChange?: (value: string) => void;
}) {
  const inPanel = useContext(InPanel);
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-xs font-medium text-muted">{label}</span>
      <input
        name={name}
        type={type}
        defaultValue={defaultValue}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        autoComplete={autoComplete}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        className={`rounded-[15px] ${inPanel ? "bg-surface" : "bg-surface-muted"} px-4 py-3 text-sm text-fg outline-none transition focus:ring-2 focus:ring-accent disabled:cursor-not-allowed disabled:opacity-60`}
      />
    </label>
  );
}

export function MacSelect({
  label,
  name,
  value,
  options,
}: {
  label: string;
  name: string;
  value: string;
  options: string[];
}) {
  const inPanel = useContext(InPanel);
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-xs font-medium text-muted">{label}</span>
      <select
        name={name}
        defaultValue={value}
        className={`rounded-[15px] ${inPanel ? "bg-surface" : "bg-surface-muted"} px-4 py-3 text-sm text-fg outline-none transition focus:ring-2 focus:ring-accent`}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

export function MacSaveButton({
  saving,
  label = "Save Changes",
  onClick,
  type = "submit",
}: {
  saving: boolean;
  label?: string;
  onClick?: () => void;
  type?: "button" | "submit";
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={saving}
      className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-3 text-sm font-semibold text-on-accent transition disabled:opacity-50"
    >
      <Save size={15} />
      {saving ? "Saving..." : label}
    </button>
  );
}

