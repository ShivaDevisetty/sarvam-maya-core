"use client";

import { useEffect, useState, useCallback } from "react";
import { motion } from "framer-motion";
import { AdminSupportInbox } from "@/components/settings/AdminSupportInbox";
import { PageHeader } from "@/components/ui/PageHeader";
import { capacityLevel, hasInviteSlot, MAX_USERS } from "@/lib/invitesCore";
import { pageEnter } from "@/lib/motion";
import { USER_QUOTAS } from "@/lib/quotasCore";
import {
  Check,
  Copy,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  Users,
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

const CAPACITY_STYLES = {
  ok: "bg-tint-mint text-fg",
  warning: "bg-tint-yellow text-fg",
  full: "bg-danger text-white",
};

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
      showToast("1-Time Invite Link Generated!");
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
    if (!window.confirm("Revoke this invite token? The link will immediately become invalid.")) return;

    try {
      const res = await fetch(`/api/settings/users/invites?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });

      if (!res.ok) throw new Error("Failed to revoke token");

      loadData();
      showToast("Invite link revoked.");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to revoke");
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopying(true);
    setTimeout(() => setCopying(false), 2000);
    showToast("Invite link copied to clipboard!");
  };

  return (
    <motion.div {...pageEnter} className="flex min-h-screen flex-col pb-16">
      <PageHeader
        title="User Management"
        subtitle="Multi-tenant user directory, invite-only onboarding, and free-tier soft quotas."
      />

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-5 sm:p-8">
        {users.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className={`rounded-full px-4 py-2 text-sm font-bold ${CAPACITY_STYLES[capacityLevel(users.length)]}`}>
              Capacity: {users.length} / {MAX_USERS} Users (1 Admin, {memberCount} Members)
            </span>
            <p className="text-xs text-muted">Each user can log in simultaneously across iPhone, Android, and PC.</p>
          </div>
        )}

        {/* Quick Action Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-card bg-surface p-5 shadow-[var(--shadow)] sm:p-6">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-tint-peach text-fg">
              <Users size={20} />
            </span>
            <div>
              <h2 className="text-base font-bold text-fg">Tenant Directory</h2>
              <p className="text-xs text-muted">
                {users.length} registered tenant(s) · {invites.length} pending invite link(s)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={loadData}
              className="hit inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-4 py-2 text-xs font-semibold text-muted hover:text-fg hover:bg-tint-peach/40 transition-colors"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCreatedInviteUrl(null);
                setInviteModalOpen(true);
              }}
              disabled={!inviteSlotFree}
              title={inviteSlotFree ? undefined : "Every place is taken or held by a pending invite"}
              className="hit inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-xs font-bold text-on-accent transition-all duration-150 hover:opacity-90 active:scale-95 shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={16} />
              <span>Generate 1-Time Invite</span>
            </button>
          </div>
        </div>

        {/* User List Table */}
        <div className="overflow-hidden rounded-card bg-surface shadow-[var(--shadow)]">
          <div className="border-b border-line px-6 py-4">
            <h3 className="text-sm font-bold text-fg">Active Accounts</h3>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line/60 bg-surface-muted/40 text-[11px] font-bold uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-6 py-3.5">User</th>
                  <th className="px-6 py-3.5">Role</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5">Joined Date</th>
                  <th className="px-6 py-3.5">Neon Soft Quotas</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {users.map((u) => {
                  const expPct = Math.round((u.stats.expenses / USER_QUOTAS.MAX_EXPENSES) * 100);
                  const healthPct = Math.round((u.stats.healthLogs / USER_QUOTAS.MAX_HEALTH_RECORDS) * 100);
                  const vaultPct = Math.round((u.stats.vaultItems / USER_QUOTAS.MAX_VAULT_ITEMS) * 100);

                  return (
                    <tr key={u.id} className="hover:bg-surface-muted/40 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-fg">{u.name}</div>
                        <div className="text-[11px] text-muted">{u.email}</div>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            u.role === "ADMIN"
                              ? "bg-tint-peach text-fg"
                              : "bg-surface-muted text-fg border border-line"
                          }`}
                        >
                          <Shield size={12} />
                          <span>{u.role}</span>
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            u.isActive ? "bg-container text-on-container" : "bg-expense/10 text-expense"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${u.isActive ? "bg-accent" : "bg-expense"}`}
                          />
                          <span>{u.isActive ? "Active" : "Deactivated"}</span>
                        </span>
                      </td>
                      <td className="px-6 py-4 text-muted">
                        {new Date(u.joinedAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1 text-[11px] text-muted">
                          <div title="Expense Transactions Quota">
                            Expenses: <span className="font-semibold text-fg">{u.stats.expenses}/{USER_QUOTAS.MAX_EXPENSES.toLocaleString()}</span> ({expPct}%)
                          </div>
                          <div title="Health Logs Quota">
                            Health: <span className="font-semibold text-fg">{u.stats.healthLogs}/{USER_QUOTAS.MAX_HEALTH_RECORDS}</span> ({healthPct}%)
                          </div>
                          <div title="Vault Items Quota">
                            Vault: <span className="font-semibold text-fg">{u.stats.vaultItems}/{USER_QUOTAS.MAX_VAULT_ITEMS}</span> ({vaultPct}%)
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleInvalidateSessions(u.id)}
                            className="hit rounded-full px-2.5 py-1 text-xs font-medium text-muted hover:bg-surface-muted hover:text-fg transition-colors"
                            title="Sign this account out on every device"
                          >
                            Revoke Sessions
                          </button>
                          {u.role === "MEMBER" && (
                            <button
                              type="button"
                              onClick={() => handleToggleActive(u.id, u.isActive)}
                              className={`hit rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                                u.isActive
                                  ? "text-expense hover:bg-expense/10"
                                  : "text-fg hover:bg-container hover:text-on-container"
                              }`}
                            >
                              {u.isActive ? "Deactivate" : "Activate"}
                            </button>
                          )}
                          {u.role === "MEMBER" && !u.isActive && (
                            <button
                              type="button"
                              onClick={() => openDelete(u)}
                              className="hit rounded-full px-2.5 py-1 text-xs font-semibold text-expense transition-colors hover:bg-expense/10"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pending Invites Section */}
        <div className="overflow-hidden rounded-card bg-surface shadow-[var(--shadow)]">
          <div className="border-b border-line px-6 py-4">
            <h3 className="text-sm font-bold text-fg">Active 1-Time Invite Links</h3>
            <p className="text-xs text-muted">Single-use links. Once claimed or expired, they can no longer be used.</p>
          </div>

          {invites.length === 0 ? (
            <div className="p-8 text-center text-xs text-muted">
              No pending invite links. Generate one above to onboard a new tenant.
            </div>
          ) : (
            <div className="divide-y divide-line/60">
              {invites.map((inv) => (
                <div key={inv.id} className="flex flex-wrap items-center justify-between gap-4 p-5 hover:bg-surface-muted/40 transition-colors">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-fg">{inv.token.slice(0, 20)}…</span>
                      <span className="rounded-full bg-tint-peach px-2 py-0.5 text-[10px] font-bold text-fg">
                        {inv.role}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-muted">
                      Created by {inv.createdBy} · Expires on{" "}
                      {new Date(inv.expiresAt).toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        copyToClipboard(`${window.location.origin}/register?invite=${inv.token}`)
                      }
                      className="hit inline-flex items-center gap-1.5 rounded-full bg-container px-3.5 py-1.5 text-xs font-semibold text-on-container hover:opacity-90 transition-opacity"
                    >
                      <Copy size={13} />
                      <span>Copy Link</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRevokeInvite(inv.id)}
                      className="hit rounded-full p-2 text-muted hover:bg-expense/10 hover:text-expense transition-colors"
                      title="Revoke Invite Token"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Invite Generation Modal */}
      {inviteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-surface p-6 shadow-2xl">
            <h3 className="text-base font-bold text-fg">Generate 1-Time Invite Link</h3>
            <p className="mt-1 text-xs text-muted">
              Creates a secure single-use link for onboarding an independent tenant.
            </p>

            {createdInviteUrl ? (
              <div className="mt-5 space-y-4">
                <div className="rounded-2xl border border-line bg-surface-muted p-4">
                  <div className="text-xs font-semibold text-fg mb-1">Invite URL Created:</div>
                  <div className="break-all font-mono text-xs text-muted select-all bg-surface p-2.5 rounded-xl border border-line/60">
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
                    <span>{copying ? "Copied!" : "Copy Invite Link"}</span>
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
                  <label className="block text-xs font-semibold text-muted mb-1">Link Expiration</label>
                  <select
                    value={newInviteExpiry}
                    onChange={(e) => setNewInviteExpiry(Number(e.target.value))}
                    className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-xs font-medium text-fg outline-none focus:border-accent"
                  >
                    <option value={24}>24 Hours</option>
                    <option value={72}>3 Days</option>
                    <option value={168}>7 Days (Recommended)</option>
                    <option value={720}>30 Days</option>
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
                    <span>Generate Link</span>
                  </button>
                </div>
              </form>
            )}
          </div>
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
