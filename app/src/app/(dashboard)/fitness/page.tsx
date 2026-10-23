"use client";

import { recordsHref } from "@/lib/moduleFolders";
import { uploadFiles } from "@/lib/uploadClient";
import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Droplet, FileText, FolderOpen, NotebookPen, Paperclip, Salad, Scale, ScanLine, TriangleAlert } from "lucide-react";
import { pageEnter } from "@/lib/motion";
import { daysBetween, localYmd, addDays } from "@/lib/taskDates";
import { currentPhase, FITNESS_FOLDER, phaseProgress, suspectWeighIns, weightOn, type Phase, type WeighIn } from "@/lib/fitnessLog";
import { HEALTH_DOC_TYPES } from "@/lib/fitnessSections";
import { IconChip } from "@/components/ui/IconChip";
import { DietForm, NoteForm, UploadForm, WeightForm, type DietFields, type ReportKind, type WeightFields } from "@/components/fitness/LogForms";

// Fitness, for logging only (Withings Health Mate style): a weight graph with diet periods shaded, the current diet,
// and one timeline of weigh-ins, DEXA scans and reports, blood reports, diets and notes. Workouts, daily logs, goals
// and the meal plan are no longer shown (their records are kept in the database).

type Body = { id: string; date: string; weightKg: number | null; bodyFatPct: number | null };
type Dexa = { id: string; scanDate: string; facility: string | null; bodyFatPct: number | null; leanMassKg: number | null; visceralFatMassKg: number | null };
type Doc = { id: string; docType: string; title: string; docDate: string | null; ownerRef: string | null; fileName: string; createdAt: string };
type Note = { id: string; date: string; text: string };
type Range = "1M" | "3M" | "1Y" | "All";
type Dialog = { kind: "weight"; row?: Body } | { kind: "upload"; type: ReportKind } | { kind: "diet"; phase?: Phase } | { kind: "note"; note?: Note } | null;

const RANGE_DAYS: Record<Range, number | null> = { "1M": 30, "3M": 91, "1Y": 365, All: null };
const day = (iso: string | null) => (iso ? iso.slice(0, 10) : "");
const nice = (d: string, year = false) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" }).replace(/,/g, "");
const kg = (n: number) => `${Number(n.toFixed(1))}`;
const docUrl = (id: string) => `/api/fitness/documents/${id}?inline=1`;
const docLabel = (t: string) => HEALTH_DOC_TYPES.find((o) => o.value === t)?.label ?? "Document";

