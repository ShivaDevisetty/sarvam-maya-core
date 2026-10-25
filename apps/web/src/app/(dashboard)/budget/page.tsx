// Money > Budget: the Cashew app (github.com/jameskokoska/Cashew, GPL-3.0), unchanged, built for the web and served
// from public/cashew (docs/adr/0007-cashew-budget.md). Its data stays in this browser in Cashew's own database,
// separate from Spending. On phones the frame stops above the app's navigation bar, which the layout leaves room for.
export default function BudgetPage() {
  return <iframe src="/cashew/index.html" title="Budget (Cashew)" className="block h-[calc(100dvh-80px-env(safe-area-inset-bottom))] w-full border-0 md:h-screen" />;
}
