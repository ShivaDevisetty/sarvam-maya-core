"use client";

import React from "react";

export interface VideoIconProps {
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

export function VideoIcon({
  title = "Videos",
  count,
  checked: controlledChecked,
  defaultChecked = false,
  onToggle,
  className = "",
  size = "md",
  fontSize,
  iconOnly = false,
  style,
}: VideoIconProps) {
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
      className={`video-widget ${isChecked ? "video-widget--active" : ""} ${className}`}
      style={customStyle}
    >
      <input
        type="checkbox"
        className="video-widget__toggle"
        aria-label={`Open ${title}`}
        checked={isChecked}
        onChange={handleChange}
      />
      <div className="video-clapper">
        {/* Top hinged stick of clapperboard */}
        <div className="clapper-stick">
          <div className="clapper-stick__stripes" />
          <span className="clapper-hinge" />
        </div>

        {/* Clapperboard body with play lens */}
        <div className="clapper-board">
          <div className="film-holes film-holes--left">
            <span className="film-hole" />
            <span className="film-hole" />
            <span className="film-hole" />
            <span className="film-hole" />
          </div>
          <div className="film-holes film-holes--right">
            <span className="film-hole" />
            <span className="film-hole" />
            <span className="film-hole" />
            <span className="film-hole" />
          </div>

          <div className="play-lens">
            <div className="play-triangle" />
          </div>
        </div>
      </div>

      {!iconOnly && (
        <span className="video-widget__meta">
          <span className="video-widget__title">{title}</span>
          {countDisplay !== undefined && (
            <span className="video-widget__count">{countDisplay}</span>
          )}
        </span>
      )}
    </label>
  );
}
