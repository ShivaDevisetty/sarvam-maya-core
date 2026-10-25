"use client";

import React from "react";

export interface FolderIconProps {
  title?: string;
  count?: string | number;
  checked?: boolean;
  defaultChecked?: boolean;
  onToggle?: (checked: boolean) => void;
  className?: string;
  size?: "xs" | "sm" | "md" | "lg" | "custom";
  fontSize?: string;
  iconOnly?: boolean;
  style?: React.CSSProperties;
  colorTheme?: {
    back1?: string;
    back2?: string;
    front1?: string;
    front2?: string;
    edge?: string;
  };
}

export function FolderIcon({
  title = "Documents",
  count,
  checked: controlledChecked,
  defaultChecked = false,
  onToggle,
  className = "",
  size = "md",
  fontSize,
  iconOnly = false,
  style,
  colorTheme,
}: FolderIconProps) {
  const [internalChecked, setInternalChecked] = React.useState(defaultChecked);
  const isChecked = controlledChecked !== undefined ? controlledChecked : internalChecked;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (controlledChecked === undefined) {
      setInternalChecked(e.target.checked);
    }
    onToggle?.(e.target.checked);
  };
  // Preset font-sizes to scale the em-based folder nicely
  const computedFontSize =
    fontSize ||
    (size === "xs"
      ? "2.75px" // compact ~44px icon
      : size === "sm"
      ? "5.5px" // ~88px card badge
      : size === "md"
      ? "10px" // 160px card
      : "16px"); // full 256px spec

  const customStyle: React.CSSProperties = {
    ...(computedFontSize ? { fontSize: computedFontSize } : {}),
    ...style,
    ...(colorTheme?.back1 && ({ "--folder-back-1": colorTheme.back1 } as any)),
    ...(colorTheme?.back2 && ({ "--folder-back-2": colorTheme.back2 } as any)),
    ...(colorTheme?.front1 && ({ "--folder-front-1": colorTheme.front1 } as any)),
    ...(colorTheme?.front2 && ({ "--folder-front-2": colorTheme.front2 } as any)),
    ...(colorTheme?.edge && ({ "--folder-edge": colorTheme.edge } as any)),
  };

  const countDisplay =
    typeof count === "number"
      ? `${count} ${count === 1 ? "item" : "items"}`
      : count;

  return (
    <label className={`folder ${className}`} style={customStyle}>
      <input
        type="checkbox"
        className="folder__toggle"
        aria-label={`Open ${title}`}
        checked={isChecked}
        onChange={handleChange}
      />
      <span className="folder__shape">
        <span className="folder__back"></span>
        <span className="folder__papers">
          <span className="paper paper--1"></span>
          <span className="paper paper--2"></span>
          <span className="paper paper--3"></span>
        </span>
        <span className="folder__front"></span>
      </span>
      {!iconOnly && (
        <span className="folder__meta">
          <span className="folder__title">{title}</span>
          {countDisplay !== undefined && (
            <span className="folder__count">{countDisplay}</span>
          )}
        </span>
      )}
    </label>
  );
}
