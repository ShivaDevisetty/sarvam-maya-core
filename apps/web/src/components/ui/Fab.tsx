import { Plus } from "@/components/icons/lucide";

// The page's add button: a rounded square in the accent's container colour at the bottom right (the same as the quick-add +), 60px on phones
// (above the navigation bar) and 70px from md. One per page, for its main "add" action. Put it last on the page: its
// spacer keeps the end of the page clear of the button (spacer={false} on full-height layouts that don't scroll).
// tone="inverse": Sarvix's dark square (the text colour, so it turns light in dark mode), Budget's add button.
// phoneOnly: a page whose header already has the same add action on laptops (Budget, Fitness, My IDs), where a floating + would only
// cover the page's right-hand column.
export function Fab({ label, onClick, spacer = true, tone = "container", phoneOnly = false }: { label: string; onClick: () => void; spacer?: boolean; tone?: "container" | "inverse"; phoneOnly?: boolean }) {
  const hideWide = phoneOnly ? "md:hidden" : "";
  return (
    <>
      {spacer && <div aria-hidden className={`h-20 shrink-0 ${hideWide}`} />}
      <button type="button" onClick={onClick} aria-label={label} title={label}
        className={`fixed bottom-[calc(96px+env(safe-area-inset-bottom))] right-4 z-30 grid h-[60px] w-[60px] place-items-center rounded-2xl ${tone === "inverse" ? "bg-fg text-surface" : "bg-container text-on-container"} shadow-[0_6px_18px_rgb(0_0_0/0.22)] transition-transform active:scale-95 md:bottom-8 md:right-8 md:h-[70px] md:w-[70px] md:rounded-3xl ${hideWide}`}>
        <Plus size={30} />
      </button>
    </>
  );
}
