"use client";

import { useState } from "react";
import { AppIcon } from "@/components/icons/AppIcon";

// The strip at the top of Spending: a statement dropped here, or chosen, opens the import preview.
export function StatementDropZone({ onFile }: { onFile: (file: File) => void }) {
  const [dragging, setDragging] = useState(false);
  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files[0];
        if (file) onFile(file);
      }}
      className={`flex cursor-pointer items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed px-4 py-3 text-center text-sm transition-colors focus-within:border-accent hover:border-accent ${dragging ? "border-accent bg-container text-on-container" : "border-line text-muted"}`}
    >
      <AppIcon name="upload" size={16} />
      <span>Drop a bank or card statement (.csv) here, or browse</span>
      <input
        type="file"
        accept=".csv,.txt,text/csv"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onFile(file);
        }}
      />
    </label>
  );
}
