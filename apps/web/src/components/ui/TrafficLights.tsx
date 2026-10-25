import { X } from "lucide-react";

// macOS window buttons. With onClose the red one is a real Close button (its × shows on hover, like macOS);
// yellow and green are decoration.
export function TrafficLights({ onClose, label = "Close" }: { onClose?: () => void; label?: string }) {
  const dot = "h-3 w-3 shrink-0 rounded-full border";
  return (
    <div className="group/tl flex items-center gap-2">
      {onClose ? (
        <button type="button" aria-label={label} title={label} onClick={onClose} className={`hit ${dot} grid place-items-center border-[#e0443e] bg-[#ff5f57]`}>
          <X size={8} strokeWidth={3.5} className="text-[#7a0c06] opacity-0 transition-opacity group-hover/tl:opacity-100 group-focus-within/tl:opacity-100" />
        </button>
      ) : <span aria-hidden className={`${dot} border-[#e0443e] bg-[#ff5f57]`} />}
      <span aria-hidden className={`${dot} border-[#dea123] bg-[#febc2e]`} />
      <span aria-hidden className={`${dot} border-[#1aab29] bg-[#28c840]`} />
    </div>
  );
}
