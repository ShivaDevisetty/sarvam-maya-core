"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MacCard, MacField, MacSaveButton, SettingsPanel } from "@/components/settings/MacControls";
import { AccessibilityPanel, FormattingPanel, RegionPanel, type RegionProfile } from "@/components/settings/PreferencePanels";
import { AppearanceControls } from "@/theme/AppearanceControls";

export type MemberProfileData = RegionProfile & { name: string; email: string; nickname: string | null; theme: string; accentColor: string | null };

// A member's own profile, region and appearance on their Account page (ADR 0028), built from Settings' panels and saved
// through /api/account. Email and role are the admin's to change. A save that doesn't work keeps what was typed.
export function MemberProfile({ profile }: { profile: MemberProfileData }) {
  const router = useRouter();
  const [saving, setSaving] = useState<"profile" | "region" | null>(null);
  const [message, setMessage] = useState<{ where: "profile" | "region"; text: string; ok: boolean } | null>(null);

  async function save(where: "profile" | "region", patch: Record<string, unknown>) {
    if (saving) return;
    setSaving(where);
    setMessage(null);
    const response = await fetch("/api/account", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) }).catch(() => null);
    const body = await response?.json().catch(() => null);
    setSaving(null);
    const text = response?.ok ? "Saved" : body?.error ?? (response ? "Couldn't save. Try again." : "No connection. It may not be saved: try again.");
    setMessage({ where, text: response?.status === 401 ? "Your session has ended. Sign in again, then save." : text, ok: !!response?.ok });
    if (response?.ok) router.refresh();
  }
  const note = (where: "profile" | "region") => message?.where === where && (
    <p role={message.ok ? "status" : "alert"} className={`px-5 pt-2 text-sm sm:px-10 ${message.ok ? "text-income" : "text-expense"}`}>{message.text}</p>
  );

  return (
    <>
      <div id="account-profile" className="scroll-mt-20">
        <SettingsPanel title="Edit profile">
          <form onSubmit={(event) => {
            event.preventDefault(); // the fields keep what was typed, saved or not
            const form = new FormData(event.currentTarget);
            void save("profile", { name: form.get("name"), nickname: form.get("nickname") });
          }}>
            <MacCard title="Profile" description="Your name in the app. Your email is your sign-in; the administrator can change it.">
              <div className="grid gap-3.5 px-5 py-2 sm:grid-cols-2 sm:px-10">
                <MacField label="Full name" name="name" defaultValue={profile.name} />
                <MacField label="Display name / nickname" name="nickname" defaultValue={profile.nickname ?? ""} />
                <MacField label="Email" name="email" defaultValue={profile.email} disabled />
              </div>
            </MacCard>
            {note("profile")}
            <div className="flex justify-end px-5 pt-3 sm:px-10"><MacSaveButton saving={saving === "profile"} label="Save" /></div>
          </form>
        </SettingsPanel>
      </div>
      <div id="account-region" className="mt-6 scroll-mt-20">
        <SettingsPanel title="Region & Formats">
          <RegionPanel profile={profile} onSave={(patch) => void save("region", patch)} saving={saving === "region"} />
          {note("region")}
          <FormattingPanel own />
        </SettingsPanel>
      </div>
      <div id="account-appearance" className="mt-6 scroll-mt-20">
        <SettingsPanel title="Appearance">
          <MacCard title="Theme" description="Accent colour and light or dark.">
            <div className="px-5 py-2 sm:px-10"><AppearanceControls own initialTheme={profile.theme} initialAccent={profile.accentColor} /></div>
          </MacCard>
          <AccessibilityPanel own />
        </SettingsPanel>
      </div>
    </>
  );
}
