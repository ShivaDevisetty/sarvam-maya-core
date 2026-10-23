"use client";

import React, { useEffect, useState, useRef } from "react";
import { Moon, Sun, Bell, BellOff, HardDrive, X, ShieldAlert, Sparkles, Activity, Lock } from "lucide-react";
import { signOut } from "next-auth/react";
import { applyPalette, STORAGE_PALETTE, STORAGE_THEME } from "@/theme/applyPalette";
import { findPalette, toThemePref, type Mode, type ThemePref } from "@/theme/palettes";

export function QuickControlCenter({
  isOpen,
  onClose,
  currentTheme = "system",
  paletteId = "default",
  onSelectSection,
}: {
  isOpen: boolean;
  onClose: () => void;
  currentTheme?: string;
  paletteId?: string;
  onSelectSection?: (sectionId: string) => void;
}) {
  const [isDnd, setIsDnd] = useState(false);
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return document.documentElement.dataset.mode === "dark";
    }
    return false;
  });

  const popoverRef = useRef<HTMLDivElement>(null);

  // Sync dark mode state with document
  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsDark(document.documentElement.dataset.mode === "dark");
  }, [isOpen]);

  // Click outside and ESC listener
  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    function handleClickOutside(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, onClose]);

  // Toggle Dark Mode instantly
  async function toggleDarkMode() {
    const nextMode = !isDark;
    setIsDark(nextMode);
    const nextPref: ThemePref = nextMode ? "dark" : "light";
    applyPalette(paletteId, nextPref);
    // Persist to server
    try {
      await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: nextPref }),
      });
    } catch {
      // Offline fallback
    }
  }

  if (!isOpen) return null;

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label="Control Center"
      className="liquid-glass fixed sm:absolute top-16 right-3 sm:right-6 z-50 w-[350px] max-w-[calc(100vw-24px)] rounded-3xl border border-white/20 p-5 text-fg shadow-2xl backdrop-blur-2xl transition-all duration-200 ease-out animate-in fade-in zoom-in-95"
      style={{ boxShadow: "0 24px 60px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.1) inset" }}
    >
      {/* Title bar */}
      <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </span>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-fg/80">
              Control Center
            </h3>
            <p className="text-[11px] text-fg/50">
              Sarvam Maya Core
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={onClose}
            title="Close Control Center"
            aria-label="Close Control Center"
            className="rounded-full p-1.5 text-fg/60 hover:bg-fg/5 hover:text-fg transition"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Quick toggles */}
      <div className="grid grid-cols-2 gap-2.5 mb-3.5">
        {/* Module 1: Dark Mode Quick Pill */}
        <button
          type="button"
          onClick={toggleDarkMode}
          className={`group flex flex-col justify-between rounded-2xl p-3.5 text-left transition duration-150 ${
            isDark
              ? "bg-[#007aff] text-white shadow-lg shadow-[#007aff]/30"
              : "bg-fg/5 text-fg/90 hover:bg-fg/10"
          }`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="rounded-full bg-fg/10 p-2">
              {isDark ? <Moon size={16} /> : <Sun size={16} />}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider opacity-75">
              {isDark ? "On" : "Off"}
            </span>
          </div>
          <div className="mt-3">
            <div className="text-xs font-semibold">Dark Mode</div>
            <div className="text-[10px] opacity-75">System appearance</div>
          </div>
        </button>

        {/* Module 2: Focus / DND Quick Pill */}
        <button
          type="button"
          onClick={() => setIsDnd(!isDnd)}
          className={`group flex flex-col justify-between rounded-2xl p-3.5 text-left transition duration-150 ${
            isDnd
              ? "bg-[#5856d6] text-white shadow-lg shadow-[#5856d6]/30"
              : "bg-fg/5 text-fg/90 hover:bg-fg/10"
          }`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="rounded-full bg-fg/10 p-2">
              {isDnd ? <BellOff size={16} /> : <Bell size={16} />}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider opacity-75">
              {isDnd ? "Active" : "Off"}
            </span>
          </div>
          <div className="mt-3">
            <div className="text-xs font-semibold">Quiet Focus</div>
            <div className="text-[10px] opacity-75">Mute popup chimes</div>
          </div>
        </button>
      </div>

      {/* Quick Navigation Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
        {onSelectSection && (
          <button
            type="button"
            onClick={() => {
              onSelectSection("data");
              onClose();
            }}
            className="flex items-center gap-1.5 rounded-xl bg-fg/5 px-3 py-2 text-xs font-medium text-fg hover:bg-fg/10 transition"
          >
            <HardDrive size={13} className="text-fg/70" />
            Storage
          </button>
        )}
        {onSelectSection && (
          <button
            type="button"
            onClick={() => {
              onSelectSection("security");
              onClose();
            }}
            className="flex items-center gap-1.5 rounded-xl bg-fg/5 px-3 py-2 text-xs font-medium text-fg hover:bg-fg/10 transition"
          >
            <Lock size={13} className="text-fg/70" />
            Security
          </button>
        )}
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="flex items-center gap-1.5 rounded-xl bg-rose-500/20 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-rose-500/30 transition ml-auto"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}

