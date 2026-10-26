"use client";

import { useState } from "react";
import { POLICIES, TWOFA_TYPES, TYPES } from "@/lib/vault/model";
import { Segmented } from "@/components/ui/Segmented";
import { AppIcon } from "@/components/icons/AppIcon";
import { isHighRisk, PasswordField } from "./PasswordMeter";
import { Locked, POLICY_LABEL, vaultApi, type Collection, type Row } from "./api";
import s from "./vault.module.css";

// Add account / Edit details.
export function AccountForm({
  account,
  collections,
  onCancel,
  onSaved,
  onLocked,
}: {
  account?: Row;
  collections: Collection[];
  onCancel: () => void;
  onSaved: (id: string) => void;
  onLocked: () => void;
}) {
  const editing = !!account;
  const [v, setV] = useState({
    collectionId: account?.collectionId ?? collections[0]?.id ?? "",
    type: account?.type ?? "Mail",
    name: account?.name ?? "",
    uri: account?.uri ?? "",
    username: account?.username ?? "",
    password: "",
    twofa: account ? (account.twofaEnabled ? "yes" : "no") : "",
    twofaTypes: account?.twofaTypes ?? ([] as string[]),
    policy: account?.policy ?? "180",
    notes: account?.notes ?? "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<typeof v>) => setV((cur) => ({ ...cur, ...patch }));
  const toggleType = (t: string) =>
    set({ twofaTypes: v.twofaTypes.includes(t) ? v.twofaTypes.filter((x) => x !== t) : [...v.twofaTypes, t] });

  const problem = !v.name.trim()
    ? "Name is required"
    : !v.username.trim()
    ? "Username is required"
    : !editing && !v.password
    ? "Password is required"
    : !editing && isHighRisk(v.password)
    ? "High-risk passwords can't be saved"
    : !v.twofa
    ? "Please select whether two-step verification is enabled"
    : v.twofa === "yes" && !v.twofaTypes.length
    ? "Select at least one 2-step verification method"
    : "";

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError("");
    const fields = {
      collectionId: v.collectionId,
      type: v.type,
      name: v.name,
      uri: v.uri,
      username: v.username,
      twofaEnabled: v.twofa === "yes",
      twofaTypes: v.twofa === "yes" ? v.twofaTypes : [],
      policy: v.policy,
      notes: v.notes,
    };
    try {
      if (editing) {
        await vaultApi(`/accounts/${encodeURIComponent(account.id)}`, { method: "PUT", body: fields });
        onSaved(account.id);
      } else {
        const form = new FormData();
        for (const [k, val] of Object.entries({ ...fields, password: v.password })) {
          if (Array.isArray(val)) val.forEach((x) => form.append(k, x));
          else form.append(k, String(val));
        }
        if (file && v.twofa === "yes") form.append("backupFile", file);
        const created = await vaultApi<{ id: string }>("/accounts", { body: form });
        onSaved(created.id);
      }
    } catch (err) {
      if (err instanceof Locked) {
        onLocked();
        return;
      }
      setError(err instanceof Error ? err.message : "Couldn't save account");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-6">
      <button
        type="button"
        className="inline-flex items-center gap-2 self-start rounded-full bg-surface-muted px-4 py-2 text-xs font-semibold text-fg transition-colors hover:bg-container hover:text-on-container"
        onClick={onCancel}
      >
        <AppIcon name="arrow-left" size={14} />
        <span>{editing ? "Back to account" : "Back to accounts"}</span>
      </button>

      <form
        onSubmit={save}
        className="flex flex-col gap-5 rounded-card bg-surface p-6 sm:p-8 shadow-[var(--shadow)]"
      >
        <div>
          <h2 className="text-xl font-bold tracking-tight text-fg">
            {editing ? `Edit ${account.name}` : "Add New Account"}
          </h2>
          <p className="mt-1 text-xs text-muted">
            All fields are encrypted client-side using WebCrypto before storage.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className={s.field}>
            Collection
            <select
              className={s.input}
              value={v.collectionId}
              onChange={(e) => set({ collectionId: e.target.value })}
            >
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className={s.field}>
            Type
            <select className={s.input} value={v.type} onChange={(e) => set({ type: e.target.value })}>
              {TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
        </div>

        <label className={s.field}>
          Account / Service Name
          <input
            className={s.input}
            value={v.name}
            onChange={(e) => set({ name: e.target.value })}
            placeholder="e.g. Google, GitHub, Amazon"
            maxLength={120}
            required
          />
        </label>

        <label className={s.field}>
          Website or Portal URL
          <input
            className={s.input}
            value={v.uri}
            onChange={(e) => set({ uri: e.target.value })}
            placeholder="https://accounts.google.com"
            inputMode="url"
            maxLength={500}
          />
        </label>

        <label className={s.field}>
          Username or Email
          <input
            className={s.input}
            value={v.username}
            onChange={(e) => set({ username: e.target.value })}
            placeholder="yourname@example.com"
            autoComplete="off"
            maxLength={200}
            required
          />
        </label>

        {!editing && (
          <PasswordField value={v.password} onChange={(password) => set({ password })} />
        )}

        <div className="flex flex-col gap-3 pt-3 border-t border-line">
          <span className="text-xs font-semibold text-muted">Two-Step Verification</span>
          <div className="max-w-[240px]">
            <Segmented<"yes" | "no">
              label="Two-step verification status"
              value={v.twofa ? (v.twofa as "yes" | "no") : null}
              onChange={(val) => set({ twofa: val })}
              options={[
                { value: "yes", label: "Enabled" },
                { value: "no", label: "Disabled" },
              ]}
            />
          </div>

          {v.twofa === "yes" && (
            <div className="flex flex-col gap-3 pt-1">
              <span className="text-xs text-muted">Verification methods (select all that apply):</span>
              <div className="grid gap-2 sm:grid-cols-2">
                {TWOFA_TYPES.map((t) => (
                  <label key={t} className={s.check}>
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-accent"
                      checked={v.twofaTypes.includes(t)}
                      onChange={() => toggleType(t)}
                    />
                    <span className="text-sm font-medium text-fg">{t}</span>
                  </label>
                ))}
              </div>
              {!v.twofaTypes.length && (
                <div className="text-xs font-medium text-danger">Pick at least one 2-step type.</div>
              )}
              {!editing && (
                <div className="mt-2 flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-muted">Backup codes file (optional)</span>
                  <label className={s.drop}>
                    <span className="text-accent">
                      <AppIcon name="upload" size={24} />
                    </span>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-sm font-semibold text-fg truncate">
                        {file ? file.name : "Attach backup codes file"}
                      </span>
                      <span className="text-xs text-muted">
                        PDF, image or text · encrypted with your zero-knowledge master key
                      </span>
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.txt"
                      className="absolute inset-0 opacity-0 cursor-pointer"
                      onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    />
                  </label>
                </div>
              )}
            </div>
          )}
          {v.twofa === "no" && (
            <div className={s.warn}>
              Risk alert: Two-step verification is off. Anyone with this password could access your account.
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className={s.field}>
            Password Rotation Policy
            <select
              className={s.input}
              value={v.policy}
              onChange={(e) => set({ policy: e.target.value })}
            >
              {POLICIES.map((p) => (
                <option key={p} value={p}>
                  {POLICY_LABEL[p]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className={s.field}>
          Notes &amp; Description
          <textarea
            className={s.input}
            rows={3}
            value={v.notes}
            onChange={(e) => set({ notes: e.target.value })}
            maxLength={2000}
            placeholder="Add any additional encrypted notes or instructions…"
          />
        </label>

        <div className={s.note}>
          Password history is preserved under Versions with every update.
        </div>

        {error && <div className="text-xs font-semibold text-danger" role="alert">{error}</div>}

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" className={s.btnOutline} onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className={s.btn} disabled={busy}>
            {busy ? "Saving…" : editing ? "Save Changes" : "Create Account"}
          </button>
        </div>
      </form>
    </div>
  );
}
