"use client";

import { useState } from "react";
import { POLICIES, TWOFA_TYPES, TYPES } from "@/lib/vault/model";
import { isHighRisk, PasswordField } from "./PasswordMeter";
import { Locked, POLICY_LABEL, vaultApi, type Collection, type Row } from "./api";
import s from "./vault.module.css";

// Add account / Edit details. On edit the password isn't here: it changes through Change password (reason + view
// password), so it lands in Versions with who changed it.
export function AccountForm({ account, collections, onCancel, onSaved, onLocked }: { account?: Row; collections: Collection[]; onCancel: () => void; onSaved: (id: string) => void; onLocked: () => void }) {
  const editing = !!account;
  const [v, setV] = useState({
    collectionId: account?.collectionId ?? collections[0]?.id ?? "", type: account?.type ?? "Mail", name: account?.name ?? "", uri: account?.uri ?? "",
    username: account?.username ?? "", password: "", twofa: account ? (account.twofaEnabled ? "yes" : "no") : "", twofaTypes: account?.twofaTypes ?? [] as string[],
    policy: account?.policy ?? "180", notes: account?.notes ?? "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof v>) => setV((cur) => ({ ...cur, ...patch }));
  const toggleType = (t: string) => set({ twofaTypes: v.twofaTypes.includes(t) ? v.twofaTypes.filter((x) => x !== t) : [...v.twofaTypes, t] });

  const problem = !v.name.trim() ? "Name is required" : !v.username.trim() ? "Username is required"
    : !editing && !v.password ? "Password is required" : !editing && isHighRisk(v.password) ? "High-risk passwords can't be saved"
    : !v.twofa ? "Answer the two-step question" : v.twofa === "yes" && !v.twofaTypes.length ? "Pick at least one 2-step type" : "";

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (problem) { setError(problem); return; }
    setBusy(true); setError("");
    const fields = { collectionId: v.collectionId, type: v.type, name: v.name, uri: v.uri, username: v.username, twofaEnabled: v.twofa === "yes", twofaTypes: v.twofa === "yes" ? v.twofaTypes : [], policy: v.policy, notes: v.notes };
    try {
      if (editing) {
        await vaultApi(`/accounts/${encodeURIComponent(account.id)}`, { method: "PUT", body: fields });
        onSaved(account.id);
      } else {
        const form = new FormData();
        for (const [k, val] of Object.entries({ ...fields, password: v.password })) {
          if (Array.isArray(val)) val.forEach((x) => form.append(k, x)); else form.append(k, String(val));
        }
        if (file && v.twofa === "yes") form.append("backupFile", file);
        const created = await vaultApi<{ id: string }>("/accounts", { body: form });
        onSaved(created.id);
      }
    } catch (err) {
      if (err instanceof Locked) { onLocked(); return; }
      setError(err instanceof Error ? err.message : "Couldn't save");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="mx-auto flex w-full max-w-[720px] flex-col gap-[18px] px-6 py-6">
      <button type="button" className={`${s.link} self-start text-sm`} onClick={onCancel}>← {editing ? "Back to the account" : "All accounts"}</button>
      <h1 className="m-0 text-2xl font-semibold">{editing ? `Edit ${account.name}` : "Add account"}</h1>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={s.field}>Collection
          <select className={s.input} value={v.collectionId} onChange={(e) => set({ collectionId: e.target.value })}>
            {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className={s.field}>Type
          <select className={s.input} value={v.type} onChange={(e) => set({ type: e.target.value })}>
            {TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
      </div>
      <label className={s.field}>Name
        <input className={s.input} value={v.name} onChange={(e) => set({ name: e.target.value })} placeholder="Gmail" maxLength={120} required />
      </label>
      <label className={s.field}>Address (portal link)
        <input className={s.input} value={v.uri} onChange={(e) => set({ uri: e.target.value })} placeholder="https://accounts.google.com" inputMode="url" maxLength={500} />
      </label>
      <label className={s.field}>Username
        <input className={s.input} value={v.username} onChange={(e) => set({ username: e.target.value })} placeholder="yourname@gmail.com" autoComplete="off" maxLength={200} required />
      </label>

      {!editing && <PasswordField value={v.password} onChange={(password) => set({ password })} />}

      <div className="flex flex-col gap-2.5 pt-4" style={{ borderTop: "1px solid var(--pv-line)" }}>
        <span className={s.body}>Two-step verification</span>
        <div className="flex gap-2" role="radiogroup" aria-label="Two-step verification">
          {(["yes", "no"] as const).map((x) => (
            <button key={x} type="button" role="radio" aria-checked={v.twofa === x} className={`${s.toggle} ${v.twofa === x ? s.toggleOn : ""}`} onClick={() => set({ twofa: x })}>{x === "yes" ? "Yes" : "No"}</button>
          ))}
        </div>
        {v.twofa === "yes" && (
          <>
            <span className={s.body}>2-step types <span className={s.muted}>(pick all that apply)</span></span>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {TWOFA_TYPES.map((t) => (
                <label key={t} className={s.check}><input type="checkbox" className="h-[18px] w-[18px]" checked={v.twofaTypes.includes(t)} onChange={() => toggleType(t)} />{t}</label>
              ))}
            </div>
            {!v.twofaTypes.length && <div className={s.error}>Pick at least one 2-step type.</div>}
            {!editing && (
              <>
                <span className={`mt-1.5 ${s.body}`}>Backup codes file <span className={s.muted}>(optional)</span></span>
                <label className={s.drop}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--pv-blue)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M21.4 11.1l-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5" /></svg>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-[15px] font-semibold [overflow-wrap:anywhere]" style={{ color: "var(--pv-blue)" }}>{file ? file.name : "Attach backup codes file"}</span>
                    <span className={`text-xs ${s.muted}`}>PDF, image or text · stored encrypted in Vaultwarden, with a locked shortcut in Files › Documents › Vault</span>
                  </span>
                  <input type="file" accept=".pdf,.png,.jpg,.jpeg,.txt" className="absolute h-px w-px opacity-0" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                </label>
              </>
            )}
          </>
        )}
        {v.twofa === "no" && <div className={s.warn}>Risk: two-step verification is off. Anyone with the password can log in. Turn it on in the account if the site supports it.</div>}
      </div>

      <label className={s.field}>Change every
        <select className={`${s.input} max-w-[220px]`} value={v.policy} onChange={(e) => set({ policy: e.target.value })}>
          {POLICIES.map((p) => <option key={p} value={p}>{POLICY_LABEL[p]}</option>)}
        </select>
      </label>
      <label className={s.field}>Description
        <textarea className={s.input} rows={3} value={v.notes} onChange={(e) => set({ notes: e.target.value })} maxLength={2000} />
      </label>
      <div className={s.note}>Every password change is kept under Versions, so old passwords are never lost.</div>
      {error && <div className={s.error} role="alert">{error}</div>}
      <div className="flex justify-end gap-2.5">
        <button type="button" className={s.btnOutline} style={{ height: 40, padding: "0 20px" }} onClick={onCancel}>Cancel</button>
        <button type="submit" className={s.btn} style={{ height: 40, padding: "0 24px" }} disabled={busy}>{busy ? "Saving…" : editing ? "Save" : "Add"}</button>
      </div>
    </form>
  );
}
