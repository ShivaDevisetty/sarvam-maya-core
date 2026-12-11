"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { Reorder, useDragControls } from "framer-motion";
import { GripVertical } from "@/components/icons/lucide";
import { AppIcon } from "@/components/icons/AppIcon";
import { SarvixMark } from "@/components/brand/SarvixLockup";
import { moveBy } from "@/lib/motionState";
import type { Shortcut } from "@/lib/shortcuts";
import { clearRecents, reorderFavorites, toggleFavorite, useShortcuts } from "./shortcutsStore";

// The phone's left drawer (ADR 0029, U07, U22): Search, Favorites, Recent and the account, with Settings, Help and
// Sign out. Modules live in the Menu grid, so nothing here repeats them. Lists come from the server, already cleaned and
// filtered by this account's role; a Vault item is never in them.
export function ShortcutsDrawer({ member, name, roleLabel, avatar, buddy, onClose, onNavigate, onSignOut, closeRef }: {
  member: boolean; name: string; roleLabel: string; avatar: ReactNode; buddy?: ReactNode; onClose: () => void; onNavigate: () => void; onSignOut: () => void; closeRef: React.Ref<HTMLButtonElement>;
}) {
  const { favorites, recents } = useShortcuts();
  // Edit (O27, O28): drag a favorite by its handle, or use its arrows, to reorder; ✕ removes it. Only the order the
  // server confirms stays; a failed save puts the old one back and says so.
  const [editing, setEditing] = useState(false);
  const [dragged, setDragged] = useState<Shortcut[] | null>(null);
  const draggedRef = useRef<Shortcut[] | null>(null);
  const [note, setNote] = useState("");
  const shown = dragged ?? favorites;
  const save = async (order: Shortcut[]) => setNote((await reorderFavorites(order)) ? "" : "Couldn't save the new order. Check the connection.");
  const drop = () => { const order = draggedRef.current; draggedRef.current = null; setDragged(null); if (order) void save(order); };
  const row = "flex min-h-[48px] items-center gap-3 rounded-2xl px-3 text-[15px] text-sb hover:bg-sb-hover";
  const section = (label: string, extra?: ReactNode) => (
    <div className="mt-4 flex items-center justify-between px-3 text-xs font-semibold uppercase tracking-[0.1em] text-sb-muted">{label}{extra}</div>
  );
  return (
    <div className="sb-glass flex h-full flex-col overflow-y-auto rounded-e-card pb-[calc(1rem+env(safe-area-inset-bottom))] pt-[var(--sx-safe-top)] text-sb">
      <div className="flex items-center gap-3 px-4 pb-2 pt-4">
        <span className="shrink-0">{avatar}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold [overflow-wrap:anywhere]">{name}</span>
          <Link replace href={member ? "/account" : "/settings?section=account"} onClick={onNavigate} className="text-sm font-medium text-accent-text">View account</Link>
          <span className="sr-only">, {roleLabel}</span>
        </span>
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Close menu" className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-sb-hover">
          <AppIcon name="close" size={22} />
        </button>
      </div>
      <div className="px-2">
        <button type="button" onClick={() => { onClose(); window.dispatchEvent(new Event("palette:open")); }} className="flex min-h-[48px] w-full items-center gap-3 rounded-full bg-sb-input px-4 text-start text-sb-muted">
          <AppIcon name="search" size={20} /> Search
        </button>
        {section("Favorites", favorites.length > 0 && <button type="button" onClick={() => { setEditing(!editing); setNote(""); }} aria-pressed={editing} className="min-h-[44px] rounded-full px-3 text-xs normal-case tracking-normal text-accent-text">{editing ? "Done" : "Edit"}</button>)}
        {note && <p role="status" className="px-3 py-1 text-xs text-sb-danger">{note}</p>}
        {favorites.length && editing ? (
          <Reorder.Group as="ul" axis="y" values={shown} onReorder={(next: Shortcut[]) => { draggedRef.current = next; setDragged(next); }}>
            {shown.map((f, i) => (
              <EditableFavorite key={f.route} item={f} first={i === 0} last={i === shown.length - 1} onDrop={drop}
                onMove={(by) => void save(moveBy(favorites, favorites.findIndex((x) => x.route === f.route), by))}
                onRemove={() => void toggleFavorite(f).then((r) => setNote(r === "failed" ? "Couldn't remove that. Check the connection." : ""))} />
            ))}
          </Reorder.Group>
        ) : favorites.length ? (
          <ul>{favorites.map((f) => <li key={f.route}><Link replace href={f.route} onClick={onNavigate} className={row}><AppIcon name="star" size={20} className="text-accent-text" /><span title={f.label} className="min-w-0 flex-1 truncate">{f.label}</span></Link></li>)}</ul>
        ) : (
          <p className="px-3 py-2 text-sm text-sb-muted">Tap ☆ at the top of any page to keep it here.</p>
        )}
        {section("Recent", recents.length > 0 && <button type="button" onClick={() => void clearRecents()} className="min-h-[44px] rounded-full px-3 text-xs normal-case tracking-normal text-accent-text">Clear</button>)}
        {recents.length ? (
          <ul>{recents.map((r) => <li key={r.route}><Link replace href={r.route} onClick={onNavigate} className={row}><AppIcon name="clock" size={20} /><span title={r.label} className="min-w-0 flex-1 truncate">{r.label}</span></Link></li>)}</ul>
        ) : (
          <p className="px-3 py-2 text-sm text-sb-muted">Pages you open show up here.</p>
        )}
        <div className="mx-3 my-3 h-px bg-sb-line" />
        <ul>
          <li><Link replace href={member ? "/account" : "/settings"} onClick={onNavigate} className={row}><AppIcon name={member ? "key" : "settings"} size={20} />{member ? "Account" : "Settings"}</Link></li>
          <li><Link replace href={member ? "/account?section=help" : "/settings?section=contact"} onClick={onNavigate} className={row}><AppIcon name="help" size={20} />Help &amp; Support</Link></li>
          <li><button type="button" onClick={onSignOut} className={`${row} w-full text-sb-danger`}><AppIcon name="logout" size={20} />Sign out</button></li>
        </ul>
      </div>
      <div className="mt-auto flex items-center gap-2 px-5 pt-4"><SarvixMark size={28} /><span className="flex-1 text-xs text-sb-muted">SARVIX CORE</span>{buddy}</div>
    </div>
  );
}

