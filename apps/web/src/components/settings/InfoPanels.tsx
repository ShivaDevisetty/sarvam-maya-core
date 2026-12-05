"use client";

import content from "@/data/appContent.json";
import { AppIcon } from "@/components/icons/AppIcon";
import { PricingPreview } from "./PricingPreview";

// Settings > More's reading pages, also on a member's Account: guides, answers and What's New (Help & Support),
// Membership and Planned Features. The words are data/appContent.json, which the phone app carries a copy of
// (check:content). Nothing here sends, buys or turns anything on.
const Heading = ({ children }: { children: React.ReactNode }) => <h3 className="pb-1 pt-5 text-sm font-semibold text-accent">{children}</h3>;

function Answers({ items }: { items: { title: string; text: string }[] }) {
  return (
    <div className="divide-y divide-line">
      {items.map((item) => (
        <details key={item.title} className="group">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 py-2.5 text-[15px] font-semibold text-fg [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 flex-1">{item.title}</span>
            <AppIcon name="arrow-right" size={18} className="shrink-0 rotate-90 text-muted group-open:-rotate-90" />
          </summary>
          <p className="max-w-prose pb-4 text-sm leading-relaxed text-fg">{item.text}</p>
        </details>
      ))}
    </div>
  );
}

const asAnswers = (faq: { q: string; a: string }[]) => faq.map(({ q, a }) => ({ title: q, text: a }));

// `admin`: the guides about the Vault and backups are for the one account that has them.
export function HelpGuides({ admin }: { admin: boolean }) {
  return (
    <div className="px-5 pb-4 sm:px-10">
      <section aria-labelledby="help-start">
        <div id="help-start"><Heading>Getting started</Heading></div>
        <ol className="flex flex-col gap-3 pt-1">
          {content.gettingStarted.map((step, i) => (
            <li key={step.title} className="flex gap-3">
              <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-container text-sm font-semibold text-on-container">{i + 1}</span>
              <span className="min-w-0"><span className="block text-[15px] font-semibold">{step.title}</span><span className="block max-w-prose text-sm text-fg">{step.text}</span></span>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="help-guides"><div id="help-guides"><Heading>Guides</Heading></div><Answers items={content.guides.filter((guide) => admin || !("admin" in guide))} /></section>
      <section aria-labelledby="help-faq"><div id="help-faq"><Heading>Questions</Heading></div><Answers items={asAnswers(content.faq)} /></section>
      <section aria-labelledby="help-new">
        <div id="help-new"><Heading>What&apos;s new</Heading></div>
        {content.whatsNew.map((month) => (
          <div key={month.date} className="pt-1">
            <h4 className="text-[15px] font-semibold">{month.date}</h4>
            <ul className="list-disc space-y-1 ps-5 pt-1 text-sm">{month.items.map((item) => <li key={item} className="max-w-prose">{item}</li>)}</ul>
          </div>
        ))}
      </section>
    </div>
  );
}

export function MembershipPanel() {
  const { current, note, compare, unavailableTitle, unavailableNote, unavailable, faq } = content.membership;
  return (
    <div className="px-5 pb-4 pt-4 sm:px-10">
      <div className="rounded-2xl bg-tint-mint p-4">
        <p className="text-sm font-semibold">Your plan</p>
        <p className="text-2xl font-semibold">{current}</p>
        <p className="mt-1 max-w-prose text-sm">{note}</p>
      </div>
      <Heading>Free and Plus</Heading>
      <table className="w-full table-fixed text-start text-sm">
        <thead><tr><th scope="col" className="w-2/5 py-2 pe-3 font-semibold"><span className="sr-only">What</span></th><th scope="col" className="py-2 pe-3 font-semibold">Free</th><th scope="col" className="py-2 font-semibold">Plus (an idea)</th></tr></thead>
        <tbody>
          {compare.map((row) => (
            <tr key={row.label} className="border-t border-line align-top">
              <th scope="row" className="break-words py-2.5 pe-3 font-medium">{row.label}</th>
              <td className="break-words py-2.5 pe-3">{row.free || <span className="sr-only">Nothing</span>}</td>
              <td className="break-words py-2.5">{row.plus}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <PricingPreview />
      <section aria-labelledby="membership-later" className="mt-5 rounded-2xl bg-surface-muted p-4">
        <h3 id="membership-later" className="text-[15px] font-semibold">{unavailableTitle}</h3>
        <p className="mt-1 max-w-prose text-sm">{unavailableNote}</p>
        <ul className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">{unavailable.map((item) => <li key={item}>{item}</li>)}</ul>
      </section>
      <Heading>Questions</Heading>
      <Answers items={asAnswers(faq)} />
    </div>
  );
}

export function PlannedPanel() {
  return (
    <div className="px-5 pb-4 pt-4 sm:px-10">
      <p className="max-w-prose text-sm">{content.planned.note}</p>
      {content.planned.groups.map((group) => (
        <section key={group.title} aria-label={group.title}>
          <Heading>{group.title}</Heading>
          <ul className="divide-y divide-line">
            {group.items.map((item) => (
              <li key={item.title} className="py-2.5"><span className="block text-[15px] font-semibold">{item.title}</span><span className="block max-w-prose text-sm text-muted">{item.text}</span></li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
