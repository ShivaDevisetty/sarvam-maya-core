// Money > Budget: the Cashew app (github.com/jameskokoska/Cashew, GPL-3.0), unchanged, built for the web and served
// from public/cashew (docs/adr/0007-cashew-budget.md). Its data stays in this browser in Cashew's own database,
// separate from Spending. On phones the frame stops short of the bottom so the app's floating menu button doesn't
// cover Cashew's add button.
export default function BudgetPage() {
  return <iframe src="/cashew/index.html" title="Budget (Cashew)" className="block h-[calc(100dvh-4.5rem)] w-full border-0 md:h-screen" />;
}
