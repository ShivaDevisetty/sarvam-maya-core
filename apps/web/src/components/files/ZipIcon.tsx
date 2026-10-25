"use client";

import React from "react";

export interface ZipIconProps {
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
}

export function ZipIcon({
  title = "ZIP",
  count,
  checked: controlledChecked,
  defaultChecked = false,
  onToggle,
  className = "",
  size = "md",
  fontSize,
  iconOnly = false,
  style,
}: ZipIconProps) {
  const [internalChecked, setInternalChecked] = React.useState(defaultChecked);
  const isChecked = controlledChecked !== undefined ? controlledChecked : internalChecked;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (controlledChecked === undefined) {
      setInternalChecked(e.target.checked);
    }
    onToggle?.(e.target.checked);
  };

  // Preset font-sizes to scale the em-based design cleanly
  const computedFontSize =
    fontSize ||
    (size === "xs"
      ? "3.5px" // ~44px compact icon
      : size === "sm"
      ? "6.4px" // ~80px card badge
      : size === "md"
      ? "11px" // ~138px card
      : "16px"); // 200px full showcase

  const customStyle: React.CSSProperties = {
    ...(computedFontSize ? { fontSize: computedFontSize } : {}),
    ...style,
  };

  const countDisplay =
    typeof count === "number"
      ? `${count} ${count === 1 ? "item" : "items"}`
      : count;

  return (
    <label
      className={`zip-widget ${isChecked ? "zip-widget--active" : ""} ${className}`}
      style={customStyle}
    >
      <input
        type="checkbox"
        className="zip-widget__toggle"
        aria-label={`Open ${title}`}
        checked={isChecked}
        onChange={handleChange}
      />
      <div className="zip-box">
        {/* Main archive container */}
        <div className="zip-box__body">
          {/* Peeking internal compressed files */}
          <div className="zip-contents">
            <span className="zip-file zip-file--1" />
            <span className="zip-file zip-file--2" />
          </div>

          {/* Central sliding zipper track */}
          <div className="zip-track">
            <span className="zip-line" />
            <span className="zip-teeth" />
            <div className="zip-slider">
              <div className="zip-pull">
                <span className="zip-pull__hole" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {!iconOnly && (
        <span className="zip-widget__meta">
          <span className="zip-widget__title">{title}</span>
          {countDisplay !== undefined && (
            <span className="zip-widget__count">{countDisplay}</span>
          )}
        </span>
      )}
    </label>
  );
}
