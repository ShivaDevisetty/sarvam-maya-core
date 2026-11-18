"use client";

import { useRouter } from "next/navigation";
import type { FileKind } from "@/lib/fileKinds";
import { FilterPills } from "@/components/ui/FilterPills";

// Files' tab pills, the same on the main page and inside a shelf: each one is an address (?cat=, ?view=records), so
// Back and shared links keep working.
export type FilesTab = "all" | FileKind | "records";
const TABS: { value: FilesTab; label: string }[] = [
  { value: "all", label: "All" }, { value: "PHOTO", label: "Photos" }, { value: "VIDEO", label: "Videos" },
  { value: "DOCUMENT", label: "Documents" }, { value: "ZIP", label: "Zips" }, { value: "records", label: "Records" },
];

export function FilesTabs({ value }: { value: FilesTab }) {
  const router = useRouter();
  const go = (tab: FilesTab) => router.push(tab === "all" ? "/files" : tab === "records" ? "/files?view=records" : `/files?cat=${tab}`);
  return <FilterPills<FilesTab> value={value} onChange={go} options={TABS} wrap />;
}
