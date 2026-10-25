"use client";

import React from "react";
import { Save } from "lucide-react";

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
  return (
    <div className={`mb-5 ${className}`}>
      {title && (
        <div className="mb-2 px-1">
          <h2 className="text-sm font-semibold text-fg tracking-tight">{title}</h2>
          {description && <p className="text-xs text-muted mt-0.5">{description}</p>}
        </div>
      )}
      <div className="overflow-hidden rounded-2xl border border-line bg-surface/85 shadow-sm backdrop-blur-md">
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
      className={`relative inline-flex h-8 w-[52px] shrink-0 cursor-pointer items-center rounded-full border-2 transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
        checked ? "border-accent bg-accent" : "border-gray-500 bg-surface-muted"
      } ${disabled ? "opacity-40 cursor-not-allowed" : ""}`}
    >
      {/* Material 3 switch (Cashew): small outlined thumb when off, large on-accent thumb when on. */}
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
}: {
  label: string;
  name: string;
  defaultValue?: string;
  type?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
}) {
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
        className="rounded-xl border border-line bg-surface-muted/60 px-3 py-2 text-sm text-fg outline-none transition focus:border-accent focus:ring-1 focus:ring-accent disabled:cursor-not-allowed disabled:opacity-60"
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
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-xs font-medium text-muted">{label}</span>
      <select
        name={name}
        defaultValue={value}
        className="rounded-xl border border-line bg-surface-muted/60 px-3 py-2 text-sm text-fg outline-none transition focus:border-accent focus:ring-1 focus:ring-accent"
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

export function MacSaveButton({ saving, label = "Save Changes" }: { saving: boolean; label?: string }) {
  return (
    <button
      type="submit"
      disabled={saving}
      className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-on-accent shadow-sm transition hover:opacity-90 disabled:opacity-50"
    >
      <Save size={15} />
      {saving ? "Saving..." : label}
    </button>
  );
}

