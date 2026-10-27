// Demo data for every module, so each screen can be tried with something in it.
//   Add (replaces any earlier demo rows):  docker exec sarvam-maya-core-app npm run demo
//   Remove all of it:                      docker exec sarvam-maya-core-app npm run demo -- --remove
// Every row gets an id starting "demo_", so removing never touches real data. Dates are relative to today.
// Local development only: demo files are written to the local storage folder. Passwords live in the native Vault module (/vault), not here.
import { PrismaClient } from "@prisma/client";
import { mkdir, readdir, rm, writeFile } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { strToU8, zipSync } from "fflate";
import { encryptField } from "../src/lib/fieldCrypto";

const prisma = new PrismaClient();
const storageRoot = process.env.STORAGE_LOCAL_PATH || process.env.LOCAL_STORAGE_PATH || "/data/files";
const DEMO = { startsWith: "demo_" };

// UTC midnight n days before today (negative = in the future), and a time on that day.
const day = (n: number) => { const t = new Date(); return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() - n)); };
// Hours are wall-clock time in the dashboard's home time zone (DASHBOARD_TZ, default America/Chicago, where this
// laptop is), so "10 AM" shows as 10 AM in the browser. The container itself runs in UTC. DST is handled by Intl.
const HOME_TZ = process.env.DASHBOARD_TZ || "America/Chicago";
const tzOffsetMinutes = (date: Date) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: HOME_TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(date).map((p) => [p.type, Number(p.value)]));
  return (Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) - date.getTime()) / 60000;
};
const at = (n: number, hour: number, minute = 0) => { const wall = new Date(day(n).getTime() + (hour * 60 + minute) * 60000); return new Date(wall.getTime() - tzOffsetMinutes(wall) * 60000); };
const monthStart = (back: number) => { const t = new Date(); return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - back, 1)); };
const lockedOrNull = (value: string) => { try { return encryptField(value); } catch { return null; } }; // no key set: leave locked fields empty

// Multi-line styled PDF generator so downloads open cleanly in PDF viewers.
function pdf(title: string, subtitle = "", bullets: string[] = []) {
  let stream = `BT /F1 18 Tf 60 740 Td (${title.replace(/[()\\]/g, "")}) Tj ET`;
  if (subtitle) {
    stream += ` BT /F1 12 Tf 60 715 Td (${subtitle.replace(/[()\\]/g, "")}) Tj ET`;
  }
  let y = 680;
  for (const b of bullets) {
    stream += ` BT /F1 10 Tf 60 ${y} Td (${b.replace(/[()\\]/g, "")}) Tj ET`;
    y -= 20;
  }
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets = objects.map((body, i) => { const at = out.length; out += `${i + 1} 0 obj\n${body}\nendobj\n`; return at; });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out);
}

