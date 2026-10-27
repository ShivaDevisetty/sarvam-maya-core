"use client";

import { useEffect, useState } from "react";
import {
  HardDrive,
  Lock,
  MapPin,
  RefreshCw,
  Scale,
  TrendingUp,
  Users,
  Zap,
} from "@/components/icons/lucide";

interface TelemetryData {
  dbSize: {
    bytes: number;
    mb: number;
    maxMb: number;
    percent: number;
  };
  tables: {
    users: number;
    expenses: number;
    health: number;
    trips: number;
    vault: number;
  };
  neon: {
    isPooled: boolean;
    host: string;
    status: string;
  };
}

export function SystemTelemetry() {
  const [data, setData] = useState<TelemetryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTelemetry = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/settings/telemetry");
      if (!res.ok) throw new Error("Failed to load instance telemetry");
      const json = await res.json();
      setData(json);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error fetching telemetry");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTelemetry();
  }, []);

  if (loading && !data) {
    return (
      <div className="rounded-card bg-surface p-8 text-center shadow-[var(--shadow)]">
        <p className="text-xs font-medium text-muted animate-pulse">Metering instance consumption…</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-card bg-surface p-6 shadow-[var(--shadow)]">
        <p className="text-xs font-semibold text-danger">{error || "Unable to load telemetry"}</p>
        <button
          type="button"
          onClick={fetchTelemetry}
          className="mt-3 rounded-full bg-surface-muted px-4 py-1.5 text-xs font-medium text-fg"
        >
          Retry
        </button>
      </div>
    );
  }

  const { dbSize, tables, neon } = data;

  return (
    <div className="space-y-6">
      {/* 1. Neon Database Storage Meter Card */}
      <div className="rounded-card bg-surface p-6 shadow-[var(--shadow)] sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-tint-peach text-fg">
              <HardDrive size={18} />
            </span>
            <div>
              <h3 className="text-base font-bold text-fg">Neon Serverless Storage Meter</h3>
              <p className="text-xs text-muted">Permanent 0-cost free tier database capacity tracking.</p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchTelemetry}
            className="hit inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-3.5 py-1.5 text-xs font-semibold text-muted hover:text-fg transition-colors"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            <span>Refresh Meter</span>
          </button>
        </div>

        {/* Progress Bar & Capacity Metrics */}
        <div className="mt-6">
          <div className="flex items-baseline justify-between text-xs font-semibold">
            <span className="text-fg">
              Database Footprint: <span className="font-mono text-base font-bold text-accent">{dbSize.mb} MB</span> / {dbSize.maxMb} MB
            </span>
            <span className="text-muted font-mono">{dbSize.percent}% consumed</span>
          </div>

          <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-accent transition-all duration-500"
              style={{ width: `${Math.max(2, dbSize.percent)}%` }}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
            <span>Free Tier Ceiling: 512 MB (PostgreSQL Neon Serverless)</span>
            <span>Available Headroom: {(dbSize.maxMb - dbSize.mb).toFixed(2)} MB remaining</span>
          </div>
        </div>
      </div>

      {/* 2. Neon Connection Pooling Status */}
      <div className="rounded-card bg-surface p-6 shadow-[var(--shadow)] sm:p-7">
        <div className="flex items-center gap-2.5 mb-4">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-container text-on-container">
            <Zap size={18} />
          </span>
          <div>
            <h3 className="text-base font-bold text-fg">Neon Connection Pooling</h3>
            <p className="text-xs text-muted">Serverless PgBouncer pooler status for zero connection exhaustion.</p>
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface-muted/40 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className={`h-2.5 w-2.5 rounded-full ${neon.isPooled ? "bg-accent animate-pulse" : "bg-tint-yellow"}`} />
              <span className="text-xs font-bold text-fg">{neon.status}</span>
            </div>
            <span className="rounded-full bg-container px-3 py-1 text-[11px] font-bold text-on-container">
              {neon.isPooled ? "0-Cost Serverless Pooler" : "Direct Host"}
            </span>
          </div>
          <div className="mt-2 text-[11px] text-muted font-mono break-all opacity-80">
            Host: {neon.host}
          </div>
        </div>
      </div>

      {/* 3. Table Row Counts & Soft Quota Headroom */}
      <div className="rounded-card bg-surface p-6 shadow-[var(--shadow)] sm:p-7">
        <h3 className="text-base font-bold text-fg mb-1">Instance Table Breakdown</h3>
        <p className="text-xs text-muted mb-5">
          Cumulative rows across all tenant partitions in Postgres.
        </p>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-2xl border border-line bg-surface-muted/30 p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
              <Users size={14} />
              <span>Users</span>
            </div>
            <div className="mt-2 text-xl font-bold text-fg">{tables.users}</div>
            <div className="mt-1 text-[10px] text-muted">Capacity: 10–15 tenants</div>
          </div>

          <div className="rounded-2xl border border-line bg-surface-muted/30 p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
              <TrendingUp size={14} />
              <span>Expenses</span>
            </div>
            <div className="mt-2 text-xl font-bold text-fg">{tables.expenses}</div>
            <div className="mt-1 text-[10px] text-muted">2,000 / tenant quota</div>
          </div>

          <div className="rounded-2xl border border-line bg-surface-muted/30 p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
              <Scale size={14} />
              <span>Health Logs</span>
            </div>
            <div className="mt-2 text-xl font-bold text-fg">{tables.health}</div>
            <div className="mt-1 text-[10px] text-muted">500 / tenant quota</div>
          </div>

          <div className="rounded-2xl border border-line bg-surface-muted/30 p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
              <Lock size={14} />
              <span>Vault Items</span>
            </div>
            <div className="mt-2 text-xl font-bold text-fg">{tables.vault}</div>
            <div className="mt-1 text-[10px] text-muted">200 / tenant quota</div>
          </div>

          <div className="rounded-2xl border border-line bg-surface-muted/30 p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
              <MapPin size={14} />
              <span>Trips</span>
            </div>
            <div className="mt-2 text-xl font-bold text-fg">{tables.trips}</div>
            <div className="mt-1 text-[10px] text-muted">Cached itineraries</div>
          </div>
        </div>
      </div>
    </div>
  );
}
