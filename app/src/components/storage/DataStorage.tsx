"use client";

import { Backends } from "./Backends";
import { Backups } from "./Backups";
import { Cleanup } from "./Cleanup";
import { ExportImport } from "./ExportImport";
import { Overview } from "./Overview";
import { System } from "./System";
import { Uploads } from "./Uploads";

// Settings > Data & Storage (DATA_STORAGE.md). One card per section; both admins see and change everything.
export function DataStorage() {
  return (
    <div className="space-y-6">
      <Overview />
      <Backends />
      <Uploads />
      <Backups />
      <Cleanup />
      <ExportImport />
      <System />
    </div>
  );
}
