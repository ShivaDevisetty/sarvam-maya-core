"use client";

import { AuditLog } from "./AuditLog";
import { Card } from "./ui";
import { Cleanup } from "./Cleanup";
import { GoogleDrive } from "./GoogleDrive";
import { Overview } from "./Overview";
import { Uploads } from "./Uploads";
import { ExportCsvRows } from "@/components/settings/CashflowSettings";

// Settings > Data & Storage (docs/data-storage.md). One section each; the admin sees and changes everything. The old
// "Data Migration Hub" is gone (2026-11-20): its statement import and JSON archive repeated Cashflow's importer and
// Export & import, and its weigh-in import is in Settings › Modules › Fitness. Export & import moved to Settings › Sync &
// Backup (2026-11-27), beside the Drive backup.
export function DataStorage() {
  return (
    <div className="space-y-2">
      <Overview />
      <GoogleDrive />
      <Uploads />
      <Cleanup />
      <Card title="Export a module as CSV" description="A spreadsheet of one module's records.">
        <div className="-mx-5 sm:-mx-10"><ExportCsvRows /></div>
      </Card>
      <AuditLog />
    </div>
  );
}