// One favorite while editing: a handle to drag it (the whole row moves), arrows for the same move by tap or keyboard
// (WCAG 2.5.7), and ✕ to remove it. The name keeps the line beside the handle (two lines at most) and the controls sit
// on their own line under it, so a long "Cashflow › Planning › …" stays readable in a narrow drawer or at 200% zoom.
function EditableFavorite({ item, first, last, onDrop, onMove, onRemove }: { item: Shortcut; first: boolean; last: boolean; onDrop: () => void; onMove: (by: -1 | 1) => void; onRemove: () => void }) {
  const controls = useDragControls();
  const btn = "grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-sb-hover disabled:opacity-30";
  return (
    <Reorder.Item as="li" value={item} dragListener={false} dragControls={controls} onDragEnd={onDrop} className="flex flex-wrap items-center gap-x-1 rounded-2xl bg-[inherit] py-1 ps-1 text-[15px]">
      <button type="button" aria-label={`Drag ${item.label} to reorder`} onPointerDown={(e) => controls.start(e)} className={`${btn} cursor-grab touch-none text-sb-muted`}><GripVertical size={18} /></button>
      <span title={item.label} className="line-clamp-2 min-w-0 flex-1 basis-[calc(100%-3rem)] [overflow-wrap:anywhere]">{item.label}</span>
      <span className="ms-auto flex">
      <button type="button" disabled={first} onClick={() => onMove(-1)} aria-label={`Move ${item.label} up`} className={btn}><AppIcon name="arrow-up" size={16} /></button>
      <button type="button" disabled={last} onClick={() => onMove(1)} aria-label={`Move ${item.label} down`} className={btn}><AppIcon name="arrow-down" size={16} /></button>
      <button type="button" onClick={onRemove} aria-label={`Remove ${item.label} from Favorites`} className={`${btn} text-sb-danger`}><AppIcon name="close" size={16} /></button>
      </span>
    </Reorder.Item>
  );
}
