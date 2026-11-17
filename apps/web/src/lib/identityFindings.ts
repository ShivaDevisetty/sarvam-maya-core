// My IDs "document check": each document becomes a finding with a severity, like a SAST scan result.
// Pure functions (no imports from the app) so `npm run check:identity` can run them directly.
//   High    expired                     Medium  expires within EXPIRING_SOON_DAYS
//   Low     dated but no expiry entered Info    never expires / not applicable
//   Passed  valid for longer than EXPIRING_SOON_DAYS
export const EXPIRING_SOON_DAYS = 90;
export const SEVERITIES = ["High", "Medium", "Low", "Info", "Passed"] as const;
export type Severity = (typeof SEVERITIES)[number];
export const REVIEW_STATES = ["To verify", "Renewal in progress", "OK", "Not applicable"] as const;
export type ReviewState = (typeof REVIEW_STATES)[number];

export type DocDates = { identityType: string; issueDate: string; expiryDate: string; expiryKind: "date" | "never" | "na" };
export type Finding = { severity: Severity; finding: string; daysLeft: number | null; used: number | null };

const DAY = 86_400_000;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
export function span(days: number) {
  const d = Math.abs(days);
  if (d >= 730) { const y = Math.floor(d / 365), m = Math.floor((d % 365) / 30); return m ? `${plural(y, "year")} ${plural(m, "month")}` : plural(y, "year"); }
  if (d >= 60) return plural(Math.floor(d / 30), "month");
  return plural(d, "day");
}

// today: "yyyy-mm-dd" in the viewer's calendar.
export function findingFor(doc: DocDates, today: string): Finding {
  if (doc.expiryKind !== "date") return { severity: "Info", finding: "Never expires", daysLeft: null, used: null };
  if (!doc.expiryDate || !today) return { severity: "Low", finding: "No expiry date recorded", daysLeft: null, used: null };
  const daysLeft = Math.round((Date.parse(doc.expiryDate) - Date.parse(today)) / DAY);
  const used = doc.issueDate && doc.expiryDate > doc.issueDate
    ? Math.min(1, Math.max(0, (Date.parse(today) - Date.parse(doc.issueDate)) / (Date.parse(doc.expiryDate) - Date.parse(doc.issueDate)))) : null;
  if (daysLeft < 0) return { severity: "High", finding: `Expired ${span(daysLeft)} ago`, daysLeft, used };
  if (daysLeft <= EXPIRING_SOON_DAYS) return { severity: "Medium", finding: daysLeft === 0 ? "Expires today" : `Expires in ${span(daysLeft)}`, daysLeft, used };
  return { severity: "Passed", finding: `Valid for ${span(daysLeft)}`, daysLeft, used };
}

// The State shown when nobody has set one.
export const defaultState = (s: Severity): ReviewState => (s === "Passed" ? "OK" : s === "Info" ? "Not applicable" : "To verify");
export const stateOf = (saved: string | null | undefined, s: Severity): ReviewState =>
  (REVIEW_STATES as readonly string[]).includes(saved ?? "") ? (saved as ReviewState) : defaultState(s);

export const severityRank = (s: Severity) => SEVERITIES.indexOf(s);

// What to do about it, in plain words.
const BY_TYPE: [RegExp, string][] = [
  [/passport/i, "Start the renewal 6–9 months before it expires: many countries refuse entry with less than 6 months left."],
  [/visa|green\s*card|resident|\bead\b|i-?94|permit/i, "Check the renewal window with the issuing authority and file early. Keep the receipt notice with this document."],
  [/driv|licen[cs]e|\bdl\b/i, "Renew at your licensing office (DMV / RTO). You'll usually need the old licence, ID proof and a photo."],
  [/health|insurance|medical|policy/i, "Confirm the policy has renewed and add the new card here."],
  [/aadhaa?r|pan\b|tax|ssn|social|voter/i, "These normally don't expire; update the details if anything changed."],
];
export function remediation(doc: Pick<DocDates, "identityType">, f: Finding): string {
  const tip = BY_TYPE.find(([re]) => re.test(doc.identityType))?.[1];
  switch (f.severity) {
    case "High": return `It has expired. ${tip ?? "Renew or replace it."} Then update the dates here and add a photo of the new one.`;
    case "Medium": return `${tip ?? "Renew it before it expires."} Add a photo of the new one here once you have it.`;
    case "Low": return "Add the expiry date so it can be tracked, or set it to “No expiry” if it never expires.";
    case "Info": return "Nothing to do. Keep a photo of it here in case you lose the original.";
    default: return `Nothing to do now. It shows as expiring soon ${EXPIRING_SOON_DAYS} days before it expires.`;
  }
}