export default function FitnessPage() {
  const [body, setBody] = useState<Body[]>([]);
  const [dexa, setDexa] = useState<Dexa[]>([]);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [phases, setPhases] = useState<Phase[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [today, setToday] = useState(""); // local calendar day, set after mount so server and browser markup agree
  const [range, setRange] = useState<Range>("3M");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toast, setToast] = useState("");

  const load = useCallback(async () => {
    const get = async (url: string) => { const r = await fetch(url); return r.ok ? r.json() : []; };
    const [b, x, d, p, n] = await Promise.all([get("/api/fitness/body"), get("/api/fitness/dexa"), get("/api/fitness/documents"), get("/api/fitness/phases"), get("/api/fitness/notes")]);
    setBody(b); setDexa(x); setDocs(d); setPhases(p); setNotes(n); setLoading(false);
  }, []);
  useEffect(() => { setToday(localYmd()); load(); }, [load]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 4500); return () => clearTimeout(t); }, [toast]);

  const weighIns: WeighIn[] = useMemo(() => body.filter((b) => b.weightKg != null).map((b) => ({ id: b.id, day: day(b.date), kg: b.weightKg!, fatPct: b.bodyFatPct })), [body]);
  const suspect = useMemo(() => suspectWeighIns(weighIns), [weighIns]);
  const trusted = weighIns.filter((w) => !suspect.has(w.id)).sort((a, b) => a.day.localeCompare(b.day));
  const latest = trusted[trusted.length - 1] ?? null;
  const current = today ? currentPhase(phases, today) : null;
  const filesOf = (ref: string) => docs.filter((d) => d.ownerRef === ref);

  // ---- saving ----
  const send = async (url: string, method: string, data?: unknown) => {
    const res = await fetch(url, { method, headers: data instanceof FormData ? undefined : { "Content-Type": "application/json" }, body: data instanceof FormData ? data : data === undefined ? undefined : JSON.stringify(data) });
    const json = await res.json().catch(() => ({}));
    return res.ok ? { ok: true as const, json } : { ok: false as const, error: (json.error as string) ?? "Couldn't save it." };
  };
  async function saveWeight(f: WeightFields, row?: Body) {
    const payload = { date: f.date, weightKg: Number(f.weightKg), bodyFatPct: f.bodyFatPct.trim() ? Number(f.bodyFatPct) : null };
    const r = await send("/api/fitness/body", row ? "PATCH" : "POST", row ? { id: row.id, ...payload } : payload);
    if (!r.ok) return r.error;
    setDialog(null); setToast(row ? "Weigh-in updated." : `${kg(payload.weightKg)} kg logged.`); load(); return null;
  }
  // A report's file goes into Files › Fitness first; the document then links it by id.
  async function withUploadedFile(form: FormData): Promise<FormData | string> {
    const file = form.get("file");
    if (!(file instanceof File)) return "Choose a file";
    const up = await uploadFiles([file], { folder: FITNESS_FOLDER, shelf: "DOCUMENT" });
    if (!up.ok) return up.error;
    form.delete("file"); form.set("fileId", up.files[0].id);
    return form;
  }
  async function uploadReport(raw: FormData) {
    const form = await withUploadedFile(raw);
    if (typeof form === "string") return form;
    const r = await send("/api/fitness/documents", "POST", form);
    if (!r.ok) return r.error;
    setDialog(null); setToast(`${r.json.title} uploaded.`); load(); return null;
  }
  async function saveDiet(f: DietFields, file: File | null, phase?: Phase) {
    const payload = { kcalPerDay: Number(f.kcalPerDay), startDate: f.startDate, endDate: f.endDate || null, notes: f.notes };
    const r = await send("/api/fitness/phases", phase ? "PATCH" : "POST", phase ? { id: phase.id, ...payload } : payload);
    if (!r.ok) return r.error;
    if (file) {
      const form = new FormData();
      form.append("file", file); form.append("docType", "diet_plan"); form.append("title", file.name); form.append("docDate", payload.startDate); form.append("ownerRef", `diet:${r.json.id}`);
      const withFile = await withUploadedFile(form);
      if (typeof withFile === "string") { load(); return `The diet is saved, but the file wasn't: ${withFile}`; }
      const up = await send("/api/fitness/documents", "POST", withFile);
      if (!up.ok) { load(); return `The diet is saved, but the file wasn't: ${up.error}`; }
    }
    setDialog(null); setToast(phase ? "Diet updated." : `${payload.kcalPerDay.toLocaleString()} kcal/day diet started.`); load(); return null;
  }
  // Ending a diet makes yesterday its last day, so it stops being the current one now. One that started today
  // (or later) has no days to keep, so ending it offers to delete it instead.
  async function endDiet(p: Phase) {
    const yesterday = addDays(today, -1);
    if (p.startDate > yesterday) return remove(`/api/fitness/phases?id=${p.id}`, "this diet (it started today) and its files");
    const r = await send("/api/fitness/phases", "PATCH", { id: p.id, endDate: yesterday });
    if (!r.ok) return setToast(r.error);
    setToast("Diet ended. It stays in the timeline as history."); load();
  }
  async function saveNote(f: { date: string; text: string }, note?: Note) {
    const r = await send("/api/fitness/notes", note ? "PATCH" : "POST", note ? { id: note.id, ...f } : f);
    if (!r.ok) return r.error;
    setDialog(null); setToast(note ? "Note updated." : "Note added."); load(); return null;
  }
  // Files (reports, plans) go to Files › Trash and can be restored there; records are deleted.
  async function remove(url: string, what: string, trash = false) {
    if (!window.confirm(trash ? `Delete ${what}? Its file moves to Files › Trash, where you can restore it.` : `Delete ${what}? This can't be undone.`)) return;
    const r = await send(url, "DELETE");
    if (!r.ok) return setToast(r.error);
    setDialog(null); setToast(trash ? `Deleted ${what}. The file is in Files › Trash.` : `Deleted ${what}.`); load();
  }

  // ---- timeline ----
  type Item = { key: string; day: string; order: number; node: React.ReactNode };
  const items: Item[] = useMemo(() => {
    if (!today) return [];
    const list: Item[] = [];
    for (const w of weighIns) {
      const row = body.find((b) => b.id === w.id)!;
      const off = suspect.has(w.id);
      list.push({ key: `w${w.id}`, day: w.day, order: 2, node: (
        <Entry icon={off ? <TriangleAlert size={17} /> : <Scale size={17} />} tone={off ? "warn" : "teal"} onClick={() => setDialog({ kind: "weight", row })}
          title={off ? "Weigh-in looks off" : "Weigh-in"} sub={off ? `${nice(w.day)} · far from your weigh-ins around it. Tap to fix or delete.` : `${nice(w.day)}${w.fatPct != null ? ` · body fat ${w.fatPct}%` : ""}`}
          value={<>{kg(w.kg)} <small className="text-xs font-normal text-gray-500">kg</small></>} />
      ) });
    }
    for (const x of dexa) {
      const files = filesOf(`dexa:${x.id}`);
      const facts = [x.facility, x.bodyFatPct != null && `body fat ${x.bodyFatPct}%`, x.leanMassKg != null && `lean ${x.leanMassKg} kg`, x.visceralFatMassKg != null && `visceral ${x.visceralFatMassKg} kg`].filter(Boolean).join(" · ");
      list.push({ key: `x${x.id}`, day: day(x.scanDate), order: 1, node: <Entry icon={<ScanLine size={17} />} tone="blue" title="DEXA scan" sub={`${nice(day(x.scanDate))}${facts ? ` · ${facts}` : ""}`} files={files} /> });
    }
    for (const d of docs.filter((d) => !d.ownerRef || !/^(dexa|diet):/.test(d.ownerRef))) {
      const blood = d.docType === "blood_test";
      list.push({ key: `d${d.id}`, day: day(d.docDate) || day(d.createdAt), order: 1, node: (
        <Entry icon={blood ? <Droplet size={17} /> : d.docType === "dexa_report" ? <ScanLine size={17} /> : <FileText size={17} />} tone={blood ? "red" : "blue"} href={docUrl(d.id)}
          title={d.title} sub={`${nice(day(d.docDate) || day(d.createdAt))} · ${docLabel(d.docType)} · ${d.fileName.split(".").pop()?.toUpperCase()}`}
          action={<button type="button" onClick={() => remove(`/api/fitness/documents/${d.id}`, `"${d.title}"`, true)} className="hit rounded-full px-2 py-1 text-xs text-gray-400 hover:bg-red-500/10 hover:text-red-600">Delete</button>} />
      ) });
    }
    for (const p of phases) {
      const files = filesOf(`diet:${p.id}`);
      const len = p.endDate ? daysBetween(p.startDate, p.endDate) + 1 : null;
      list.push({ key: `ps${p.id}`, day: p.startDate, order: 0, node: <Entry icon={<Salad size={17} />} tone="orange" onClick={() => setDialog({ kind: "diet", phase: p })} title={`Diet started · ${p.kcalPerDay.toLocaleString()} kcal/day`} sub={`${nice(p.startDate)} · ${p.endDate ? `until ${nice(p.endDate)}` : "no end date"}${p.notes ? ` · ${p.notes}` : ""}`} files={files} /> });
      if (p.endDate && p.endDate < today) {
        const a = weightOn(weighIns, p.startDate, suspect), b = weightOn(weighIns, p.endDate, suspect);
        list.push({ key: `pe${p.id}`, day: p.endDate, order: 3, node: <Entry icon={<Salad size={17} />} tone="grey" onClick={() => setDialog({ kind: "diet", phase: p })} title={`Diet ended · ${p.kcalPerDay.toLocaleString()} kcal/day`} sub={`${nice(p.endDate)} · ran ${len} days${a && b ? ` · ${kg(a.kg)} → ${kg(b.kg)} kg` : ""}`} /> });
      }
    }
    for (const n of notes) list.push({ key: `n${n.id}`, day: n.date, order: 4, node: <Entry icon={<NotebookPen size={17} />} tone="yellow" onClick={() => setDialog({ kind: "note", note: n })} title="Note" sub={nice(n.date)} text={n.text} /> });
    return list.sort((a, b) => b.day.localeCompare(a.day) || b.order - a.order);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, weighIns, suspect, body, dexa, docs, phases, notes]);

  // ---- graph ----
  const rangeDays = RANGE_DAYS[range];
  const from = !today ? "" : rangeDays ? addDays(today, -rangeDays) : trusted[0]?.day ?? today;
  const shown = trusted.filter((w) => w.day >= from && w.day <= today);
  const first = shown[0];
  const sinceDiet = current && latest ? weightOn(weighIns, current.startDate, suspect) : null;
  const delta = latest && (sinceDiet ? latest.kg - sinceDiet.kg : first ? latest.kg - first.kg : null);
  const latestFat = [...weighIns].filter((w) => w.fatPct != null && !suspect.has(w.id)).sort((a, b) => b.day.localeCompare(a.day))[0]?.fatPct ?? null;

  return (
    <motion.div {...pageEnter} className="flex min-h-screen flex-col gap-6 p-5 sm:p-8">
      <div className="flex items-center gap-3">
        <IconChip icon="fitness" tint="mint" />
        <div>
          <h1 className="text-3xl font-bold">Fitness</h1>
          <p className="text-sm text-gray-500">Weight, DEXA scans, blood reports, diets and notes. Everything logged by hand.</p>
        </div>
      </div>

      {loading || !today ? <p className="rounded-card border border-surface-muted bg-surface p-10 text-center text-sm text-gray-500">Loading…</p> : (
        <section className="overflow-hidden rounded-card bg-surface shadow-[var(--shadow)]">
          <div className="px-6 pb-4 pt-5 text-white sm:px-7" style={{ background: "linear-gradient(135deg, #0f9d8a, #13b5a0)" }}>
            <div className="flex flex-wrap items-end gap-x-7 gap-y-3">
              <div>
                <p className="text-xs font-semibold tracking-[0.12em] opacity-90">WEIGHT</p>
                <p className="text-5xl font-light leading-none">{latest ? kg(latest.kg) : "—"} <small className="text-lg">kg</small></p>
              </div>
              {delta != null && <div className="text-sm opacity-95"><b className="block text-lg font-semibold">{delta <= 0 ? "▼" : "▲"} {kg(Math.abs(delta))} kg</b>{sinceDiet ? "since the diet started" : `in the last ${range === "All" ? "all time" : range}`}</div>}
              {latestFat != null && <div className="text-sm opacity-95"><b className="block text-lg font-semibold">{latestFat} %</b>body fat</div>}
              <div className="ml-auto flex gap-1.5" role="group" aria-label="Graph range">
                {(Object.keys(RANGE_DAYS) as Range[]).map((r) => <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)} className={`hit rounded-full border px-3 py-0.5 text-xs ${range === r ? "border-white bg-white font-semibold text-[#0f9d8a]" : "border-white/50 hover:bg-white/10"}`}>{r}</button>)}
              </div>
            </div>
            <WeightGraph points={shown} from={from} to={today} phases={phases} />
          </div>

          <div className="flex flex-wrap gap-2 border-b border-surface-muted px-6 py-3.5 sm:px-7">
            <Action onClick={() => setDialog({ kind: "weight" })} icon={<Scale size={15} />}>Log weight</Action>
            <Action onClick={() => setDialog({ kind: "upload", type: "dexa_report" })} icon={<ScanLine size={15} />}>Upload DEXA</Action>
            <Action onClick={() => setDialog({ kind: "upload", type: "blood_test" })} icon={<Droplet size={15} />}>Upload blood report</Action>
            <Action onClick={() => setDialog({ kind: "diet", phase: current ?? undefined })} icon={<Salad size={15} />} diet>Diet</Action>
            <Action onClick={() => setDialog({ kind: "note" })} icon={<NotebookPen size={15} />}>Add note</Action>
            <a href={recordsHref(FITNESS_FOLDER)} className="hit ml-auto flex items-center gap-1.5 self-center text-[13px] font-medium text-gray-500 hover:text-accent" title="Every report and plan uploaded here is kept in Files › Records › Fitness"><FolderOpen size={15} />Files › Records › Fitness</a>
          </div>

          {current ? <DietCard p={current} today={today} files={filesOf(`diet:${current.id}`)} start={weightOn(weighIns, current.startDate, suspect)} now={latest} onEdit={() => setDialog({ kind: "diet", phase: current })} onEnd={() => endDiet(current)} /> : (
            <div className="mx-6 mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-orange-300/60 px-4 py-3 text-sm text-gray-500 sm:mx-7">
              <Salad size={18} className="text-orange-500" />No diet running.
              <button type="button" onClick={() => setDialog({ kind: "diet" })} className="hit font-semibold text-orange-700 hover:underline dark:text-orange-400">Start a diet</button>
            </div>
          )}

          <div className="px-6 pb-6 sm:px-7">
            {items.length === 0 ? <p className="py-10 text-center text-sm text-gray-500">Nothing logged yet. Start with your weight.</p>
              : items.map((it, i) => {
                const month = new Date(`${it.day}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
                const prev = i > 0 ? new Date(`${items[i - 1].day}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) : "";
                return <div key={it.key}>{month !== prev && <h2 className="mt-5 text-xs font-bold uppercase tracking-[0.06em] text-gray-500">{month}</h2>}{it.node}</div>;
              })}
          </div>
        </section>
      )}

      {dialog?.kind === "weight" && (
        <WeightForm initial={dialog.row ? { date: day(dialog.row.date), weightKg: String(dialog.row.weightKg ?? ""), bodyFatPct: dialog.row.bodyFatPct != null ? String(dialog.row.bodyFatPct) : "" } : { date: today, weightKg: "", bodyFatPct: "" }}
          onSubmit={(f) => saveWeight(f, dialog.row)} onDelete={dialog.row ? () => remove(`/api/fitness/body?id=${dialog.row!.id}`, "this weigh-in") : undefined} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === "upload" && <UploadForm kind={dialog.type} today={today} onSubmit={uploadReport} onClose={() => setDialog(null)} />}
      {dialog?.kind === "diet" && (
        <DietForm editing={!!dialog.phase} attachments={dialog.phase ? filesOf(`diet:${dialog.phase.id}`) : []}
          initial={dialog.phase ? { kcalPerDay: String(dialog.phase.kcalPerDay), startDate: dialog.phase.startDate, endDate: dialog.phase.endDate ?? "", notes: dialog.phase.notes ?? "" } : { kcalPerDay: "", startDate: today, endDate: "", notes: "" }}
          onSubmit={(f, file) => saveDiet(f, file, dialog.phase)} onDelete={dialog.phase ? () => remove(`/api/fitness/phases?id=${dialog.phase!.id}`, "this diet", true) : undefined}
          onRemoveFile={async (id) => { const r = await send(`/api/fitness/documents/${id}`, "DELETE"); if (r.ok) load(); else setToast(r.error); }} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === "note" && (
        <NoteForm initial={dialog.note ? { date: dialog.note.date, text: dialog.note.text } : { date: today, text: "" }} onSubmit={(f) => saveNote(f, dialog.note)}
          onDelete={dialog.note ? () => remove(`/api/fitness/notes?id=${dialog.note!.id}`, "this note") : undefined} onClose={() => setDialog(null)} />
      )}
      {toast && <div role="status" className="fixed bottom-5 left-1/2 z-[70] -translate-x-1/2 rounded-full liquid-glass px-4 py-2.5 text-sm">{toast}</div>}
    </motion.div>
  );
}

