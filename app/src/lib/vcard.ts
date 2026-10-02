// vCard (.vcf) import and export for Contacts & Network. Reads iPhone exports (vCard 3.0) and Android exports
// (vCard 2.1 with quoted-printable, or 3.0); writes vCard 3.0, which both phones import. No library: the format is
// lines of NAME;PARAMS:value. Photos are skipped.

export type VContact = {
  name: string; phones: string[]; emails: string[]; birthday: string | null; anniversary: string | null;
  company: string | null; city: string | null; notes: string | null; categories: string[];
};

// Year-less birthdays (iPhone allows them) are stored in this leap year, so 29 Feb works; the age is hidden.
export const NO_YEAR = 1904;

type Prop = { group: string; name: string; params: Record<string, string[]>; value: string };

// Split on a separator that is not escaped with a backslash.
const splitUnescaped = (s: string, sep: string) => {
  const out: string[] = []; let cur = "";
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "\\" && i + 1 < s.length) { cur += s[i] + s[i + 1]; i++; }
    else if (s[i] === sep) { out.push(cur); cur = ""; }
    else cur += s[i];
  }
  out.push(cur);
  return out;
};
const unescape = (s: string) => s.replace(/\\([nN,;:\\])/g, (_, c: string) => (c === "n" || c === "N" ? "\n" : c));

function decodeQP(s: string) {
  const bytes: number[] = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "=" && /^[0-9A-Fa-f]{2}$/.test(s.slice(i + 1, i + 3))) { bytes.push(parseInt(s.slice(i + 1, i + 3), 16)); i += 2; }
    else bytes.push(s.charCodeAt(i) & 0xff);
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