// ---- The wallet (My IDs in Cashflow's shape): plain words instead of severities ----
export const RENEWING: ReviewState = "Renewal in progress";
export const TRAVEL_READY_MONTHS = 6; // many countries refuse entry with less than 6 months left on a passport

// A passport's last travel-ready day: its expiry date, 6 months earlier (the 31st falls on the month's last day).
export function travelReadyUntil(doc: Pick<DocDates, "identityType" | "expiryDate" | "expiryKind">): string | null {
  if (!/passport/i.test(doc.identityType) || doc.expiryKind !== "date" || !doc.expiryDate) return null;
  const [y, m, d] = doc.expiryDate.slice(0, 10).split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 - TRAVEL_READY_MONTHS, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, last));
  return first.toISOString().slice(0, 10);
}

export type WalletStatus = "expired" | "renewing" | "soon" | "travel" | "nodate" | "never" | "valid";
export const WALLET_LABEL: Record<WalletStatus, string> = {
  expired: "Expired", renewing: "Renewing", soon: "Expiring soon", travel: "Renew for travel", nodate: "Add expiry date", never: "Doesn't expire", valid: "Valid",
};
// Renewing is the one state you set (Mark renewing); everything else follows from the dates.
export function walletStatus(doc: DocDates & { reviewState?: string | null }, today: string): WalletStatus {
  const severity = findingFor(doc, today).severity;
  const until = travelReadyUntil(doc), dueForTravel = severity === "Passed" && !!until && until <= today;
  if ((severity === "High" || severity === "Medium" || dueForTravel) && doc.reviewState === RENEWING) return "renewing";
  if (severity === "High") return "expired";
  if (severity === "Medium") return "soon";
  if (severity === "Low") return "nodate";
  if (severity === "Info") return "never";
  return dueForTravel ? "travel" : "valid";
}
// The wallet's order, most urgent first (then the soonest expiry, then the name).
export const WALLET_RANK: Record<WalletStatus, number> = { expired: 0, soon: 1, travel: 2, nodate: 3, renewing: 4, valid: 5, never: 6 };
// What to do, in plain words: the type's tip, or for a passport that's due, the travel rule.
export function walletTip(doc: DocDates & { reviewState?: string | null }, today: string): string {
  const status = walletStatus(doc, today);
  if (status === "travel") return `It's valid, but under ${TRAVEL_READY_MONTHS} months are left and many countries refuse entry. Renew it before you travel, then add the new dates here.`;
  if (status === "renewing") return "Renewal in progress. When the new one arrives, update the dates here, add a photo of it and tap Not renewing.";
  return remediation(doc, findingFor(doc, today));
}
export const needsAttention = (status: WalletStatus) => status !== "never" && status !== "valid";

// The kind of document, from its name (no stored field): for the Travel tab and the card's picture line.
export type IdCategory = "Travel" | "Driving & vehicle" | "Health" | "Tax & identity" | "Other";
export function categoryOf(identityType: string): IdCategory {
  if (/passport|visa|\boci\b|green\s*card|resident|permit|i-?94/i.test(identityType)) return "Travel";
  if (/driv|licen[cs]e|\bdl\b|vehicle|\bcar\b|\brc\b/i.test(identityType)) return "Driving & vehicle";
  if (/health|medical|insurance/i.test(identityType)) return "Health";
  if (/aadhaa?r|\bpan\b|tax|ssn|social|voter|birth/i.test(identityType)) return "Tax & identity";
  return "Other";
}
