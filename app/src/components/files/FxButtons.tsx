"use client";

import { useState, type MouseEvent } from "react";

// Animated action buttons for Files (styles: .fx-* in globals.css). The icons are drawn inline because parts of them
// animate (the bin lid, the download arrow), which a stock icon can't do.
type Common = { label?: string; iconOnly?: boolean; className?: string; title?: string };

export function AddButton({ onClick, label = "Add", iconOnly, className = "", title }: Common & { onClick: (event: MouseEvent) => void }) {
  return (
    <button type="button" onClick={onClick} title={title ?? label} aria-label={title ?? label} className={`fx-btn fx-add ${iconOnly ? "fx-icon" : ""} ${className}`}>
      <svg className="fx-plus" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
      {!iconOnly && <span>{label}</span>}
    </button>
  );
}

export function AddFilesButton({ onClick, label = "Add files" }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} className="fx-btn fx-add-files">
      <span className="fx-bubble" aria-hidden>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
      </span>
      <span className="fx-label">{label}</span>
    </button>
  );
}

export function SaveButton({ href, fileName, label = "Save", iconOnly, className = "" }: Common & { href: string; fileName: string }) {
  return (
    <a href={href} download={fileName} onClick={(event) => event.stopPropagation()} title={`Save ${fileName}`} aria-label={`Save ${fileName}`} className={`fx-btn fx-save ${iconOnly ? "fx-icon" : ""} ${className}`}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <g className="fx-arrow"><path d="M12 3v11" /><path d="m7 10 5 5 5-5" /></g>
        <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
      </svg>
      {!iconOnly && <span>{label}</span>}
    </a>
  );
}

// Asks "Are you sure?" before calling onConfirm.
export function DeleteButton({ fileName, onConfirm, label = "Delete", iconOnly, className = "" }: Common & { fileName: string; onConfirm: () => void }) {
  return (
    <button type="button" title={`Delete ${fileName}`} aria-label={`Delete ${fileName}`} className={`fx-btn fx-delete ${iconOnly ? "fx-icon" : ""} ${className}`}
      onClick={(event) => { event.stopPropagation(); if (window.confirm(`Move "${fileName}" to the Trash? It can be restored from the Trash in Settings > Data & Storage.`)) onConfirm(); }}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <g className="fx-lid"><path d="M3 6h18" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></g>
        <path d="M5 6l1 14a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2l1-14" /><path d="M10 11v6M14 11v6" />
      </svg>
      {!iconOnly && <span>{label}</span>}
    </button>
  );
}

// Copies text (a file's link) and flips to a tick for a moment.
export function CopyButton({ text, label = "Copy link", iconOnly, className = "" }: Common & { text: string }) {
  const [copied, setCopied] = useState(false);
  async function copy(event: MouseEvent) {
    event.stopPropagation();
    try { await navigator.clipboard.writeText(text); } catch { return; }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }
  return (
    <button type="button" onClick={copy} data-copied={copied} title={copied ? "Copied!" : label} aria-label={label} className={`fx-btn fx-copy ${iconOnly ? "fx-icon" : ""} ${className}`}>
      <svg className="fx-copyicon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>
      <svg className="fx-check" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12 5 5 9-10" /></svg>
      {!iconOnly && <span aria-live="polite">{copied ? "Copied!" : label}</span>}
    </button>
  );
}

// Drag-and-drop upload box (the user's uiverse design; styles .file-upload-* in globals.css).
// Clicking it, or Enter/Space, opens the file picker; dropped files go to onFiles.
export function DropZone({ onFiles, onBrowse, busy, title, hint }: { onFiles: (files: FileList) => void; onBrowse: () => void; busy: boolean; title: string; hint: string }) {
  const [over, setOver] = useState(false);
  return (
    <div className="file-upload-form">
      <div role="button" tabIndex={0} data-over={over} aria-label={title} aria-busy={busy} className="file-upload-label"
        onClick={onBrowse}
        onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onBrowse(); } }}
        onDragEnter={(event) => { event.preventDefault(); setOver(true); }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setOver(false); }}
        onDrop={(event) => { event.preventDefault(); setOver(false); if (event.dataTransfer.files.length) onFiles(event.dataTransfer.files); }}>
        <div className="file-upload-design">
          <svg viewBox="0 0 640 512" height="1em" aria-hidden="true">
            <path d="M144 480C64.5 480 0 415.5 0 336c0-62.8 40.2-116.2 96.2-135.9c-.1-2.7-.2-5.4-.2-8.1c0-88.4 71.6-160 160-160c59.3 0 111 32.2 138.7 80.2C409.9 102 428.3 96 448 96c53 0 96 43 96 96c0 12.2-2.3 23.8-6.4 34.6C596 238.4 640 290.1 640 352c0 70.7-57.3 128-128 128H144zm79-217c-9.4 9.4-9.4 24.6 0 33.9s24.6 9.4 33.9 0l39-39V392c0 13.3 10.7 24 24 24s24-10.7 24-24V257.9l39 39c9.4 9.4 24.6 9.4 33.9 0s9.4-24.6 0-33.9l-80-80c-9.4-9.4-24.6-9.4-33.9 0l-80 80z" />
          </svg>
          <p className="font-semibold">{busy ? "Uploading…" : over ? "Drop to upload" : "Drag and Drop"}</p>
          <p className="text-sm text-gray-500">or</p>
          <span className="browse-button text-sm font-medium">Browse file</span>
          <p className="text-xs text-gray-500 sm:ml-2 sm:border-l sm:border-line sm:pl-3">{hint}</p>
        </div>
      </div>
    </div>
  );
}

// Duplicate: makes "name - Copy.ext" (the back page slides out on hover).
export function DuplicateButton({ onClick, label = "Duplicate", iconOnly, className = "" }: Common & { onClick: () => void }) {
  return (
    <button type="button" title={label} aria-label={label} className={`fx-btn fx-dup ${iconOnly ? "fx-icon" : ""} ${className}`} onClick={(event) => { event.stopPropagation(); onClick(); }}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect className="fx-page" x="3" y="3" width="12" height="12" rx="2" /><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M15 13v4M13 15h4" />
      </svg>
      {!iconOnly && <span>{label}</span>}
    </button>
  );
}

// Hide / Unhide: hidden files only show with View > Show > Hidden items (the eye blinks shut on hover).
export function HideButton({ hidden, onClick, iconOnly, className = "" }: Common & { hidden: boolean; onClick: () => void }) {
  const label = hidden ? "Unhide" : "Hide";
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={hidden} className={`fx-btn fx-hide ${iconOnly ? "fx-icon" : ""} ${className}`} onClick={(event) => { event.stopPropagation(); onClick(); }}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <g className="fx-eye"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></g>
        {!hidden && <path className="fx-slash" d="M4 4l16 16" />}
      </svg>
      {!iconOnly && <span>{label}</span>}
    </button>
  );
}
