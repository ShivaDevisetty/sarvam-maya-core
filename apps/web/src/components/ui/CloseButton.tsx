import { X } from "@/components/icons/lucide";

// A Cashew-style round close button for sheets and side panels.
export function CloseButton({ onClose, label = "Close" }: { onClose: () => void; label?: string }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClose} className="ml-auto grid h-10 w-10 shrink-0 place-items-center rounded-full bg-surface-muted text-fg hover:bg-surface-strong">
      <X size={20} />
    </button>
  );
}
