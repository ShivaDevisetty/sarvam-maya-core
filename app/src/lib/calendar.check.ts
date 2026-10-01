// Checks the holiday feed parser and the overlap layout. Run: npm run check:calendar
import assert from "node:assert/strict";
import { layoutDay, parseIcsHolidays } from "./calendar";

const ics = [
  "BEGIN:VCALENDAR",
  "BEGIN:VEVENT", "DTSTART;VALUE=DATE:20260126", "DESCRIPTION:Public holiday", "SUMMARY:Republic Day", "END:VEVENT",
  "BEGIN:VEVENT", "DTSTART;VALUE=DATE:20260114", "DESCRIPTION:Observance\\nTo hide observances\\, go to Google Calendar Setting", " s > Holidays in India", "SUMMARY:Pongal\\, Makar", " Sankranti", "END:VEVENT",
  "BEGIN:VEVENT", "SUMMARY:No date", "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");
assert.deepEqual(parseIcsHolidays(ics, "IN"), [
  { date: "2026-01-26", name: "Republic Day", country: "IN", kind: "public" },
  { date: "2026-01-14", name: "Pongal, MakarSankranti", country: "IN", kind: "observance" },
]);

// 9-10 and 9:30-11 overlap (2 columns); 10:30-11 reuses column 0; 12-13 stands alone.
const cols = layoutDay([{ item: "a", start: 540, end: 600 }, { item: "b", start: 570, end: 660 }, { item: "c", start: 630, end: 660 }, { item: "d", start: 720, end: 780 }])
  .map((p) => `${p.item}:${p.col}/${p.cols}`);
assert.deepEqual(cols, ["a:0/2", "b:1/2", "c:0/2", "d:0/1"]);
console.log("calendar checks passed");