function parseLine(line: string): Prop | null {
  const colon = line.indexOf(":");
  if (colon < 1) return null;
  const [head, ...paramParts] = line.slice(0, colon).split(";");
  const dot = head.lastIndexOf(".");
  const params: Record<string, string[]> = {};
  for (const p of paramParts) {
    const eq = p.indexOf("=");
    // vCard 2.1 allows bare params (TEL;CELL;PREF), which are TYPE values, or ENCODING when it is QUOTED-PRINTABLE.
    const key = eq < 0 ? (/^quoted-printable$/i.test(p) ? "ENCODING" : "TYPE") : p.slice(0, eq).toUpperCase();
    const values = (eq < 0 ? p : p.slice(eq + 1)).replace(/"/g, "").split(",").map((v) => v.trim().toLowerCase());
    params[key] = [...(params[key] ?? []), ...values];
  }
  let value = line.slice(colon + 1);
  if (params.ENCODING?.includes("quoted-printable")) value = decodeQP(value);
  return { group: dot < 0 ? "" : head.slice(0, dot).toLowerCase(), name: head.slice(dot + 1).toUpperCase(), params, value };
}

// Logical lines: unfold continuation lines (leading space/tab) and quoted-printable soft breaks (trailing "=").
function logicalLines(text: string) {
  const raw = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  for (const line of raw) {
    const prev = out.length ? out[out.length - 1] : null;
    if (prev !== null && /^[ \t]/.test(line)) out[out.length - 1] = prev + line.slice(1);
    else if (prev !== null && /quoted-printable/i.test(prev.slice(0, prev.indexOf(":") + 1)) && prev.endsWith("=")) out[out.length - 1] = prev.slice(0, -1) + line;
    else out.push(line);
  }
  return out;
}

// "1990-05-12", "19900512", "1990-05-12T00:00:00Z", "--05-12", "--0512", Apple's "1604-05-12" with X-APPLE-OMIT-YEAR.
export function parseVDate(value: string, omitYear = false): string | null {
  const v = value.trim();
  let m = v.match(/^(\d{4})-?(\d{2})-?(\d{2})/);
  let y: number, mo: number, d: number;
  if (m) [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  else if ((m = v.match(/^--(\d{2})-?(\d{2})/))) [y, mo, d] = [NO_YEAR, Number(m[1]), Number(m[2])];
  else return null;
  if (omitYear || y < 1900) y = NO_YEAR;
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d || y > 2200) return null;
  return date.toISOString().slice(0, 10);
}

const digits = (phone: string) => phone.replace(/\D/g, "");

export function parseVcf(text: string): VContact[] {
  const contacts: VContact[] = [];
  let props: Prop[] | null = null;
  for (const line of logicalLines(text)) {
    if (/^BEGIN:VCARD$/i.test(line.trim())) { props = []; continue; }
    if (/^END:VCARD$/i.test(line.trim())) { if (props) { const c = toContact(props); if (c) contacts.push(c); } props = null; continue; }
    if (!props) continue;
    const p = parseLine(line);
    if (p && p.name !== "PHOTO") props.push(p);
  }
  return contacts;
}

function toContact(props: Prop[]): VContact | null {
  const all = (name: string) => props.filter((p) => p.name === name);
  const first = (name: string) => all(name)[0];
  const text = (p: Prop | undefined) => (p ? unescape(p.value).trim() : "");
  const parts = (p: Prop | undefined) => (p ? splitUnescaped(p.value, ";").map((x) => unescape(x).trim()) : []);

  const [family = "", given = "", middle = "", prefix = "", suffix = ""] = parts(first("N"));
  const org = parts(first("ORG")).filter(Boolean).join(" ");
  const title = text(first("TITLE"));
  const name = text(first("FN")) || [prefix, given, middle, family, suffix].filter(Boolean).join(" ") || org;
  if (!name) return null;

  // Mobile first, then the phone's own order; the same number twice (spaces, +91) counts once.
  const tels = all("TEL").map((p, i) => ({ v: text(p).replace(/^tel:/i, ""), cell: (p.params.TYPE ?? []).some((t) => t === "cell" || t === "mobile"), i })).filter((t) => digits(t.v).length >= 3);
  tels.sort((a, b) => Number(b.cell) - Number(a.cell) || a.i - b.i);
  const phones: string[] = [];
  for (const t of tels) if (!phones.some((p) => digits(p).slice(-10) === digits(t.v).slice(-10))) phones.push(t.v);
  const emails = [...new Set(all("EMAIL").map((p) => text(p).replace(/^mailto:/i, "")).filter((e) => e.includes("@")).map((e) => e.toLowerCase()))];

  const bdayProp = first("BDAY");
  const birthday = bdayProp ? parseVDate(text(bdayProp), Boolean(bdayProp.params["X-APPLE-OMIT-YEAR"])) : null;

  // Anniversary: vCard 4 / Evolution names, Apple's labelled X-ABDATE, or Android's contact_event row with type 1.
  let anniversary: string | null = null;
  const direct = first("ANNIVERSARY") ?? first("X-ANNIVERSARY") ?? first("X-EVOLUTION-ANNIVERSARY");
  if (direct) anniversary = parseVDate(text(direct));
  if (!anniversary) {
    const groups = new Set(all("X-ABLABEL").filter((p) => /anniversary/i.test(p.value)).map((p) => p.group));
    const apple = all("X-ABDATE").find((p) => p.group && groups.has(p.group));
    if (apple) anniversary = parseVDate(text(apple), Boolean(apple.params["X-APPLE-OMIT-YEAR"]));
  }
  if (!anniversary) {
    const android = all("X-ANDROID-CUSTOM").map((p) => splitUnescaped(p.value, ";")).find((f) => /contact_event$/.test(f[0]) && f[2] === "1");
    if (android) anniversary = parseVDate(android[1]);
  }

  const adr = all("ADR").map((p) => parts(p)).find((a) => a[3] || a[4]);
  const extra = [phones.length > 1 ? `Other phones: ${phones.slice(1).join(", ")}` : "", emails.length > 1 ? `Other emails: ${emails.slice(1).join(", ")}` : ""].filter(Boolean);
  const notes = [text(first("NOTE")), ...extra].filter(Boolean).join("\n");

  return {
    name, phones, emails, birthday, anniversary,
    company: [org, title].filter(Boolean).join(" · ") || null,
    city: adr ? adr[3] || adr[4] : null,
    notes: notes || null,
    categories: all("CATEGORIES").flatMap((p) => splitUnescaped(p.value, ",").map((c) => unescape(c).trim())).filter(Boolean),
  };
}

// ---- export ----
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
// Fold at 70 characters (whole code points, so an emoji or Devanagari letter is never split).
const fold = (line: string) => { const cps = Array.from(line); const out: string[] = []; for (let i = 0; i < cps.length; i += 70) out.push((i ? " " : "") + cps.slice(i, i + 70).join("")); return out.join("\r\n"); };
const ymd = (d: string | Date | null | undefined) => (d ? (typeof d === "string" ? d : d.toISOString()).slice(0, 10) : null);

export type ExportRow = { name: string; phone?: string | null; email?: string | null; birthday?: string | Date | null; anniversary?: string | Date | null; company?: string | null; city?: string | null; notes?: string | null; relationship?: string | null };

export function toVcf(rows: ExportRow[], relationshipLabel: (value: string) => string = (v) => v) {
  return rows.map((r) => {
    const words = r.name.trim().split(/\s+/);
    const family = words.length > 1 ? words.pop()! : "";
    const bday = ymd(r.birthday), anniv = ymd(r.anniversary);
    const lines = [
      "BEGIN:VCARD", "VERSION:3.0",
      `FN:${esc(r.name)}`, `N:${esc(family)};${esc(words.join(" "))};;;`,
      r.phone && `TEL;TYPE=CELL:${esc(r.phone)}`,
      r.email && `EMAIL;TYPE=INTERNET:${esc(r.email)}`,
      // Year-less birthdays as "--MM-DD" (the vCard form Google and iOS read); everything else as a full date.
      bday && `BDAY:${bday.startsWith(String(NO_YEAR)) ? `--${bday.slice(5)}` : bday}`,
      // Anniversary twice: Apple's labelled date and Android's contact_event row (type 1 = anniversary).
      anniv && `item1.X-ABDATE:${anniv}`, anniv && "item1.X-ABLabel:_$!<Anniversary>!$_",
      anniv && `X-ANDROID-CUSTOM:vnd.android.cursor.item/contact_event;${anniv};1;;;;;;;;;;;;;`,
      r.company && `ORG:${esc(r.company)}`,
      r.city && `ADR;TYPE=HOME:;;;${esc(r.city)};;;`,
      r.notes && `NOTE:${esc(r.notes)}`,
      r.relationship && `CATEGORIES:${esc(relationshipLabel(r.relationship))}`,
      "END:VCARD",
    ];
    return lines.filter(Boolean).map((l) => fold(l as string)).join("\r\n");
  }).join("\r\n") + "\r\n";
}

// Duplicate keys: last 10 digits of the phone, the lower-cased email, or (with neither) the lower-cased name.
export function dupKeys(c: { name: string; phone?: string | null; email?: string | null }) {
  const keys: string[] = [];
  const d = c.phone ? digits(c.phone) : "";
  if (d.length >= 7) keys.push(`p:${d.slice(-10)}`);
  if (c.email) keys.push(`e:${c.email.trim().toLowerCase()}`);
  if (!keys.length) keys.push(`n:${c.name.trim().toLowerCase().replace(/\s+/g, " ")}`);
  return keys;
}
