"use client";

import { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { AdminSupportInbox } from "@/components/settings/AdminSupportInbox";
import { CAPACITY_STYLES } from "@/components/admin/SystemHealthMeter";
import { PageHeader } from "@/components/ui/PageHeader";
import { MacCard, SettingsPanel } from "@/components/settings/MacControls";
import { dateLocale } from "@/lib/displayState";
import { capacityLevel, hasInviteSlot, MAX_USERS } from "@/lib/invitesCore";
import { pageEnter } from "@/lib/motion";
import { USER_QUOTAS } from "@/lib/quotasCore";
import {
  Check,
  Copy,
  Link2,
  Plus,
  RefreshCw,
  Trash2,
} from "@/components/icons/lucide";

interface TenantUser {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "MEMBER";
  isActive: boolean;
  joinedAt: string;
  stats: {
    expenses: number;
    healthLogs: number;
    vaultItems: number;
  };
}

interface ActiveInvite {
  id: string;
  token: string;
  role: "ADMIN" | "MEMBER";
  expiresAt: string;
  createdAt: string;
  createdBy: string;
}


export default function UserManagementPage() {
  const [users, setUsers] = useState<TenantUser[]>([]);
  const [invites, setInvites] = useState<ActiveInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [newInviteExpiry, setNewInviteExpiry] = useState<number>(168); // 7 days
  const [createdInviteUrl, setCreatedInviteUrl] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TenantUser | null>(null);
  const [deleteForm, setDeleteForm] = useState({ confirm: "", password: "" });
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const memberCount = users.filter((u) => u.role === "MEMBER").length;
  const inviteSlotFree = hasInviteSlot(users.length, invites.length);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, iRes] = await Promise.all([
        fetch("/api/settings/users"),
        fetch("/api/settings/users/invites"),
      ]);

      if (uRes.ok) {
        const uData = await uRes.json();
        setUsers(uData.users || []);
      }
      if (iRes.ok) {
        const iData = await iRes.json();
        setInvites(iData.invites || []);
      }
    } catch {
      showToast("Failed to load user administration data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleGenerateInvite(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/settings/users/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expiresInHours: newInviteExpiry }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate invite");

      setCreatedInviteUrl(data.invite.inviteUrl);
      loadData();
      showToast("Invite link created");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Error generating invite");
    }
  }

  async function handleToggleActive(userId: string, currentStatus: boolean) {
    const actionWord = currentStatus ? "deactivate" : "activate";
    if (!window.confirm(`Are you sure you want to ${actionWord} this account?`)) return;

    try {
      const res = await fetch("/api/settings/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, isActive: !currentStatus }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update account status");

      loadData();
      showToast(`User account ${actionWord}d.`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to update status");
    }
  }

  async function handleInvalidateSessions(userId: string) {
    if (!window.confirm("Sign this account out on every device? It can sign in again with its password.")) return;

    try {
      const res = await fetch("/api/settings/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, revokeSessions: true }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to revoke sessions");

      showToast("Signed out on every device.");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to revoke sessions");
    }
  }

  // A member who forgot their password: the admin sets a temporary one (the app sends no email).
  const [resetTarget, setResetTarget] = useState<TenantUser | null>(null);
  const [resetForm, setResetForm] = useState({ newPassword: "", password: "" });
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  function openReset(user: TenantUser) {
    setResetForm({ newPassword: "", password: "" });
    setResetError(null);
    setResetTarget(user);
  }
  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setResetting(true);
    setResetError(null);
    try {
      const res = await fetch("/api/settings/users/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: resetTarget.id, ...resetForm }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Couldn't set the password");
      showToast(`${resetTarget.name}'s password is set and they're signed out everywhere. Share it with them; they can change it in Settings › Security.`);
      setResetTarget(null);
    } catch (err: unknown) {
      setResetError(err instanceof Error ? err.message : "Couldn't set the password");
    } finally {
      setResetting(false);
    }
  }

  function openDelete(user: TenantUser) {
    setDeleteForm({ confirm: "", password: "" });
    setDeleteError(null);
    setDeleteTarget(user);
  }

  async function handleDeleteMember(e: React.FormEvent) {
    e.preventDefault();
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch("/api/settings/users", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: deleteTarget.id, ...deleteForm }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete account");

      setDeleteTarget(null);
      loadData();
      showToast(data.message);
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : "Failed to delete account");
    } finally {
      setDeleting(false);
    }
  }

  async function handleRevokeInvite(id: string) {
    if (!window.confirm("Cancel this invite link? It stops working straight away.")) return;

    try {
      const res = await fetch(`/api/settings/users/invites?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });

      if (!res.ok) throw new Error("Failed to revoke token");

      loadData();
      showToast("Invite link cancelled.");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to revoke");
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopying(true);
    setTimeout(() => setCopying(false), 2000);
    showToast("Invite link copied");
  };

  const number = (n: number) => n.toLocaleString(dateLocale());
  const ROW = "flex flex-wrap items-center gap-x-5 gap-y-2 py-3.5 ps-5 pe-5 sm:ps-10 sm:pe-10";

  // Settings › Users & Access (since 2026-11-20 in Settings' panel style): the people who can sign in, then invites.
  return (
    <motion.div {...pageEnter} className="flex min-h-screen flex-col pb-16">
      <PageHeader
        title="Users & Access"
        subtitle="Who can sign in, and invite links for new people."
        back={{ href: "/settings?section=admin", label: "Settings" }}
        actions={
          <button type="button" onClick={loadData} className="hit inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-4 py-2 text-sm font-semibold text-fg hover:bg-surface-strong">
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>
        }
      />

      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-5 sm:p-8">
        <SettingsPanel title="People">
          <MacCard title="Places" description="Each person can be signed in on their phone and computer at the same time.">
            <div className="px-5 pb-2 pt-1 sm:px-10">
              <span className={`inline-block rounded-full px-3.5 py-1.5 text-sm font-bold tabular-nums ${CAPACITY_STYLES[capacityLevel(users.length)]}`}>
                {users.length} of {MAX_USERS} places used · 1 admin, {memberCount} {memberCount === 1 ? "member" : "members"}
              </span>
            </div>
          </MacCard>

          <MacCard title="Accounts">
            {loading && users.length === 0 && <p className="px-5 py-3 text-sm text-muted sm:px-10">Loading…</p>}
            {users.map((u) => (
              <div key={u.id} className={ROW}>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-container text-base font-bold text-on-container">
                  {u.name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-base font-bold text-fg">
                    <span className="min-w-0 break-words">{u.name}</span>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${u.isActive ? "bg-container text-on-container" : "bg-expense/10 text-expense"}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${u.isActive ? "bg-accent" : "bg-expense"}`} />
                      {u.isActive ? "Active" : "Deactivated"}
                    </span>
                  </p>
                  <p className="mt-0.5 break-all text-[13px] text-muted">
                    {u.email} · {u.role === "ADMIN" ? "Admin" : "Member"} · joined{" "}
                    {new Date(u.joinedAt).toLocaleDateString(dateLocale(), { month: "short", day: "numeric", year: "numeric" })}
                  </p>
                  <p className="mt-0.5 text-xs tabular-nums text-muted" title="Records kept, against each account's free-plan limit">
                    Cashflow {number(u.stats.expenses)} of {number(USER_QUOTAS.MAX_EXPENSES)} · Fitness {number(u.stats.healthLogs)} of {number(USER_QUOTAS.MAX_HEALTH_RECORDS)} · Vault {number(u.stats.vaultItems)} of {number(USER_QUOTAS.MAX_VAULT_ITEMS)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleInvalidateSessions(u.id)}
                    className="hit rounded-full bg-surface-muted px-3.5 py-1.5 text-xs font-semibold text-fg hover:bg-surface-strong"
                  >
                    Sign out everywhere
                  </button>
                  {u.role === "MEMBER" && (
                    <button
                      type="button"
                      onClick={() => openReset(u)}
                      className="hit rounded-full bg-surface-muted px-3.5 py-1.5 text-xs font-semibold text-fg hover:bg-surface-strong"
                    >
                      Set password
                    </button>
                  )}
                  {u.role === "MEMBER" && (
                    <button
                      type="button"
                      onClick={() => handleToggleActive(u.id, u.isActive)}
                      className={`hit rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${u.isActive ? "text-expense hover:bg-expense/10" : "bg-container text-on-container hover:opacity-90"}`}
                    >
                      {u.isActive ? "Deactivate" : "Activate"}
                    </button>
                  )}
                  {u.role === "MEMBER" && !u.isActive && (
                    <button
                      type="button"
                      onClick={() => openDelete(u)}
                      className="hit rounded-full px-3.5 py-1.5 text-xs font-semibold text-expense transition-colors hover:bg-expense/10"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </MacCard>

          <MacCard title="Invites" description="Each link works once, until it expires.">
            <div className={ROW}>
              <Plus size={26} className="shrink-0 text-fg/75" />
              <div className="min-w-0 flex-1">
                <p className="text-base font-bold text-fg">Invite someone</p>
                <p className="mt-0.5 text-[13px] text-muted">{inviteSlotFree ? "A one-time link to make a member account" : "Every place is taken or held by an invite"}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCreatedInviteUrl(null);
                  setInviteModalOpen(true);
                }}
                disabled={!inviteSlotFree}
                className="hit inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Create link
              </button>
            </div>
            {invites.map((inv) => (
              <div key={inv.id} className={ROW}>
                <Link2 size={26} className="shrink-0 text-fg/75" />
                <div className="min-w-0 flex-1">
                  <p className="text-base font-bold text-fg">Link for a new {inv.role === "ADMIN" ? "admin" : "member"}</p>
                  <p className="mt-0.5 text-[13px] text-muted">
                    Made by {inv.createdBy} · expires{" "}
                    {new Date(inv.expiresAt).toLocaleString(dateLocale(), { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => copyToClipboard(`${window.location.origin}/register?invite=${inv.token}`)}
                    className="hit inline-flex items-center gap-1.5 rounded-full bg-container px-3.5 py-1.5 text-xs font-semibold text-on-container hover:opacity-90"
                  >
                    <Copy size={13} />
                    <span>Copy link</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRevokeInvite(inv.id)}
                    aria-label="Cancel this invite link"
                    className="hit rounded-full p-2 text-muted transition-colors hover:bg-expense/10 hover:text-expense"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
            {!loading && invites.length === 0 && <p className="px-5 pb-2 text-[13px] text-muted sm:px-10">No invite links waiting.</p>}
          </MacCard>
        </SettingsPanel>
      </div>

      {/* Invite Generation Modal */}
      {inviteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-surface p-6 shadow-2xl">
            <h3 className="text-base font-bold text-fg">Create an invite link</h3>
            <p className="mt-1 text-xs text-muted">
              One person can use it once to make their own account.
            </p>

            {createdInviteUrl ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-2xl bg-surface-muted p-4">
                  <div className="mb-1 text-xs font-semibold text-fg">Invite link</div>
                  <div className="select-all break-all rounded-xl bg-surface p-2.5 font-mono text-xs text-muted">
                    {createdInviteUrl}
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => copyToClipboard(createdInviteUrl)}
                    className="hit inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-accent py-3 text-xs font-bold text-on-accent transition-all duration-150 hover:opacity-90 active:scale-95"
                  >
                    {copying ? <Check size={16} /> : <Copy size={16} />}
                    <span>{copying ? "Copied" : "Copy link"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setInviteModalOpen(false)}
                    className="hit rounded-full bg-surface-muted px-5 py-3 text-xs font-semibold text-fg hover:bg-surface-muted/80"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleGenerateInvite} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="invite-expiry" className="mb-1 block text-xs font-semibold text-muted">Link works for</label>
                  <select
                    id="invite-expiry"
                    value={newInviteExpiry}
                    onChange={(e) => setNewInviteExpiry(Number(e.target.value))}
                    className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-fg outline-none focus:border-accent"
                  >
                    <option value={24}>24 hours</option>
                    <option value={72}>3 days</option>
                    <option value={168}>7 days</option>
                    <option value={720}>30 days</option>
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setInviteModalOpen(false)}
                    className="hit rounded-full px-4 py-2 text-xs font-medium text-muted hover:text-fg"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    className="hit inline-flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 text-xs font-bold text-on-accent transition-all duration-150 hover:opacity-90 active:scale-95 shadow-sm"
                  >
                    <span>Create link</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Set a member's password */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onKeyDown={(e) => { if (e.key === "Escape") setResetTarget(null); }}>
          <form onSubmit={handleResetPassword} role="dialog" aria-modal="true" aria-labelledby="reset-title" className="liquid-glass w-full max-w-md space-y-4 rounded-3xl p-6">
            <div>
              <h3 id="reset-title" className="text-base font-semibold text-fg">Set a password for {resetTarget.name}</h3>
              <p className="mt-1 text-xs text-muted">
                For a member who forgot theirs. They&apos;re signed out everywhere; give them the new password and they can change it in Settings › Security.
              </p>
            </div>
            <div>
              <label htmlFor="reset-new" className="mb-1 block text-xs font-semibold text-muted">New password (at least 8 characters)</label>
              <input id="reset-new" type="text" autoFocus value={resetForm.newPassword} autoComplete="off" spellCheck={false}
                onChange={(e) => setResetForm((form) => ({ ...form, newPassword: e.target.value }))}
                className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-fg outline-none focus:border-accent" />
            </div>
            <div>
              <label htmlFor="reset-password" className="mb-1 block text-xs font-semibold text-muted">Your password</label>
              <input id="reset-password" type="password" value={resetForm.password} autoComplete="current-password"
                onChange={(e) => setResetForm((form) => ({ ...form, password: e.target.value }))}
                className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-fg outline-none focus:border-accent" />
            </div>
            {resetError && <p role="alert" className="text-xs font-medium text-danger">{resetError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setResetTarget(null)} className="hit rounded-full px-4 py-2 text-xs font-medium text-muted hover:text-fg">Cancel</button>
              <button type="submit" disabled={resetting || resetForm.newPassword.length < 8 || !resetForm.password}
                className="hit rounded-full bg-accent px-5 py-2 text-xs font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
                {resetting ? "Setting…" : "Set password"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete a deactivated member */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <form onSubmit={handleDeleteMember} className="liquid-glass w-full max-w-md space-y-4 rounded-3xl p-6">
            <div>
              <h3 className="text-base font-bold text-fg">Delete {deleteTarget.name}</h3>
              <p className="mt-1 text-xs text-muted">
                This permanently removes the account, all its records and its files, and frees a place. It can&apos;t be undone.
              </p>
            </div>

            <div>
              <label htmlFor="delete-confirm" className="block text-xs font-semibold text-muted mb-1">
                Type <span className="text-fg">{deleteTarget.name}</span> to confirm
              </label>
              <input
                id="delete-confirm"
                value={deleteForm.confirm}
                onChange={(e) => setDeleteForm((form) => ({ ...form, confirm: e.target.value }))}
                autoComplete="off"
                className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-fg outline-none focus:border-accent"
              />
            </div>

            <div>
              <label htmlFor="delete-password" className="block text-xs font-semibold text-muted mb-1">Your password</label>
              <input
                id="delete-password"
                type="password"
                value={deleteForm.password}
                onChange={(e) => setDeleteForm((form) => ({ ...form, password: e.target.value }))}
                autoComplete="current-password"
                className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-fg outline-none focus:border-accent"
              />
            </div>

            {deleteError && <p role="alert" className="text-xs font-medium text-danger">{deleteError}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="hit rounded-full px-4 py-2 text-xs font-medium text-muted hover:text-fg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deleting || !deleteForm.password || deleteForm.confirm !== deleteTarget.name}
                className="hit rounded-full bg-danger px-5 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleting ? "Deleting…" : "Delete for good"}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="px-5 pb-8 sm:px-8">
        <AdminSupportInbox />
      </div>

      {/* Toast Notification */}
      {toast && (
        <div role="status" className="fixed bottom-6 left-1/2 z-[70] -translate-x-1/2 rounded-full liquid-glass px-5 py-2.5 text-sm font-semibold shadow-lg">
          {toast}
        </div>
      )}
    </motion.div>
  );
}
