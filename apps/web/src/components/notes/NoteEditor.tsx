"use client";

import { useEffect, useRef, useState } from "react";
import { Bold, Check, ChevronLeft, Heading, List, ListChecks, Pin, RotateCcw, Trash2, X } from "@/components/icons/lucide";
import { blocks, boldParts, toggleCheck, wordCount } from "@/lib/notesFormat";
import { dateLocale, hour12 } from "@/lib/displayState";
import { useSheetClose } from "@/components/ui/Sheet";

export type Note = { id: string; title: string; content: string; tags: string[]; pinned: boolean; deletedAt: string | null; createdAt: string; updatedAt: string };
type Patch = Partial<Pick<Note, "title" | "content" | "tags">>;

const longDate = (iso: string) => new Date(iso).toLocaleString(dateLocale(), { hour12: hour12(),  day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(",", " at");

// "**bold**" inside a line.
function Inline({ text }: { text: string }) {
  return <>{boldParts(text).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : <span key={i}>{part}</span>))}</>;
}

// One note, in Sarvix's style (ADR 0024): a row of round tools, the date, a big title, #tags, then the text. `inline` is
// the middle column on wide screens (no back arrow); otherwise it sits in the Notes sheet. Click the text to write
// (plain text with "[ ] ", "- ", "# " and **bold**); click away to see it formatted. Everything saves by itself.
export function NoteEditor({ note, inline = false, autoEdit, onSave, onPin, onTrash, onRestore, onDeleteForever, onBack }: {
  note: Note; inline?: boolean; autoEdit: boolean; onSave: (patch: Patch) => Promise<boolean>; onPin: () => void; onTrash: () => void; onRestore: () => void; onDeleteForever: () => void; onBack: () => void;
}) {
  const [title, setTitle] = useState(note.title);
  const [content, setContent] = useState(note.content);
  const [tags, setTags] = useState(note.tags);
  const [tagDraft, setTagDraft] = useState("");
  const [editing, setEditing] = useState(autoEdit);
  const [status, setStatus] = useState<"" | "saving" | "saved" | "error">("");
  const area = useRef<HTMLTextAreaElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const pending = useRef<Patch>({});
  const timer = useRef<number | undefined>(undefined);
  const deleted = !!note.deletedAt;
  const closeSheet = useSheetClose(); // inside the Notes sheet: back closes it with its exit

  useEffect(() => { if (autoEdit) { titleRef.current?.focus(); titleRef.current?.select(); } }, [autoEdit]);
  // Closing the sheet unmounts the editor: send what's still waiting (typing, a half-typed #tag) rather than drop it.
  const latest = useRef({ onSave, tags, tagDraft });
  latest.current = { onSave, tags, tagDraft };
  useEffect(() => () => {
    window.clearTimeout(timer.current);
    const last = { ...pending.current };
    const draft = latest.current.tagDraft.trim().replace(/^#+/, "").toLowerCase().slice(0, 30);
    if (draft && !latest.current.tags.includes(draft)) last.tags = [...latest.current.tags, draft];
    if (Object.keys(last).length) void latest.current.onSave(last);
  }, []);
  // Grow the text box with its content.
  useEffect(() => { const el = area.current; if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; } }, [content, editing]);

  // Autosave: collect changes and send them 600 ms after the last keystroke.
  function queue(patch: Patch, now = false) {
    pending.current = { ...pending.current, ...patch };
    window.clearTimeout(timer.current);
    const flush = async () => {
      const send = pending.current; pending.current = {};
      setStatus("saving");
      setStatus((await onSave(send)) ? "saved" : "error");
    };
    if (now) flush(); else timer.current = window.setTimeout(flush, 600);
  }
  const editText = (next: string) => { setContent(next); queue({ content: next }); };

  // Toolbar: put a marker at the start of the current line (or wrap the selection in ** for bold).
  function insert(kind: "check" | "bullet" | "heading" | "bold") {
    if (deleted) return;
    setEditing(true);
    requestAnimationFrame(() => {
      const el = area.current; if (!el) return;
      const { selectionStart: a, selectionEnd: b, value } = el;
      let next: string, caret: number;
      if (kind === "bold") { next = `${value.slice(0, a)}**${value.slice(a, b) || "bold"}**${value.slice(b)}`; caret = b + (a === b ? 6 : 4); }
      else {
        const marker = kind === "check" ? "[ ] " : kind === "heading" ? "# " : "- ";
        const lineStart = value.lastIndexOf("\n", a - 1) + 1;
        next = value.slice(0, lineStart) + marker + value.slice(lineStart);
        caret = a + marker.length;
      }
      editText(next);
      requestAnimationFrame(() => { el.focus(); el.setSelectionRange(caret, caret); });
    });
  }
  function addTag(raw: string) {
    const t = raw.trim().replace(/^#+/, "").toLowerCase().slice(0, 30);
    setTagDraft("");
    if (!t || tags.includes(t)) return;
    const next = [...tags, t]; setTags(next); queue({ tags: next }, true);
  }
  const removeTag = (t: string) => { const next = tags.filter((x) => x !== t); setTags(next); queue({ tags: next }, true); };

  const lines = content ? content.split("\n").length : 0;
  const tool = "hit grid h-10 w-10 place-items-center rounded-full text-fg hover:bg-surface-muted disabled:opacity-40";

  return (
    <div className={`flex min-h-full flex-col pb-8 ${inline ? "px-8 pt-5" : "px-5 pt-4 sm:px-10"}`}>
      <div className="flex flex-wrap items-center gap-1">
        {!inline && <button type="button" onClick={() => (closeSheet ? closeSheet() : onBack())} className={tool} aria-label="Back to notes"><ChevronLeft size={20} /></button>}
        {deleted ? (
          <>
            <span className="mr-auto" />
            <button type="button" onClick={onRestore} className="flex h-10 items-center gap-1.5 rounded-full border border-line px-4 text-sm font-medium hover:bg-surface-muted"><RotateCcw size={15} />Restore</button>
            <button type="button" onClick={onDeleteForever} className="flex h-10 items-center gap-1.5 rounded-full border border-line px-4 text-sm font-medium text-expense hover:bg-surface-muted"><Trash2 size={15} />Delete now</button>
          </>
        ) : (
          <>
            <button type="button" className={tool} onMouseDown={(e) => e.preventDefault()} onClick={() => insert("check")} aria-label="Checklist" title="Checklist ([ ])"><ListChecks size={18} /></button>
            <button type="button" className={tool} onMouseDown={(e) => e.preventDefault()} onClick={() => insert("bullet")} aria-label="Bulleted list" title="Bulleted list (-)"><List size={18} /></button>
            <button type="button" className={tool} onMouseDown={(e) => e.preventDefault()} onClick={() => insert("heading")} aria-label="Heading" title="Heading (#)"><Heading size={18} /></button>
            <button type="button" className={tool} onMouseDown={(e) => e.preventDefault()} onClick={() => insert("bold")} aria-label="Bold" title="Bold (**text**)"><Bold size={17} /></button>
            <span className="ml-auto mr-1 flex items-center gap-1 text-xs text-muted" aria-live="polite">{status === "saving" ? "Saving…" : status === "saved" ? <><Check size={14} />Saved</> : status === "error" ? "Couldn't save. Check the connection." : ""}</span>
            <button type="button" className={`${tool} ${note.pinned ? "!bg-[var(--btn-bg)] !text-[var(--btn-fg)]" : ""}`} onClick={onPin} aria-pressed={note.pinned} aria-label={note.pinned ? "Unpin" : "Pin"} title={note.pinned ? "Unpin" : "Pin to the top"}><Pin size={17} /></button>
            <button type="button" className={`${tool} !text-expense hover:!bg-expense/10`} onClick={onTrash} aria-label="Delete note" title="Move to Recently Deleted"><Trash2 size={17} /></button>
          </>
        )}
      </div>

      <p className="mb-2 mt-3 text-xs text-muted" suppressHydrationWarning>{deleted ? `Deleted ${longDate(note.deletedAt!)} · removed for good after 30 days` : longDate(note.updatedAt)}</p>

      <input ref={titleRef} value={title} readOnly={deleted} onChange={(e) => { setTitle(e.target.value); queue({ title: e.target.value }); }} aria-label="Title" placeholder="Title"
        className={`w-full !border-0 !bg-transparent !p-0 font-medium leading-tight tracking-[-0.02em] !shadow-none outline-none [font-family:var(--font-heading),var(--font-app)] placeholder:text-muted ${inline ? "text-[36px]" : "text-[30px]"}`} />

      <div className="mb-3 mt-2 flex flex-wrap items-center gap-2">
        {tags.map((t) => (
          <span key={t} className="group/tag inline-flex h-7 items-center gap-1 rounded-full bg-surface-muted px-3 text-[13px] font-medium text-fg">
            #{t}{!deleted && <button type="button" onClick={() => removeTag(t)} aria-label={`Remove tag ${t}`} className="hit opacity-50 hover:opacity-100"><X size={12} /></button>}
          </span>
        ))}
        {!deleted && (
          <input value={tagDraft} onChange={(e) => (/[,\s]$/.test(e.target.value) ? addTag(e.target.value) : setTagDraft(e.target.value))}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(tagDraft); } else if (e.key === "Backspace" && !tagDraft && tags.length) removeTag(tags[tags.length - 1]); }}
            onBlur={() => tagDraft && addTag(tagDraft)} placeholder="+ tag" aria-label="Add a tag" className="h-7 w-24 rounded-full !border !border-dashed !border-line !bg-transparent !px-3 !py-0 text-[13px] !shadow-none outline-none placeholder:text-muted" />
        )}
      </div>

      {editing && !deleted ? (
        <textarea ref={area} value={content} onChange={(e) => editText(e.target.value)} onBlur={() => setEditing(false)} autoFocus={!autoEdit} aria-label="Note text"
          placeholder={"Start writing…\n[ ] a checklist item   - a bullet   # a heading   **bold**"}
          className="min-h-[240px] w-full resize-none !border-0 !bg-transparent !p-0 font-[inherit] text-[15.5px] leading-[1.8] !shadow-none outline-none placeholder:text-muted" />
      ) : (
        <div role={deleted ? undefined : "button"} tabIndex={deleted ? undefined : 0} aria-label={deleted ? undefined : "Edit the text"}
          onClick={(e) => { if (!deleted && !(e.target as HTMLElement).closest("[data-check]")) setEditing(true); }}
          onKeyDown={(e) => { if (!deleted && e.key === "Enter") { e.preventDefault(); setEditing(true); } }}
          className="min-h-[240px] cursor-text text-[15.5px] leading-[1.8] outline-none">
          {!content.trim() ? <p className="text-muted">{deleted ? "Empty note." : "Start writing…"}</p> : blocks(content).map((b) => (
            b.kind === "check" ? (
              <div key={b.line} className="flex items-start gap-2.5">
                <button type="button" data-check disabled={deleted} onClick={() => editText(toggleCheck(content, b.line))} aria-label={`${b.checked ? "Untick" : "Tick"} ${b.text}`}
                  className={`mt-[5px] grid h-5 w-5 shrink-0 place-items-center rounded-md border-[1.5px] ${b.checked ? "border-[var(--btn-bg)] bg-[var(--btn-bg)] text-[var(--btn-fg)]" : "border-line"}`}>{b.checked && <Check size={13} />}</button>
                <span className={b.checked ? "text-muted line-through" : ""}><Inline text={b.text} /></span>
              </div>
            ) : b.kind === "bullet" ? (
              <div key={b.line} className="flex items-start gap-2.5 pl-1"><span className="mt-[1px] text-fg">•</span><span><Inline text={b.text} /></span></div>
            ) : b.kind === "heading" ? (
              <p key={b.line} className="mt-2 text-lg font-semibold [font-family:var(--font-heading),var(--font-app)]"><Inline text={b.text} /></p>
            ) : (
              <p key={b.line} className="min-h-[1.8em]"><Inline text={b.text} /></p>
            )
          ))}
        </div>
      )}

      <p className="mt-auto border-t border-line pt-3 text-xs text-muted">{wordCount(content)} words · {lines} {lines === 1 ? "line" : "lines"}</p>
    </div>
  );
}
