"use client";

import React, { useEffect, useState, useRef } from "react";
import { Moon, Sun, Bell, BellOff, Cpu, HardDrive, RefreshCw, X, ShieldAlert, Sparkles, Activity, Lock } from "lucide-react";
import { signOut } from "next-auth/react";
import { applyPalette, STORAGE_PALETTE, STORAGE_THEME } from "@/theme/applyPalette";
import { findPalette, toThemePref, type Mode, type ThemePref } from "@/theme/palettes";

type SystemTelemetry = {
  platform: string;
  arch: string;
  cpuModel: string;
  cpuCores: number;
  cpuLoad: number;
  memUsedMb: number;
  memTotalMb: number;
  memPercent: number;
  temperatureC: number;
  uptime: string;
  status: "nominal" | "warning";
};

const GOVERNORS = [
  { level: 1, name: "Powersave", speed: "1.5 GHz", desc: "Energy efficient, cool & silent" },
  { level: 2, name: "Balanced", speed: "2.0 GHz", desc: "Dynamic ondemand scaling" },
  { level: 3, name: "Performance", speed: "2.4 GHz", desc: "Full quad-core boost" },
];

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
  const [telemetry, setTelemetry] = useState<SystemTelemetry | null>(null);
  const [loading, setLoading] = useState(false);
  const [governor, setGovernor] = useState(3);
  const [isDnd, setIsDnd] = useState(false);
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return document.documentElement.dataset.mode === "dark";
    }
    return false;
  });

  const popoverRef = useRef<HTMLDivElement>(null);

  // Fetch telemetry from /api/system
  async function fetchTelemetry() {
    setLoading(true);
    try {
      const res = await fetch("/api/system");
      if (res.ok) {
        const data = await res.json();
        setTelemetry(data);
      }
    } catch {
      // Fallback telemetry for offline/simulated mode
      setTelemetry({
        platform: "linux",
        arch: "arm64",
        cpuModel: "ARM Cortex-A76 (RPi 5)",
        cpuCores: 4,
        cpuLoad: 14,
        memUsedMb: 1940,
        memTotalMb: 8192,
        memPercent: 24,
        temperatureC: 42,
        uptime: "2d 6h",
        status: "nominal",
      });
    } finally {
      setLoading(false);
    }
  }

  // Load telemetry when open, poll every 6s while open
  useEffect(() => {
    if (!isOpen) return;
    fetchTelemetry();
    const interval = setInterval(fetchTelemetry, 6000);
    return () => clearInterval(interval);
  }, [isOpen]);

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

  const temp = telemetry?.temperatureC ?? 42;
  const tempColor =
    temp < 50
      ? "text-emerald-400"
      : temp < 65
      ? "text-amber-400"
      : "text-rose-400";

  const currentGov = GOVERNORS.find((g) => g.level === governor) || GOVERNORS[2];

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label="Raspberry Pi 5 Control Center"
      className="fixed sm:absolute top-16 right-3 sm:right-6 z-50 w-[350px] max-w-[calc(100vw-24px)] rounded-3xl border border-white/20 bg-[#1e1e24]/95 p-5 text-white shadow-2xl backdrop-blur-2xl transition-all duration-200 ease-out animate-in fade-in zoom-in-95"
      style={{ boxShadow: "0 24px 60px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.1) inset" }}
    >
      {/* Title bar */}
      <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
          </span>
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white/80">
              Control Center
            </h3>
            <p className="text-[11px] text-white/50">
              Raspberry Pi 5 · {telemetry?.uptime ? `Up ${telemetry.uptime}` : "Online"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={fetchTelemetry}
            title="Refresh diagnostics"
            aria-label="Refresh telemetry"
            className="rounded-full p-1.5 text-white/60 hover:bg-white/10 hover:text-white transition"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          </button>
          <button
            onClick={onClose}
            title="Close Control Center"
            aria-label="Close Control Center"
            className="rounded-full p-1.5 text-white/60 hover:bg-white/10 hover:text-white transition"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* 2x2 Bento Module Grid */}
      <div className="grid grid-cols-2 gap-2.5 mb-3.5">
        {/* Module 1: Dark Mode Quick Pill */}
        <button
          type="button"
          onClick={toggleDarkMode}
          className={`group flex flex-col justify-between rounded-2xl p-3.5 text-left transition duration-150 ${
            isDark
              ? "bg-[#007aff] text-white shadow-lg shadow-[#007aff]/30"
              : "bg-white/10 text-white/90 hover:bg-white/15"
          }`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="rounded-full bg-white/20 p-2">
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
              : "bg-white/10 text-white/90 hover:bg-white/15"
          }`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="rounded-full bg-white/20 p-2">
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

        {/* Module 3: SoC Thermals & Fan */}
        <div className="flex flex-col justify-between rounded-2xl bg-white/10 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-white/70">SoC Temp</span>
            <span className="text-[10px] font-mono text-white/50">Zone 0</span>
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className={`text-2xl font-black font-mono tracking-tight ${tempColor}`}>
              {temp}°C
            </span>
          </div>
          <div className="mt-1 text-[10px] text-white/60">
            {temp < 50 ? "Active cooling silent" : "Active fan ramping"}
          </div>
        </div>

        {/* Module 4: Memory Gauge */}
        <div className="flex flex-col justify-between rounded-2xl bg-white/10 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-white/70">RAM Used</span>
            <span className="text-[10px] font-mono text-white/50">
              {telemetry ? `${telemetry.memPercent}%` : "24%"}
            </span>
          </div>
          <div className="mt-1 text-2xl font-black font-mono tracking-tight text-white">
            {telemetry ? `${Math.round(telemetry.memUsedMb / 1024 * 10) / 10}G` : "1.9G"}
            <span className="text-xs font-normal text-white/50 ml-1">/ 8GB</span>
          </div>
          <div className="mt-1 text-[10px] text-white/60">
            {telemetry?.memTotalMb ? `${telemetry.memTotalMb} MB LPDDR4X` : "8192 MB"}
          </div>
        </div>
      </div>

      {/* CPU Load & Governor Slider Box */}
      <div className="mb-3.5 rounded-2xl bg-white/10 p-3.5">
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="flex items-center gap-1.5 font-medium text-white/80">
            <Cpu size={14} className="text-[#007aff]" />
            CPU Governor Profile
          </span>
          <span className="font-mono font-semibold text-[#5ac8fa] text-[11px]">
            {currentGov.name} ({currentGov.speed})
          </span>
        </div>

        <input
          type="range"
          min={1}
          max={3}
          step={1}
          value={governor}
          aria-label="CPU Governor profile"
          onChange={(e) => setGovernor(Number(e.target.value))}
          className="w-full accent-[#007aff] cursor-pointer h-2 bg-white/20 rounded-lg appearance-none my-1"
        />

        <div className="mt-2 flex items-center justify-between text-[10px] text-white/50 border-t border-white/10 pt-2">
          <span>{currentGov.desc}</span>
          <span className="font-mono text-white/80 font-medium">
            Load: {telemetry ? `${telemetry.cpuLoad}%` : "12%"}
          </span>
        </div>
      </div>

      {/* Quick Navigation Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
        {onSelectSection && (
          <button
            type="button"
            onClick={() => {
              onSelectSection("data");
              onClose();
            }}
            className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/15 transition"
          >
            <HardDrive size={13} className="text-white/70" />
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
            className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/15 transition"
          >
            <Lock size={13} className="text-white/70" />
            Security
          </button>
        )}
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="flex items-center gap-1.5 rounded-xl bg-rose-500/20 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/30 transition ml-auto"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}

