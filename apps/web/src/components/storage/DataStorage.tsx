"use client";

import { AuditLog } from "./AuditLog";
import { Cleanup } from "./Cleanup";
import { ExportImport } from "./ExportImport";
import { GoogleDrive } from "./GoogleDrive";
import { Overview } from "./Overview";
import { Uploads } from "./Uploads";
import { DataHub } from "@/components/settings/DataHub";

// Settings > Data & Storage (docs/data-storage.md). One card per section; both admins see and change everything.
export function DataStorage() {
  return (
    <div className="space-y-6">
      <DataHub />
      <Overview />
      <GoogleDrive />
      <Uploads />
      <Cleanup />
      <ExportImport />
      <AuditLog />
    </div>
  );
}
