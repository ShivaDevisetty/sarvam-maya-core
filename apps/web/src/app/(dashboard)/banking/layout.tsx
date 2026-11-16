// The module is called Wealth (ADR 0021); its address stays /banking, and /wealth redirects here. The page itself is
// a client component, so its browser title is set here.
export const metadata = { title: "Wealth · Sarvix Core" };

export default function WealthLayout({ children }: { children: React.ReactNode }) {
  return children;
}
