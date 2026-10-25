"use client";

import { useEffect, useState } from "react";
import { api, Card, input, secondary } from "./ui";

type Settings = { maxUploadMb: number; allowedTypes: string; thumbnails: boolean };

export function Uploads() {
  const [s, setS] = useState<Settings | null>(null);
  const [types, setTypes] = useState("");
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => { api<{ settings: Settings }>("/settings").then((d) => { setS(d.settings); setTypes(d.settings.allowedTypes.split(",").filter(Boolean).join(", ")); }); }, []);
  const save = async (patch: Partial<Settings>) => {
    setMessage(null);
    try { const d = await api<{ settings: Settings }>("/settings", { method: "PATCH", body: patch }); setS(d.settings); setTypes(d.settings.allowedTypes.split(",").filter(Boolean).join(", ")); setMessage({ text: "Saved", ok: true }); }
    catch (e) { setMessage({ text: e instanceof Error ? e.message : "Couldn't save", ok: false }); }
  };
  if (!s) return <Card title="Uploads"><p className="text-sm text-muted">Loading…</p></Card>;

  return (
    <Card title="Uploads" description="Limits for new files, and how photos are previewed.">
      <div className="grid gap-5 lg:grid-cols-2">
        <form className="flex flex-col gap-1 text-sm" onSubmit={(e) => { e.preventDefault(); save({ maxUploadMb: Number(new FormData(e.currentTarget).get("mb")) }); }}>
          <label htmlFor="max-mb" className="text-muted">Maximum upload size (MB per file)</label>
          <div className="flex gap-2"><input id="max-mb" name="mb" type="number" min={1} max={10240} defaultValue={s.maxUploadMb} className={`${input} w-32`} /><button className={secondary}>Save</button></div>
        </form>

        <form className="flex flex-col gap-1 text-sm lg:col-span-2" onSubmit={(e) => { e.preventDefault(); save({ allowedTypes: types }); }}>
          <label htmlFor="types" className="text-muted">Allowed file types (extensions, comma separated; empty = any type)</label>
          <textarea id="types" rows={2} className={input} value={types} onChange={(e) => setTypes(e.target.value)} placeholder="jpg, jpeg, png, heic, mp4, mov, pdf, docx, xlsx, txt, zip" />
          <div className="flex justify-end"><button className={secondary}>Save types</button></div>
        </form>

        <div className="flex flex-col gap-2 text-sm lg:col-span-2">
          <label className="flex items-center gap-2.5">
            <input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={s.thumbnails} onChange={(e) => save({ thumbnails: e.target.checked })} />
            <span>Show small thumbnails in the Photos grid, so it loads fast (each is made the first time it is shown)</span>
          </label>
        </div>
      </div>
      {message && <p role="status" className={`mt-4 text-sm ${message.ok ? "text-success" : "text-danger"}`}>{message.text}</p>}
    </Card>
  );
}
