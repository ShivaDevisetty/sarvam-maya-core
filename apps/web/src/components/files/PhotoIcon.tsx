"use client";

import React from "react";

export interface PhotoIconProps {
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

export function PhotoIcon({
  title = "Photos",
  count,
  checked: controlledChecked,
  defaultChecked = false,
  onToggle,
  className = "",
  size = "md",
  fontSize,
  iconOnly = false,
  style,
}: PhotoIconProps) {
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
      className={`photo-widget ${isChecked ? "photo-widget--active" : ""} ${className}`}
      style={customStyle}
    >
      <input
        type="checkbox"
        className="photo-widget__toggle"
        aria-label={`Open ${title}`}
        checked={isChecked}
        onChange={handleChange}
      />
      <div className="center">
        <div className="design">
          <div className="circle-1 center color-border">
            <div className="circle-2 center color-border">
              <div className="circle-3 center color-border">
                <div className="circle-4 center color-border">
                  <div className="circle-5"></div>
                </div>
              </div>
            </div>
          </div>

          <div className="mountain-1 shape shadow"></div>
          <div className="mountain-2 shape"></div>
          <div className="mountain-3 shape shadow"></div>
        </div>
      </div>
      {!iconOnly && (
        <span className="photo-widget__meta">
          <span className="photo-widget__title">{title}</span>
          {countDisplay !== undefined && (
            <span className="photo-widget__count">{countDisplay}</span>
          )}
        </span>
      )}
    </label>
  );
}
