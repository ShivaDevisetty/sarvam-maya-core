"use client";

import { useEffect, useState } from "react";
import { Cpu, HardDrive, Thermometer, Clock, Activity, ChevronDown, ChevronUp } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface SystemStats {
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
}

export function TelemetryHud() {
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function fetchStats() {
      try {
        const res = await fetch("/api/system");
        if (res.ok) {
          const data = await res.json();
          if (!cancelled) setStats(data);
        }
      } catch {
        // ignore
      }
    }
    fetchStats();
    const interval = setInterval(fetchStats, 10_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  if (!stats) return null;

  const isNominal = stats.status === "nominal";

  return (
    <div className="relative font-mono text-[11px] text-[#F7F8F8]">
      {/* Compact Status Pill */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="group flex items-center gap-2.5 rounded-full border border-white/10 bg-[#0F1011]/85 px-3 py-1.5 shadow-[0_4px_20px_rgba(0,0,0,0.4)] backdrop-blur-xl transition hover:border-[#5E6AD2]/60 hover:bg-[#141516]/95"
        title="Raspberry Pi 5 System Vitals (Raycast & Linear style)"
      >
        {/* Pulsing indicator */}
        <span className="relative flex h-2 w-2">
          {isNominal && (
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          )}
          <span
            className={`relative inline-flex h-2 w-2 rounded-full ${
              isNominal ? "bg-emerald-500" : "bg-amber-500"
            }`}
          />
        </span>

        <span className="font-semibold tracking-tight text-[#D0D6E0]">
          RPi 5
        </span>

        <span className="flex items-center gap-1 text-[#8A8F98]">
          <Cpu size={12} className="text-[#5E6AD2]" />
          <span className="tabular-nums font-medium text-[#F7F8F8]">{stats.cpuLoad}%</span>
        </span>

        <span className="h-3 w-px bg-white/10" />

        <span className="flex items-center gap-1 text-[#8A8F98]">
          <Thermometer size={12} className={stats.temperatureC > 65 ? "text-amber-400" : "text-emerald-400"} />
          <span className="tabular-nums font-medium text-[#F7F8F8]">{stats.temperatureC}°C</span>
        </span>

        <span className="h-3 w-px bg-white/10" />

        <span className="flex items-center gap-1 text-[#8A8F98]">
          <Activity size={12} className="text-[#828FFF]" />
          <span className="tabular-nums font-medium text-[#F7F8F8]">{stats.memPercent}% RAM</span>
        </span>

        {expanded ? (
          <ChevronUp size={12} className="text-[#8A8F98] transition group-hover:text-white" />
        ) : (
          <ChevronDown size={12} className="text-[#8A8F98] transition group-hover:text-white" />
        )}
      </button>

      {/* Expanded Raycast-Style HUD Card */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="absolute right-0 top-full mt-2 w-72 rounded-xl border border-[#23252A] bg-[#0F1011]/95 p-3.5 shadow-[0_12px_32px_rgba(0,0,0,0.6)] backdrop-blur-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#23252A] pb-2 text-xs">
              <span className="font-semibold text-white">System Telemetry</span>
              <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-400">
                Live · {stats.uptime} up
              </span>
            </div>

            <div className="mt-3 space-y-2.5">
              {/* CPU */}
              <div>
                <div className="flex justify-between text-[#8A8F98]">
                  <span className="flex items-center gap-1.5">
                    <Cpu size={12} className="text-[#5E6AD2]" /> CPU Load
                  </span>
                  <span className="font-medium text-[#F7F8F8] tabular-nums">
                    {stats.cpuLoad}% ({stats.cpuCores} Cores)
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-gradient-to-r from-[#5E6AD2] to-[#828FFF] transition-all duration-500"
                    style={{ width: `${stats.cpuLoad}%` }}
                  />
                </div>
              </div>

              {/* Memory */}
              <div>
                <div className="flex justify-between text-[#8A8F98]">
                  <span className="flex items-center gap-1.5">
                    <HardDrive size={12} className="text-[#828FFF]" /> Memory
                  </span>
                  <span className="font-medium text-[#F7F8F8] tabular-nums">
                    {stats.memUsedMb} / {stats.memTotalMb} MB
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                    style={{ width: `${stats.memPercent}%` }}
                  />
                </div>
              </div>

              {/* Thermal & System info */}
              <div className="flex items-center justify-between border-t border-[#23252A] pt-2 text-[10px] text-[#8A8F98]">
                <span className="flex items-center gap-1">
                  <Thermometer size={11} /> SoC Temp: <b className="text-white">{stats.temperatureC}°C</b>
                </span>
                <span className="flex items-center gap-1">
                  <Clock size={11} /> Arch: <b className="text-white">{stats.arch}</b>
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

