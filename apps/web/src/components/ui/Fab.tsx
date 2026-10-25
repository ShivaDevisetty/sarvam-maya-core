import { Plus } from "@/components/icons/lucide";

// Cashew's add button (AddFAB): a rounded square in the scheme's secondary colour at the bottom right, 60px on phones
// (above the navigation bar) and 70px from md. One per page, for its main "add" action. Put it last on the page: its
// spacer keeps the end of the page clear of the button (spacer={false} on full-height layouts that don't scroll).
export function Fab({ label, onClick, spacer = true }: { label: string; onClick: () => void; spacer?: boolean }) {
  return (
    <>
      {spacer && <div aria-hidden className="h-20 shrink-0" />}
      <button type="button" onClick={onClick} aria-label={label} title={label}
        className="fixed bottom-[calc(96px+env(safe-area-inset-bottom))] right-4 z-30 grid h-[60px] w-[60px] place-items-center rounded-[18px] bg-secondary text-on-secondary shadow-[0_6px_18px_rgb(0_0_0/0.22)] transition-transform active:scale-95 md:bottom-8 md:right-8 md:h-[70px] md:w-[70px] md:rounded-[22px]">
        <Plus size={30} />
      </button>
    </>
  );
}