// Valid Word document (.docx) generator.
function docx(title: string, paragraphs: string[]) {
  const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
  const rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
  const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const bodyXml = [title, ...paragraphs].map((p) => `<w:p><w:r><w:t>${escape(p)}</w:t></w:r></w:p>`).join("");
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${bodyXml}</w:body></w:document>`;
  return Buffer.from(zipSync({
    "[Content_Types].xml": strToU8(contentTypes),
    "_rels/.rels": strToU8(rels),
    "word/document.xml": strToU8(documentXml),
  }));
}

// Valid ZIP archive generator.
function zip(files: Record<string, string>) {
  const entries: Record<string, Uint8Array> = {};
  for (const [name, content] of Object.entries(files)) {
    entries[name] = strToU8(content);
  }
  return Buffer.from(zipSync(entries));
}

// Clean generated JPEG image with SVG gradient and label.
async function makePhoto(title: string, color1 = "#004741", color2 = "#5326e0") {
  return sharp({ create: { width: 800, height: 500, channels: 3, background: color1 } })
    .composite([{
      input: Buffer.from(`<svg width="800" height="500">
        <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color1}"/><stop offset="1" stop-color="${color2}"/></linearGradient></defs>
        <rect width="800" height="500" fill="url(#g)"/>
        <circle cx="400" cy="220" r="75" fill="white" opacity="0.15"/>
        <text x="50%" y="52%" font-size="34" font-family="sans-serif" font-weight="bold" fill="white" text-anchor="middle">${title}</text>
        <text x="50%" y="60%" font-size="16" font-family="sans-serif" fill="white" opacity="0.8" text-anchor="middle">Sarvam Maya Core Gallery</text>
      </svg>`),
      top: 0,
      left: 0,
    }])
    .jpeg({ quality: 85 })
    .toBuffer();
}

// Minimal valid MP4 container header.
const minimalMp4 = Buffer.from([
  0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70,
  0x69, 0x73, 0x6f, 0x6d, 0x00, 0x00, 0x02, 0x00,
  0x69, 0x73, 0x6f, 0x6d, 0x69, 0x73, 0x6f, 0x32,
  0x00, 0x00, 0x00, 0x08, 0x66, 0x72, 0x65, 0x65,
  0x00, 0x00, 0x00, 0x08, 0x6d, 0x64, 0x61, 0x74,
]);

async function saveFile(userId: string, folder: string, name: string, content: Buffer) {
  const relative = path.join(userId, ...(folder ? [folder] : []), `demo_${name}`);
  await mkdir(path.dirname(path.join(storageRoot, relative)), { recursive: true });
  await writeFile(path.join(storageRoot, relative), content);
  return { providerPath: relative, sizeBytes: content.length };
}

async function remove(userId: string) {
  const where = { userId, id: DEMO };
  // Children and link-holders first.
  await prisma.balanceSnapshot.deleteMany({ where: { userId, OR: [{ id: DEMO }, { recordRef: { contains: ":demo_" } }] } });
  await prisma.transaction.updateMany({ where: { userId, accountRef: { contains: ":demo_" } }, data: { accountRef: null } });
  for (const table of [
    "calendarEvent", "task", "note", "fileRecord", "identityRecord", "workout", "bodyMeasurement", "dailyLog", "dexaScan", "fitnessGoal", "healthDocument",
    "bankAccount", "creditCard", "loan", "investmentAccount", "cashHolding", "transaction", "cashflowEntry", "financialDocument", "trip", "contact",
    "subscription", "bill",
  ] as const) {
    await (prisma[table] as any).deleteMany({ where });
  }
  for (const folder of ["", "banking", "fitness", "My IDs"]) {
    const dir = path.join(storageRoot, userId, folder);
    const files = await readdir(dir).catch(() => [] as string[]);
    for (const name of files) if (name.startsWith("demo_")) await rm(path.join(dir, name), { force: true });
  }
}

async function add(userId: string) {
  // ---- Home: Calendar, To-Do, Notes ----
  await prisma.calendarEvent.createMany({ data: [
    { id: "demo_ev_1", userId, title: "Dentist check-up", startsAt: at(-2, 10), endsAt: at(-2, 11), location: "Smile Dental, Main St", color: "mint", icon: "activity", category: "Health", reminderEnabled: true },
    { id: "demo_ev_2", userId, title: "Team offsite planning", startsAt: at(-4, 14), endsAt: at(-4, 16), color: "periwinkle", icon: "briefcase", category: "Work", participants: ["Admin", "Priya", "Mark"] },
    { id: "demo_ev_3", userId, title: "Ravi's birthday dinner", startsAt: at(-9, 19), endsAt: at(-9, 22), location: "Paradise Biryani", color: "peach", icon: "cake", category: "Family", participants: ["Ravi", "Amma", "Admin"] },
    { id: "demo_ev_4", userId, title: "Weekly groceries", startsAt: at(-1, 9), endsAt: at(-1, 10), color: "lavender", icon: "calendar", repeatRule: "weekly", category: "Home" },
    { id: "demo_ev_5", userId, title: "Car service", startsAt: at(3, 8, 30), endsAt: at(3, 10), location: "Toyota service centre", color: "lavender", icon: "calendar", category: "Home" },
    { id: "demo_ev_6", userId, title: "Yoga class", startsAt: at(0, 18), endsAt: at(0, 19), color: "mint", icon: "activity", repeatRule: "weekly", category: "Health" },
    { id: "demo_ev_7", userId, title: "Quarterly review", startsAt: at(-12, 11), endsAt: at(-12, 12), color: "periwinkle", icon: "briefcase", category: "Work" },
    { id: "demo_ev_8", userId, title: "Diwali at home", startsAt: at(-21, 0), allDay: true, color: "peach", icon: "cake", category: "Family" },
  ] });

  await prisma.task.createMany({ data: [
    { id: "demo_task_1", userId, title: "Renew car insurance", list: "Home", dueDate: day(-6), important: true },
    { id: "demo_task_2", userId, title: "File FBAR / ITR paperwork", list: "Finance", dueDate: day(-14), important: true, notes: "Collect Form 16 and bank interest certificates" },
    { id: "demo_task_3", userId, title: "Buy protein powder", list: "Groceries" },
    { id: "demo_task_4", userId, title: "Eggs, spinach, Greek yogurt", list: "Groceries" },
    { id: "demo_task_5", userId, title: "Prepare slides for quarterly review", list: "Work", dueDate: day(-11), reminderAt: at(-11, 9) },
    { id: "demo_task_6", userId, title: "Call Amma", list: "Tasks", dueDate: day(0) },
    { id: "demo_task_7", userId, title: "Book flights for Tokyo", list: "Tasks", completed: true },
    { id: "demo_task_8", userId, title: "Fix leaking kitchen tap", list: "Home", dueDate: day(2) },
    { id: "demo_task_9", userId, title: "Check the weekly backup", list: "Tasks", important: true, dueDate: day(-3) },
  ] });

  await prisma.note.createMany({ data: [
    { id: "demo_note_1", userId, title: "Tokyo trip ideas", content: "Shibuya Sky at sunset\nTsukiji outer market breakfast\nDay trip to Nikko\nTeamLab Planets (book ahead)", tags: ["travel", "ideas"] },
    { id: "demo_note_2", userId, title: "Home wifi", content: "Router in the hall cupboard. Guest network: HomeGuest. Password is in Vault, not here.", tags: ["home"] },
    { id: "demo_note_3", userId, title: "Book list", content: "Atomic Habits\nThe Psychology of Money\nDeep Work", tags: ["reading"] },
    { id: "demo_note_4", userId, title: "Gym program notes", content: "Push / Pull / Legs, 5 days a week. Deload every 6th week. Track top sets in Fitness.", tags: ["fitness"] },
    { id: "demo_note_5", userId, title: "Gift ideas", content: "Amma: silk saree, reading glasses\nRavi: running shoes", tags: ["family", "ideas"] },
  ] });

  // ---- Documents: Files Module (Across all 4 shelves: Documents, Photos, Videos, Zips) ----
  const photoGoa = await makePhoto("Goa Beach Sunset", "#ff5e62", "#ff9966");
  const photoTokyo = await makePhoto("Tokyo Shinjuku Night", "#0f2027", "#2c5364");
  const photoMountain = await makePhoto("Himalayan Sunrise Trek", "#11998e", "#38ef7d");
  const photoWorkspace = await makePhoto("Minimalist Workspace Setup", "#2c3e50", "#3498db");
  const photoSantorini = await makePhoto("Santorini Caldera View", "#0052d4", "#4364f7");

  const financialReviewPdf = pdf(
    "Q3 2026 Financial & Portfolio Review",
    "Summary of Net Worth, Checking Reserves, and Asset Allocation",
    [
      "Everyday Checking Account (Chase): $1,650.00",
      "High-Yield Savings Reserve (Ally): $2,800.00",
      "Diversified Index ETF Holdings (Vanguard): $2,450.00",
      "Active Liabilities (MacBook Pro Loan): $880.00",
      "Total Combined Net Worth: $7,150.00 (within $10K limit)",
    ]
  );

  const healthCheckupPdf = pdf(
    "Comprehensive Annual Medical Physical 2026",
    "Clinical Lab Summary & Metabolic Diagnostic Report",
    [
      "Resting Blood Pressure: 118 / 76 mmHg (Optimal Range)",
      "Resting Heart Rate: 62 bpm",
      "Fasting Blood Sugar: 88 mg/dL (Normal Range)",
      "Total Cholesterol: 172 mg/dL | HDL: 58 mg/dL | Triglycerides: 92 mg/dL",
      "Cardiovascular Status: Excellent aerobic capacity and low inflammation",
    ]
  );

  const leaseAgreementPdf = pdf(
    "Residential Apartment Lease Agreement",
    "Skyline Heights Apartments - Residence Unit 408",
    [
      "Lease Term: 12 Months Rolling Agreement",
      "Monthly Base Rent: $650.00",
      "Security Deposit Paid: $650.00",
      "Included Amenities: High-Speed Fiber Internet, Trash, and Water",
    ]
  );

  const offerLetterPdf = pdf(
    "Executive Employment Offer Letter & Agreement",
    "Sarvam Maya Core Engineering & Research",
    [
      "Role: Senior Systems & Cloud Architect",
      "Base Monthly Compensation: $2,250.00",
      "Benefits: Comprehensive Health, Dental, Vision & 401(k) Matching",
      "Work Arrangement: Hybrid Remote Architecture Protocol",
    ]
  );

  const fitnessDocx = docx("Hypertrophy Training & Nutrition Protocol 2026", [
    "Overview: 5-Day Push/Pull/Legs periodized training split designed for progressive overload and metabolic efficiency.",
    "Macro Targets: Daily target 2,200 kcal | 188g Protein | 195g Carbohydrates | 58g Healthy Fats.",
    "Cardio & Recovery: 20 minutes low-intensity steady state (LISS) walking post-workout; minimum 7.5 hours of sleep per night.",
  ]);

  const renovationDocx = docx("Home Workspace Renovation Project Scope", [
    "Objective: Build an ergonomic, acoustic-treated workstation with dual monitor arms and ambient bias backlighting.",
    "Key Deliverables: Solid walnut standing desk slab, Herman Miller chair calibration, cable raceway concealers.",
    "Estimated Budget: $820.00 all-inclusive.",
  ]);

  const travelDocx = docx("Autumn in Tokyo & Kyoto Travel Itinerary", [
    "Day 1-3: Arrival in Tokyo Haneda, Shinjuku hotel check-in, Shibuya Sky sunset deck, teamLab Planets museum.",
    "Day 4-6: Shinkansen bullet train to Kyoto, Arashiyama bamboo forest dawn walk, Fushimi Inari shrine.",
    "Day 7-9: Day trip to Nara deer park, Gion traditional tea ceremony, departure via Osaka Kansai.",
  ]);

  const spendingCsv = Buffer.from(
    "Month,Category,Budgeted,Actual,Difference\n" +
    "October 2026,Groceries,350.00,320.50,+29.50\n" +
    "October 2026,Dining Out,180.00,165.20,+14.80\n" +
    "October 2026,Rent,650.00,650.00,0.00\n" +
    "October 2026,Utilities,140.00,123.00,+17.00\n" +
    "October 2026,Transport,90.00,82.00,+8.00\n" +
    "October 2026,Subscriptions,65.00,64.96,+0.04\n"
  );

  const allocationCsv = Buffer.from(
    "Asset Class,Ticker,Account,Value USD,Weight %\n" +
    "US Broad Market,VTI,Vanguard Brokerage,1850.00,46.8%\n" +
    "International Equities,VXUS,Vanguard Brokerage,600.00,15.2%\n" +
    "High Yield Cash,SPAXX,Ally Bank,1000.00,25.3%\n" +
    "Tech Growth,AAPL,Robinhood,500.00,12.7%\n"
  );

  const goalsMarkdown = Buffer.from(
    "# 2026 Annual Goals & Milestone Vision\n\n" +
    "## 🏋️ Fitness & Longevity\n" +
    "- [x] Reach target bodyweight of 78 kg with < 18% body fat\n" +
    "- [x] Maintain 5 workouts per week habit consistently\n" +
    "- [ ] Hit 100 kg clean bench press personal record\n\n" +
    "## 💰 Financial Discipline (Target: < $10K Liquid Allocation)\n" +
    "- [x] Maintain $2,800 emergency cash reserve in Ally HYS\n" +
    "- [x] Keep total active revolving credit balance under $400\n" +
    "- [x] Pay off MacBook Pro hardware financing on schedule ($95/mo)\n\n" +
    "## ✈️ Travel & Experiences\n" +
    "- [x] Completed Goa long weekend retreat\n" +
    "- [ ] Tokyo & Kyoto autumn exploration (Flights booked!)\n"
  );

  const taxZip = zip({
    "tax-filing-acknowledgement-2025.txt": "Form 1040 / ITR-1 Acknowledgement. Status: ACCEPTED by revenue authorities.",
    "deductions-and-exemptions.csv": "Category,Amount USD\nRetirement Contribution,1200.00\nHealth Insurance,480.00\nCharity,150.00\n",
    "donation-receipt-oxfam.txt": "Official Receipt for $150 Charitable Contribution to Oxfam International. Tax Exempt 501(c)(3).",
  });

  const tripZip = zip({
    "japan-rail-pass-exchange-order.txt": "JR Pass 7-Day National Ordinary Car. Exchange Voucher Code: JRP-8849-2026.",
    "hotel-reservation-shinjuku.txt": "Hotel Gracery Shinjuku. Check-in: Oct 20. Check-out: Oct 26. Booking Ref: HGS-99021.",
    "shinkansen-train-timetable.txt": "Tokyo Station to Kyoto Station. Nozomi Shinkansen #43. Departure: 08:30 AM. Reserved Car 5.",
  });

  const allFiles: [string, "PHOTO" | "DOCUMENT" | "OTHER" | "VIDEO", string, Buffer][] = [
    ["quarterly-financial-review.pdf", "DOCUMENT", "application/pdf", financialReviewPdf],
    ["annual-health-checkup.pdf", "DOCUMENT", "application/pdf", healthCheckupPdf],
    ["apartment-lease-agreement.pdf", "DOCUMENT", "application/pdf", leaseAgreementPdf],
    ["employment-offer-letter.pdf", "DOCUMENT", "application/pdf", offerLetterPdf],
    ["training-program-and-diet-guidelines.docx", "DOCUMENT", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", fitnessDocx],
    ["home-renovation-project-scope.docx", "DOCUMENT", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", renovationDocx],
    ["japan-autumn-travel-itinerary.docx", "DOCUMENT", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", travelDocx],
    ["monthly-spending-breakdown.csv", "DOCUMENT", "text/csv", spendingCsv],
    ["investment-asset-allocation.csv", "DOCUMENT", "text/csv", allocationCsv],
    ["annual-goals-and-vision.md", "DOCUMENT", "text/markdown", goalsMarkdown],
    ["goa-beach-sunset.jpg", "PHOTO", "image/jpeg", photoGoa],
    ["tokyo-shinjuku-night.jpg", "PHOTO", "image/jpeg", photoTokyo],
    ["mountain-trek-view.jpg", "PHOTO", "image/jpeg", photoMountain],
    ["home-workspace-setup.jpg", "PHOTO", "image/jpeg", photoWorkspace],
    ["santorini-caldera.jpg", "PHOTO", "image/jpeg", photoSantorini],
    ["workout-deadlift-form-check.mp4", "VIDEO", "video/mp4", minimalMp4],
    ["drone-travel-clip-norway.mp4", "VIDEO", "video/mp4", minimalMp4],
    ["tax-records-and-receipts.zip", "OTHER", "application/zip", taxZip],
    ["trip-vouchers-and-tickets.zip", "OTHER", "application/zip", tripZip],
  ];

  for (const [i, [name, category, mimeType, content]] of allFiles.entries()) {
    const saved = await saveFile(userId, "", name, content);
    await prisma.fileRecord.create({ data: { id: `demo_file_${i + 1}`, userId, fileName: name, category, mimeType, ...saved } });
  }

  // ---- Identity: My IDs with linked Proof Documents in Files ----
  const have = new Set((await prisma.identityRecord.findMany({ where: { userId }, select: { identityType: true } })).map((r) => r.identityType.toLowerCase()));
  const identity = [
    { id: "demo_id_1", identityType: "Passport", idNumber: "Z0000000 (demo)", issueDate: day(1500), expiryDate: day(-2150), status: "Active" },
    { id: "demo_id_2", identityType: "PAN Card", idNumber: "ABCDE0000F (demo)", issueDate: day(3000), expiryKind: "never", status: "Never expires" },
    { id: "demo_id_3", identityType: "Driver's License", idNumber: "D000-0000 (demo)", issueDate: day(1400), expiryDate: day(-60), status: "Active", notes: "Renew online before it lapses" },
    { id: "demo_id_4", identityType: "Health Insurance Card", idNumber: "HIC-000000 (demo)", expiryDate: day(20), status: "Expired" },
  ].filter((r) => !have.has(r.identityType.toLowerCase()));
  await prisma.identityRecord.createMany({ data: identity.map((r, i) => ({ userId, sortOrder: 10 + i, ...r })) });

  const passportProof = await makePhoto("Passport Document Scan", "#1a365d", "#2a4365");
  const licenseProof = await makePhoto("Driver's License Card", "#2c5282", "#3182ce");
  const panProof = pdf("National PAN Card Record (Copy)", "Tax Identification Authority of India", ["Cardholder: Shiva Devisetty", "Status: Active & Linked"]);
  const insuranceProof = pdf("Health Insurance Card & Policy Schedule", "Comprehensive BlueShield Health Coverage", ["Member ID: HIC-000000", "Group Number: 98124", "Co-pay: $15 Primary Care"]);

  const idProofs: [string, string, string, string, Buffer][] = [
    ["demo_id_1", "passport-front-scan.jpg", "image/jpeg", "PHOTO", passportProof],
    ["demo_id_2", "pan-card-copy.pdf", "application/pdf", "DOCUMENT", panProof],
    ["demo_id_3", "driver-license-card.jpg", "image/jpeg", "PHOTO", licenseProof],
    ["demo_id_4", "health-insurance-card.pdf", "application/pdf", "DOCUMENT", insuranceProof],
  ];

  for (const [i, [identityRecordId, name, mimeType, category, content]] of idProofs.entries()) {
    const saved = await saveFile(userId, "My IDs", name, content);
    await prisma.fileRecord.create({
      data: {
        id: `demo_id_proof_${i + 1}`,
        userId,
        fileName: name,
        category: category as any,
        mimeType,
        folder: "My IDs",
        identityRecordId,
        ...saved,
      },
    });
  }

  // ---- Health: Fitness Workouts, Measurements, Daily Logs ----
  const plan: [number, string, number, string, number | null][] = [
    [0, "push", 60, "hard", null], [1, "walk", 40, "easy", 3.6], [2, "pull", 65, "hard", null], [3, "legs", 70, "hard", null], [5, "cardio", 35, "moderate", 6.2],
    [6, "push", 55, "moderate", null], [7, "yoga", 30, "easy", null], [8, "pull", 60, "hard", null], [9, "legs", 75, "hard", null], [11, "hiit", 25, "hard", null],
    [13, "push", 60, "moderate", null], [14, "walk", 50, "easy", 4.4], [15, "pull", 60, "moderate", null], [16, "legs", 70, "hard", null], [18, "sport", 90, "moderate", null],
    [20, "full_body", 55, "moderate", null], [22, "upper", 60, "moderate", null], [23, "lower", 65, "hard", null], [25, "cardio", 40, "moderate", 7.1], [27, "yoga", 35, "easy", null],
    [29, "upper", 60, "moderate", null], [31, "lower", 60, "hard", null],
  ];
  await prisma.workout.createMany({ data: plan.map(([n, type, durationMin, intensity, distanceKm], i) => ({
    id: `demo_wo_${i + 1}`, userId, date: day(n), type, durationMin, intensity, distanceKm, caloriesBurned: Math.round(durationMin * (intensity === "hard" ? 9 : intensity === "moderate" ? 7 : 4.5)), avgHeartRate: intensity === "hard" ? 148 : intensity === "moderate" ? 132 : 108,
    notes: i === 0 ? "New top set on bench: 80 kg x 5" : null,
  })) });

  await prisma.bodyMeasurement.createMany({ data: Array.from({ length: 9 }, (_, i) => ({
    id: `demo_bm_${i + 1}`, userId, date: day(i * 7 + 1), weightKg: Math.round((80.6 + i * 0.45) * 10) / 10, bodyFatPct: Math.round((19.8 + i * 0.3) * 10) / 10,
    waistCm: 84 + Math.round(i * 0.5), chestCm: 101, hipsCm: 97, armsCm: 36.5, thighsCm: 58, restingHeartRate: 60 + Math.floor(i / 3),
  })) });

  for (let n = 0; n < 14; n++) {
    const exists = await prisma.dailyLog.findFirst({ where: { userId, date: day(n) }, select: { id: true } });
    if (!exists) await prisma.dailyLog.create({ data: { id: `demo_dlog_${n + 1}`, userId, date: day(n), caloriesIn: 2150 + ((n * 137) % 400), proteinG: 150 + ((n * 17) % 45), carbsG: 210 + ((n * 23) % 60), fatG: 60 + ((n * 7) % 20), waterLiters: 2.6 + ((n * 3) % 10) / 10, sleepHours: 6.5 + ((n * 5) % 15) / 10, steps: 6500 + ((n * 1379) % 5500), energy: String(3 + (n % 3)) } });
  }

  const scan = (n: number, v: number) => ({
    userId, scanDate: day(n), facility: "BodySpec Mobile", scannerModel: "GE Lunar iDXA", heightCm: 178, weightKg: 84 - v * 2.6, totalMassKg: 84 - v * 2.6,
    bodyFatPct: 22.4 - v * 2.1, fatMassKg: 18.8 - v * 2.2, leanMassKg: 62.1 + v * 0.4, fatMassIndex: 5.9 - v * 0.7, fatFreeMassIndex: 19.6 + v * 0.1, appendicularLeanMassIndex: 8.7 + v * 0.1,
    boneMineralContentKg: 3.2, boneMineralDensity: 1.24, tScore: 0.6, zScore: 0.4, visceralFatMassKg: 0.72 - v * 0.15, visceralFatAreaCm2: 78 - v * 14,
    androidFatPct: 25.1 - v * 3, gynoidFatPct: 23.4 - v * 1.5, agRatio: 1.07 - v * 0.07, trunkFatPct: 24.2 - v * 2.5, armsFatPct: 17.3 - v * 1.2, legsFatPct: 19.6 - v * 1.4,
    trunkLeanKg: 29.4 + v * 0.2, armsLeanKg: 8.1 + v * 0.1, legsLeanKg: 21.2 + v * 0.1, restingMetabolicRateKcal: 1790 + Math.round(v * 20),
  });
  await prisma.dexaScan.create({ data: { id: "demo_dexa_1", ...scan(110, 0), notes: "Baseline scan" } });
  await prisma.dexaScan.create({ data: { id: "demo_dexa_2", ...scan(12, 1), notes: "After the summer cut" } });

  await prisma.fitnessGoal.createMany({ data: [
    { id: "demo_goal_1", userId, title: "Get to 78 kg", metric: "weight", targetValue: 78, startValue: 84.2, deadline: day(-75) },
    { id: "demo_goal_2", userId, title: "Train 5 times a week", metric: "workouts_per_week", targetValue: 5 },
    { id: "demo_goal_3", userId, title: "Body fat under 18%", metric: "body_fat", targetValue: 18, startValue: 22.4, deadline: day(-120) },
    { id: "demo_goal_4", userId, title: "Bench press 100 kg", metric: "custom", targetValue: 100, startValue: 70, currentValue: 82.5 },
    { id: "demo_goal_5", userId, title: "Sleep 7.5 h a night", metric: "sleep", targetValue: 7.5, status: "achieved" },
  ] });

  // Fitness Health Documents (Reports, PDFs, and Word document)
  const healthDocs: [string, string, string | null, string, string, Buffer][] = [
    ["dexa_report", "DEXA Body Composition Scan (Baseline)", "dexa:demo_dexa_1", "health-1.pdf", "application/pdf", pdf("DEXA Scan Baseline Report", "Facility: BodySpec Mobile", ["Total Mass: 84.0 kg", "Body Fat: 22.4%", "Bone Mineral Density: 1.24 g/cm2"])],
    ["dexa_report", "DEXA Follow-up Scan (Post-Cut)", "dexa:demo_dexa_2", "health-2.pdf", "application/pdf", pdf("DEXA Follow-up Report", "Facility: BodySpec Mobile", ["Total Mass: 81.4 kg", "Body Fat: 20.3%", "Lean Mass Increase: +0.4 kg"])],
    ["blood_test", "Comprehensive Metabolic Blood Panel", null, "health-3.pdf", "application/pdf", pdf("Annual Blood Chemistry Panel", "Quest Diagnostics Lab", ["Fasting Glucose: 88 mg/dL", "HbA1c: 5.1%", "Vitamin D3: 48 ng/mL", "Testosterone: 640 ng/dL"])],
    ["cardio_test", "Cardio Stress Test & VO2 Max Report", null, "health-4.pdf", "application/pdf", pdf("Cardiorespiratory VO2 Max Assessment", "Austin Sports Medicine Clinic", ["VO2 Max Score: 48.2 mL/kg/min (Superior)", "Anaerobic Threshold: 164 bpm"])],
    ["physician_summary", "Physician Preventive Health Summary 2026", null, "health-5.pdf", "application/pdf", pdf("Annual Physical Examination Summary", "Dr. Anjali Rao, MD", ["Overall Health Assessment: Excellent", "All vitals in optimal range; no prescription interventions needed."])],
    ["diet_protocol", "Personalized Training & Diet Protocol", null, "health-6.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", fitnessDocx],
  ];

  for (const [i, [docType, title, ownerRef, fileName, mimeType, content]] of healthDocs.entries()) {
    const saved = await saveFile(userId, "fitness", fileName, content);
    await prisma.healthDocument.create({
      data: {
        id: `demo_hdoc_${i + 1}`,
        userId,
        docType,
        title,
        docDate: day(i === 0 ? 110 : i === 1 ? 12 : 30 + i * 5),
        ownerRef,
        fileName,
        mimeType,
        ...saved,
      },
    });
  }

  // ---- Money: Net Worth / Banking (Bounded comfortably within $10,000) ----
  await prisma.bankAccount.createMany({ data: [
    { id: "demo_acct_1", userId, accountName: "Everyday checking", institution: "Chase", accountType: "checking", last4: "4821", currency: "USD", currentBalance: 1650.00, openedDate: day(1200), website: "https://www.chase.com", customerService: "1-800-935-9935", accountNumberEnc: lockedOrNull("000123454821"), routingNumberEnc: lockedOrNull("021000021") },
    { id: "demo_acct_2", userId, accountName: "High-yield savings", institution: "Ally Bank", accountType: "savings", last4: "7730", currency: "USD", currentBalance: 2800.00, apy: 4.2, openedDate: day(600) },
    { id: "demo_acct_3", userId, accountName: "HDFC salary account", institution: "HDFC Bank", accountType: "savings", last4: "0912", currency: "INR", currentBalance: 85000.00, apy: 3, accountNumberEnc: lockedOrNull("50100000000912") },
  ] });

  await prisma.creditCard.createMany({ data: [
    { id: "demo_card_1", userId, cardName: "Sapphire Preferred", issuer: "Chase", last4: "1188", currency: "USD", creditLimit: 3000, currentBalance: 340.50, apr: 21.49, expiration: "08/29", annualFee: 95, rewardsType: "Points", autopay: "statement", statementDay: 22, paymentDueDay: 15, accountNumberEnc: lockedOrNull("4147000000001188") },
    { id: "demo_card_2", userId, cardName: "Regalia Gold", issuer: "HDFC Bank", last4: "5521", currency: "INR", creditLimit: 150000, currentBalance: 16500.00, apr: 43.2, expiration: "11/28", annualFee: 2500, rewardsType: "Reward points", autopay: "full", statementDay: 5, paymentDueDay: 25 },
  ] });

  await prisma.loan.createMany({ data: [
    { id: "demo_loan_1", userId, lender: "Apple Financial Services", loanType: "personal", currency: "USD", originalAmount: 2200, currentBalance: 880.00, interestRate: 0.0, monthlyPayment: 95, startDate: day(400), endDate: day(-320), loanNumberEnc: lockedOrNull("AP-000-8812") },
    { id: "demo_loan_2", userId, lender: "HDFC Bank", loanType: "auto", currency: "INR", originalAmount: 95000, currentBalance: 32000.00, interestRate: 8.5, monthlyPayment: 3200, startDate: day(500), endDate: day(-220) },
  ] });

  await prisma.investmentAccount.createMany({ data: [
    { id: "demo_inv_1", userId, institution: "Vanguard", accountType: "brokerage", accountName: "Total Stock Market (VTI)", last4: "3301", currency: "USD", currentValue: 2450.00, contributions: 2200, costBasis: 2200, beneficiary: "Spouse" },
    { id: "demo_inv_2", userId, institution: "Robinhood", accountType: "brokerage", accountName: "Tech ETF Growth", currency: "USD", currentValue: 650.00, contributions: 550, costBasis: 550 },
    { id: "demo_inv_3", userId, institution: "Zerodha", accountType: "brokerage", accountName: "Nifty 50 Index Fund", currency: "INR", currentValue: 68000.00, contributions: 60000, costBasis: 60000 },
  ] });

  await prisma.cashHolding.createMany({ data: [
    { id: "demo_cash_1", userId, name: "Wallet", holdingType: "wallet", currency: "USD", amount: 75.00, location: "Everyday pocket wallet" },
    { id: "demo_cash_2", userId, name: "Home safe", holdingType: "cash_at_home", currency: "INR", amount: 5000.00, location: "Bedroom cupboard" },
  ] });

  await prisma.transaction.createMany({ data: [
    { id: "demo_tx_1", userId, type: "income", amount: 2200, currency: "USD", merchant: "Employer payroll", category: "Salary", accountRef: "accounts:demo_acct_1", date: day(14) },
    { id: "demo_tx_2", userId, type: "expense", amount: 650, currency: "USD", merchant: "Parkview Apartments", category: "Rent", accountRef: "accounts:demo_acct_1", date: day(28) },
    { id: "demo_tx_3", userId, type: "expense", amount: 82.50, currency: "USD", merchant: "Costco Wholesale", category: "Groceries", accountRef: "cards:demo_card_1", date: day(3) },
    { id: "demo_tx_4", userId, type: "transfer", amount: 250, currency: "USD", merchant: "To savings", category: "Savings", accountRef: "accounts:demo_acct_2", date: day(13) },
    { id: "demo_tx_5", userId, type: "expense", amount: 95, currency: "USD", merchant: "Apple Financial", category: "Laptop financing", accountRef: "loans:demo_loan_1", date: day(10) },
    { id: "demo_tx_6", userId, type: "income", amount: 22000, currency: "INR", merchant: "Rent received", category: "Rental income", accountRef: "accounts:demo_acct_3", date: day(8) },
    { id: "demo_tx_7", userId, type: "expense", amount: 3200, currency: "INR", merchant: "HDFC Two-wheeler EMI", category: "Vehicle loan", accountRef: "loans:demo_loan_2", date: day(5) },
    { id: "demo_tx_8", userId, type: "expense", amount: 2450, currency: "INR", merchant: "BigBasket", category: "Groceries", accountRef: "cards:demo_card_2", date: day(2) },
    { id: "demo_tx_9", userId, type: "refund", amount: 42.50, currency: "USD", merchant: "Amazon", category: "Shopping", accountRef: "cards:demo_card_1", date: day(6) },
    { id: "demo_tx_10", userId, type: "deposit", amount: 3000, currency: "INR", merchant: "SIP index top-up", category: "Investments", accountRef: "investments:demo_inv_3", date: day(20) },
  ] });

  await prisma.cashflowEntry.create({ data: { id: "demo_cf_1", userId, direction: "RECEIVABLE", person: "Ravi", description: "Concert tickets share", amount: 45.00, currency: "USD", dueDate: day(-10), payments: { create: [{ id: "demo_cfp_1", amount: 20, paidOn: day(5), note: "Venmo" }] } } });
  await prisma.cashflowEntry.create({ data: { id: "demo_cf_2", userId, direction: "RECEIVABLE", person: "Suresh", description: "Weekend trip fuel split", amount: 3500.00, currency: "INR", dueDate: day(7) } });
  await prisma.cashflowEntry.create({ data: { id: "demo_cf_3", userId, direction: "PAYABLE", person: "Priya", description: "Dinner restaurant share", amount: 2200.00, currency: "INR", dueDate: day(-3) } });
  await prisma.cashflowEntry.create({ data: { id: "demo_cf_4", userId, direction: "PAYABLE", person: "Mark", description: "Lunch split", amount: 32.00, currency: "USD", payments: { create: [{ id: "demo_cfp_2", amount: 32, paidOn: day(1), note: "Zelle" }] } } });

  const financialDocs: [string, string, string | null, string, Buffer][] = [
    ["bank_statement", "Chase Checking Monthly Statement", "accounts:demo_acct_1", "bank-1.pdf", pdf("Chase Bank Monthly Statement", "Checking Account Ending in 4821", ["Beginning Balance: $1,420.00", "Total Deposits: $2,200.00", "Total Withdrawals: $1,970.00", "Ending Balance: $1,650.00"])],
    ["credit_card_statement", "Sapphire Preferred Card Statement", "cards:demo_card_1", "bank-2.pdf", pdf("Chase Sapphire Card Statement", "Account Ending in 1188", ["Credit Limit: $3,000.00", "Statement Balance: $340.50", "Payment Due: 15th of next month", "Status: Auto-pay enrolled"])],
    ["loan_agreement", "MacBook Hardware Financing Agreement", "loans:demo_loan_1", "bank-3.pdf", pdf("Apple Financial Services Loan Agreement", "Loan Ref: AP-000-8812", ["Original Principal: $2,200.00", "Interest Rate: 0.0% APR", "Monthly Installment: $95.00", "Remaining Balance: $880.00"])],
    ["tax_document", "Annual Form 16 / W-2 Wage Summary", null, "bank-4.pdf", pdf("Form 16 / W-2 Wage & Tax Statement", "Tax Year 2025", ["Gross Compensation: $27,000.00", "Federal Tax Withheld: $2,840.00", "State Tax Withheld: $980.00"])],
    ["brokerage_statement", "Vanguard Total Stock Index Statement", "investments:demo_inv_1", "bank-5.pdf", pdf("Vanguard Brokerage Statement", "Account Ending in 3301", ["Total Portfolio Value: $2,450.00", "Unrealized Gain: +$250.00 (+11.4%)", "Asset: VTI Vanguard Total Stock Market ETF"])],
  ];

  for (const [i, [docType, title, ownerRef, fileName, content]] of financialDocs.entries()) {
    const saved = await saveFile(userId, "banking", fileName, content);
    await prisma.financialDocument.create({
      data: {
        id: `demo_fdoc_${i + 1}`,
        userId,
        docType,
        title,
        docDate: day(20 + i * 10),
        ownerRef,
        fileName,
        mimeType: "application/pdf",
        ...saved,
      },
    });
  }

  // Five months of net worth balance history (all safely tracking under $10K)
  const balances: [string, string, string, number, number][] = [
    ["accounts", "demo_acct_1", "USD", 1650.00, -80],
    ["accounts", "demo_acct_2", "USD", 2800.00, -150],
    ["accounts", "demo_acct_3", "INR", 85000.00, -4000],
    ["cards", "demo_card_1", "USD", 340.50, 40],
    ["cards", "demo_card_2", "INR", 16500.00, 1200],
    ["loans", "demo_loan_1", "USD", 880.00, 95],
    ["loans", "demo_loan_2", "INR", 32000.00, 3200],
    ["investments", "demo_inv_1", "USD", 2450.00, -90],
    ["investments", "demo_inv_2", "USD", 650.00, -30],
    ["investments", "demo_inv_3", "INR", 68000.00, -2500],
    ["cash", "demo_cash_1", "USD", 75.00, 0],
    ["cash", "demo_cash_2", "INR", 5000.00, 0],
  ];

  await prisma.balanceSnapshot.createMany({
    data: balances.flatMap(([section, id, currency, now, step]) =>
      [1, 2, 3, 4, 5].map((back) => ({
        id: `demo_snap_${id}_${back}`,
        userId,
        recordRef: `${section}:${id}`,
        section,
        currency,
        balance: Math.max(0, Math.round((now + step * back) * 100) / 100),
        capturedOn: monthStart(back),
      }))
    ),
  });

  // ---- Budget Subscriptions & Scheduled Bills ----
  await prisma.subscription.createMany({
    data: [
      { id: "demo_sub_1", userId, name: "Netflix Standard", amount: 15.99, currency: "USD", billingCycle: "monthly", nextRenewal: day(-12), active: true, notes: "HD streaming 2 screens" },
      { id: "demo_sub_2", userId, name: "Spotify Premium", amount: 10.99, currency: "USD", billingCycle: "monthly", nextRenewal: day(-5), active: true, notes: "Individual music streaming" },
      { id: "demo_sub_3", userId, name: "Planet Fitness Gym", amount: 45.00, currency: "USD", billingCycle: "monthly", nextRenewal: day(-18), active: true, notes: "Black Card access" },
      { id: "demo_sub_4", userId, name: "iCloud+ Storage 200GB", amount: 2.99, currency: "USD", billingCycle: "monthly", nextRenewal: day(-2), active: true, notes: "Cloud backup for photos & files" },
      { id: "demo_sub_5", userId, name: "GitHub Copilot", amount: 10.00, currency: "USD", billingCycle: "monthly", nextRenewal: day(-15), active: true, notes: "AI pair programmer" },
      { id: "demo_sub_6", userId, name: "ChatGPT Plus", amount: 20.00, currency: "USD", billingCycle: "monthly", nextRenewal: day(-8), active: true, notes: "OpenAI GPT-4o access" },
      { id: "demo_sub_7", userId, name: "The New York Times", amount: 4.00, currency: "USD", billingCycle: "monthly", nextRenewal: day(-22), active: true, notes: "Digital news subscription" },
    ],
  });

  await prisma.bill.createMany({
    data: [
      { id: "demo_bill_1", userId, name: "City Power & Electricity", amount: 58.50, currency: "USD", dueDate: day(-7), recurring: true, paid: false, shared: false },
      { id: "demo_bill_2", userId, name: "High-Speed Fiber Internet", amount: 65.00, currency: "USD", dueDate: day(-11), recurring: true, paid: false, shared: false },
      { id: "demo_bill_3", userId, name: "Mobile Postpaid Plan", amount: 42.00, currency: "USD", dueDate: day(-14), recurring: true, paid: false, shared: false },
      { id: "demo_bill_4", userId, name: "Municipal Water & Trash", amount: 28.00, currency: "USD", dueDate: day(3), recurring: true, paid: true, shared: false },
    ],
  });

  // ---- Family & Contacts: Trips and Contacts ----
  const wiki = (page: string) => `https://en.wikipedia.org/wiki/${page}`;
  await prisma.trip.createMany({ data: [
    { id: "demo_trip_1", userId, title: "Goa long weekend", destination: "Goa, India", country: "India", countryCode: "IN", status: "visited", category: "Beach", startDate: day(75), endDate: day(71), lat: 15.2993, lng: 74.124, geocodedFor: "Goa, India", notes: "Villa in Assagao with Priya and Ravi" },
    { id: "demo_trip_2", userId, title: "Tokyo in autumn", destination: "Tokyo, Japan", country: "Japan", countryCode: "JP", status: "planned", favorite: true, category: "City", startDate: day(-24), endDate: day(-33), lat: 35.6762, lng: 139.6503, geocodedFor: "Tokyo, Japan", notes: "JR pass bought. Hotel in Shinjuku. Autumn leaves at Rikugien.", links: [wiki("Tokyo")] },
    { id: "demo_trip_3", userId, title: "New York for New Year", destination: "New York, USA", country: "United States", countryCode: "US", status: "planned", category: "City", startDate: day(-92), endDate: day(-97), lat: 40.7128, lng: -74.006, geocodedFor: "New York, USA", notes: "Times Square ball drop, then brunch in the West Village." },
    { id: "demo_trip_4", userId, title: "Hyderabad family visit", destination: "Hyderabad, India", country: "India", countryCode: "IN", status: "visited", category: "Heritage", startDate: day(200), endDate: day(186), lat: 17.385, lng: 78.4867, geocodedFor: "Hyderabad, India", notes: "Charminar at dawn, biryani at Paradise." },
    { id: "demo_trip_5", userId, title: "Santorini", destination: "Santorini", country: "Greece", countryCode: "GR", status: "dream", favorite: true, category: "Beach", lat: 36.3932, lng: 25.4615, geocodedFor: "Santorini", notes: "Sunset at Oia, the caldera hike from Fira, a night in a cave hotel.", links: [wiki("Santorini")] },
    { id: "demo_trip_6", userId, title: "Machu Picchu", destination: "Machu Picchu", country: "Peru", countryCode: "PE", status: "dream", favorite: true, category: "Wonder", lat: -13.1631, lng: -72.545, geocodedFor: "Machu Picchu", notes: "Walk the Inca Trail in four days and arrive through the Sun Gate.", links: [wiki("Machu_Picchu")] },
    { id: "demo_trip_7", userId, title: "Northern lights", destination: "Tromsø", country: "Norway", countryCode: "NO", status: "dream", category: "Nature", lat: 69.6492, lng: 18.9553, geocodedFor: "Tromsø", notes: "Aurora season is September to March. Husky sledding, a fjord cruise.", links: [wiki("Aurora")] },
    { id: "demo_trip_8", userId, title: "Kyoto", destination: "Kyoto", country: "Japan", countryCode: "JP", status: "dream", category: "Heritage", lat: 35.0116, lng: 135.7681, geocodedFor: "Kyoto", notes: "Fushimi Inari early morning, the Arashiyama bamboo grove, a ryokan stay." },
    { id: "demo_trip_9", userId, title: "Kedarnath", destination: "Kedarnath", country: "India", countryCode: "IN", status: "dream", favorite: true, category: "Spiritual", lat: 30.7346, lng: 79.0669, geocodedFor: "Kedarnath", notes: "The trek from Gaurikund; temple opens around May.", links: [wiki("Kedarnath_Temple")] },
    { id: "demo_trip_10", userId, title: "The great migration", destination: "Serengeti", country: "Tanzania", countryCode: "TZ", status: "dream", category: "Adventure", lat: -2.3333, lng: 34.8333, geocodedFor: "Serengeti", notes: "July to October for river crossings. Hot-air balloon at sunrise." },
    { id: "demo_trip_11", userId, title: "Queenstown", destination: "Queenstown", country: "New Zealand", countryCode: "NZ", status: "dream", category: "Adventure", lat: -45.0312, lng: 168.6626, geocodedFor: "Queenstown", notes: "Milford Sound day trip, the Kawarau bungy." },
    { id: "demo_trip_12", userId, title: "Iceland ring road", destination: "Reykjavík", country: "Iceland", countryCode: "IS", status: "dream", category: "Nature", lat: 64.1466, lng: -21.9426, geocodedFor: "Reykjavík", notes: "Ten days around Route 1: waterfalls, black beaches, glacier lagoon." },
  ] });

  // Birthdays are placed relative to today so "coming up" always has something in it.
  const bday = (inDays: number, age: number) => { const d = day(-inDays); return new Date(Date.UTC(d.getUTCFullYear() - age, d.getUTCMonth(), d.getUTCDate())); };
  await prisma.contact.createMany({ data: [
    { id: "demo_ct_1", userId, name: "Amma", relationship: "family", phone: "+91 98480 00001", birthday: bday(0, 61), city: "Hyderabad", lastContacted: day(1), notes: "Call every Sunday" },
    { id: "demo_ct_2", userId, name: "Ravi Kumar", relationship: "family", phone: "+91 98480 00002", email: "ravi@example.com", birthday: bday(9, 34), anniversary: bday(40, 6), city: "Bengaluru", lastContacted: day(12) },
    { id: "demo_ct_3", userId, name: "Priya Sharma", relationship: "friend", phone: "+1 415 555 0103", email: "priya@example.com", birthday: bday(23, 32), company: "Google", city: "San Francisco", lastContacted: day(5) },
    { id: "demo_ct_4", userId, name: "Mark Johnson", relationship: "colleague", email: "mark@example.com", company: "Engineering manager", city: "Austin", lastContacted: day(2) },
    { id: "demo_ct_5", userId, name: "Dr. Anjali Rao", relationship: "professional", phone: "+1 512 555 0105", company: "Family doctor", city: "Austin", lastContacted: day(120) },
    { id: "demo_ct_6", userId, name: "Suresh Reddy", relationship: "friend", phone: "+91 98480 00006", birthday: bday(150, 36), city: "Chennai", lastContacted: day(200), notes: "Weekend road trip fuel share (see Cashflow)" },
    { id: "demo_ct_7", userId, name: "Linda Park", relationship: "neighbour", phone: "+1 512 555 0107", city: "Austin", notes: "Has a spare key" },
    { id: "demo_ct_8", userId, name: "Karthik (CA)", relationship: "professional", email: "karthik.ca@example.com", company: "Chartered accountant", city: "Hyderabad", lastContacted: day(60) },
  ] });
}

async function main() {
  const owner = await prisma.user.findUnique({ where: { email: "admin@dashboard.local" }, select: { id: true } });
  if (!owner) throw new Error("admin@dashboard.local not found; run the seed first");
  await remove(owner.id);
  if (process.argv.includes("--remove")) { console.log("Demo data removed."); return; }
  await add(owner.id);
  console.log("Demo data added. Remove it with: npm run demo -- --remove");
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