function Action({ onClick, icon, diet = false, children }: { onClick: () => void; icon: React.ReactNode; diet?: boolean; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-semibold ${diet ? "bg-orange-100 text-orange-800 hover:bg-orange-200 dark:bg-orange-500/15 dark:text-orange-300" : "bg-teal-50 text-teal-800 hover:bg-teal-100 dark:bg-teal-500/15 dark:text-teal-300"}`}>{icon}{children}</button>;
}

const TONES = { teal: "bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300", blue: "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300", red: "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300",
  orange: "bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300", grey: "bg-surface-muted text-gray-500", yellow: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300", warn: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300" } as const;

// One timeline row. A row with onClick opens its editor; a row with href opens the file.
function Entry({ icon, tone, title, sub, text, value, files, onClick, href, action }: {
  icon: React.ReactNode; tone: keyof typeof TONES; title: string; sub: string; text?: string; value?: React.ReactNode; files?: { id: string; title: string }[];
  onClick?: () => void; href?: string; action?: React.ReactNode;
}) {
  const body = (
    <>
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${TONES[tone]}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <b className="block text-[15px] font-semibold">{title}</b>
        <span className="block text-[13px] text-gray-500">{sub}</span>
        {text && <span className="mt-1 block whitespace-pre-wrap text-sm">{text}</span>}
      </span>
      {value && <span className="shrink-0 whitespace-nowrap text-lg font-semibold">{value}</span>}
    </>
  );
  const cls = "flex w-full items-start gap-3 rounded-xl px-2 py-3 text-left hover:bg-surface-muted/50";
  return (
    <div className="border-b border-surface-muted last:border-b-0">
      <div className="flex items-start gap-2">
        {href ? <a href={href} target="_blank" rel="noopener" className={cls}>{body}</a> : onClick ? <button type="button" onClick={onClick} className={cls}>{body}</button> : <div className={cls}>{body}</div>}
        {action && <span className="pt-3">{action}</span>}
      </div>
      {files && files.length > 0 && (
        <div className="-mt-1 flex flex-wrap gap-1.5 pb-3 pl-14">
          {files.map((f) => <a key={f.id} href={docUrl(f.id)} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-lg border border-surface-muted bg-surface px-2.5 py-1 text-xs font-medium hover:border-accent"><Paperclip size={12} />{f.title}</a>)}
        </div>
      )}
    </div>
  );
}

function DietCard({ p, today, files, start, now, onEdit, onEnd }: { p: Phase; today: string; files: { id: string; title: string }[]; start: WeighIn | null; now: WeighIn | null; onEdit: () => void; onEnd: () => void }) {
  const pr = phaseProgress(p, today);
  return (
    <div className="mx-6 mt-4 grid gap-x-4 gap-y-2 rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 to-amber-50 p-4 dark:border-orange-500/30 dark:from-orange-500/10 dark:to-amber-500/5 sm:mx-7 sm:grid-cols-[auto_1fr_auto]">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-orange-300 text-orange-900 sm:row-span-3"><Salad size={22} /></span>
      <div>
        <p className="text-xs font-bold tracking-[0.1em] text-orange-700 dark:text-orange-300">CURRENT DIET</p>
        <p className="text-sm text-gray-500"><b className="mr-1 text-3xl font-bold text-[var(--text)]">{p.kcalPerDay.toLocaleString()}</b>kcal / day · {nice(p.startDate)} → {p.endDate ? nice(p.endDate, true) : "no end date"} · day {pr.day}{pr.total ? ` of ${pr.total}` : ""}</p>
      </div>
      <div className="flex gap-2 sm:row-span-1">
        <button type="button" onClick={onEdit} className="rounded-full border border-orange-200 bg-surface px-3 py-1.5 text-xs font-semibold text-orange-800 hover:bg-orange-50 dark:border-orange-500/30 dark:text-orange-300">Edit</button>
        <button type="button" onClick={onEnd} className="rounded-full border border-orange-200 bg-surface px-3 py-1.5 text-xs font-semibold text-orange-800 hover:bg-orange-50 dark:border-orange-500/30 dark:text-orange-300">End diet</button>
      </div>
      {pr.pct != null && <div className="h-2 overflow-hidden rounded-full bg-orange-200/70 sm:col-span-2" role="progressbar" aria-valuenow={Math.round(pr.pct * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Diet progress"><i className="block h-full rounded-full bg-orange-500" style={{ width: `${pr.pct * 100}%` }} /></div>}
      <div className="flex flex-wrap items-center gap-2.5 text-[13px] text-gray-600 dark:text-gray-400 sm:col-span-2">
        {files.map((f) => <a key={f.id} href={docUrl(f.id)} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 rounded-lg border border-orange-200 bg-surface px-2.5 py-1 text-xs font-semibold text-[var(--text)] hover:border-orange-400 dark:border-orange-500/30"><Paperclip size={12} />{f.title}</a>)}
        {start && now && <span>Started at {kg(start.kg)} kg · now {kg(now.kg)} kg</span>}
        {pr.left != null && <span>{pr.left === 0 ? "Last day" : `${pr.left} days to go`}</span>}
        {p.notes && <span className="italic">{p.notes}</span>}
      </div>
    </div>
  );
}

// The weight line over the chosen range with diet periods shaded. SVG stretches to the width; dots and labels are HTML.
function WeightGraph({ points, from, to, phases }: { points: WeighIn[]; from: string; to: string; phases: Phase[] }) {
  if (!points.length) return <p className="mt-4 rounded-xl bg-white/10 p-6 text-center text-sm">No weigh-ins in this range yet.</p>;
  const span = Math.max(1, daysBetween(from, to));
  const x = (d: string) => Math.min(100, Math.max(0, (daysBetween(from, d) / span) * 100));
  const lo = Math.floor(Math.min(...points.map((p) => p.kg)) - 0.5), hi = Math.ceil(Math.max(...points.map((p) => p.kg)) + 0.5);
  const y = (v: number) => 8 + ((hi - v) / Math.max(1, hi - lo)) * 84;
  const pts = points.map((p) => `${x(p.day)},${y(p.kg)}`).join(" ");
  const bands = phases.filter((p) => p.startDate <= to && (!p.endDate || p.endDate >= from)).map((p) => ({ p, a: x(p.startDate < from ? from : p.startDate), b: x(!p.endDate || p.endDate > to ? to : p.endDate) }));
  return (
    <div className="relative mt-3 h-36" aria-label={`Weight from ${nice(from)} to ${nice(to)}`} role="img">
      {bands.map(({ p, a, b }) => (
        <div key={p.id} className="absolute inset-y-0 rounded-md" style={{ left: `${a}%`, width: `${Math.max(0.5, b - a)}%`, background: "rgba(255,179,87,.28)", borderLeft: "1px dashed rgba(255,214,160,.9)" }}>
          <span className="absolute left-1.5 top-1 whitespace-nowrap text-[11px] font-bold">🥗 {p.kcalPerDay.toLocaleString()} kcal diet</span>
        </div>
      ))}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
        {points.length > 1 && <polygon points={`${x(points[0].day)},100 ${pts} ${x(points[points.length - 1].day)},100`} fill="rgba(255,255,255,.16)" />}
        <polyline points={pts} fill="none" stroke="#fff" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      {points.map((p) => <span key={p.id} title={`${nice(p.day)}: ${kg(p.kg)} kg`} className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow" style={{ left: `${x(p.day)}%`, top: `${y(p.kg)}%` }} />)}
      <span className="absolute -bottom-0.5 left-0 text-[10px] opacity-80">{nice(from)}</span>
      <span className="absolute -bottom-0.5 right-0 text-[10px] opacity-80">Today</span>
    </div>
  );
}
