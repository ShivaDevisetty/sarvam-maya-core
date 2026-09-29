"use client";

import { useEffect, useState } from "react";
import { MotionConfig, motion } from "framer-motion";
import { pageEnter } from "@/lib/motion";
import type { Option } from "@/lib/bankingSections";
import { FITNESS_KEYS, FITNESS_SECTIONS, HEALTH_DOC_TYPES, type FitnessKey } from "@/lib/fitnessSections";
import { AppIcon } from "@/components/icons/AppIcon";
import { FilterPills } from "@/components/ui/FilterPills";
import { IconChip } from "@/components/ui/IconChip";
import { DocumentsPanel } from "@/components/banking/DocumentsPanel";
import { SectionView } from "@/components/banking/SectionView";
import { DietPlanView, type DietPlan } from "@/components/fitness/DietPlanView";
import { FitnessOverview } from "@/components/fitness/FitnessOverview";

type Tab = FitnessKey | "overview" | "diet" | "documents";

const TABS: { value: Tab; label: string; icon: React.ReactNode }[] = [
  { value: "overview", label: "Overview", icon: <AppIcon name="analytics" size={14} /> },
  { value: "workouts", label: "Workouts", icon: <AppIcon name="fitness" size={14} /> },
  { value: "body", label: "Body", icon: <AppIcon name="weight" size={14} /> },
  { value: "daily", label: "Daily log", icon: <AppIcon name="calendar" size={14} /> },
  { value: "dexa", label: "DEXA scans", icon: <AppIcon name="scan" size={14} /> },
  { value: "goals", label: "Goals", icon: <AppIcon name="target" size={14} /> },
  { value: "diet", label: "Diet plan", icon: <AppIcon name="health" size={14} /> },
  { value: "documents", label: "Health documents", icon: <AppIcon name="document" size={14} /> },
];

const DOCS = { api: "/api/fitness/documents", types: HEALTH_DOC_TYPES };

export default function FitnessPage() {
  const [tab, setTab] = useState<Tab>("overview");
  const [plan, setPlan] = useState<DietPlan | null | undefined>(undefined);
  const [linkOptions, setLinkOptions] = useState<Option[]>([]);

  useEffect(() => {
    if (tab !== "diet" || plan !== undefined) return;
    fetch("/api/fitness/diet").then((r) => (r.ok ? r.json() : null)).then(setPlan).catch(() => setPlan(null));
  }, [tab, plan]);

  // Records a document can belong to. Only the Documents tab uses the list, so only it fetches it.
  useEffect(() => {
    if (tab !== "documents") return;
    let cancelled = false;
    Promise.all(FITNESS_KEYS.map(async (key) => {
      const response = await fetch(`/api/fitness/${key}`);
      const rows = response.ok ? await response.json() : [];
      const cfg = FITNESS_SECTIONS[key];
      return rows.slice(0, 100).map((row: any) => ({ value: `${key}:${row.id}`, label: `${cfg.singular[0].toUpperCase()}${cfg.singular.slice(1)}: ${cfg.title(row)}` }));
    })).then((groups) => { if (!cancelled) setLinkOptions(groups.flat()); });
    return () => { cancelled = true; };
  }, [tab]);

  return (
    <MotionConfig reducedMotion="user">
      <motion.div {...pageEnter} className="flex min-h-screen flex-col gap-6 bg-surface-muted p-5 sm:p-8">
        <div className="flex items-center gap-3">
          <IconChip icon="fitness" tint="mint" />
          <div>
            <h1 className="text-3xl font-bold">Fitness</h1>
            <p className="max-w-xl text-sm text-gray-500">Workouts, body measurements, daily nutrition and sleep, DEXA scans and goals. Everything is entered by hand; nothing connects to a watch or app.</p>
          </div>
        </div>

        <FilterPills<Tab> value={tab} onChange={setTab} options={TABS} />

        {tab === "overview" ? (
          <FitnessOverview onGoto={setTab} />
        ) : tab === "diet" ? (
          plan === undefined ? <p className="rounded-card bg-surface p-10 text-center text-sm text-gray-500">Loading...</p> : <DietPlanView plan={plan} />
        ) : tab === "documents" ? (
          <div className="rounded-card bg-surface p-6 shadow-[0_16px_40px_rgba(86,76,150,0.10)]">
            <DocumentsPanel defaultDocType="dexa_report" linkOptions={linkOptions} api={DOCS.api} docTypes={DOCS.types} />
          </div>
        ) : (
          <SectionView key={tab} cfg={FITNESS_SECTIONS[tab]} apiBase="/api/fitness" docs={DOCS} />
        )}
      </motion.div>
    </MotionConfig>
  );
}
