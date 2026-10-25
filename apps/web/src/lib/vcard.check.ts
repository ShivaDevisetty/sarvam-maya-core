// npm run check:vcard — vCard import (iPhone 3.0, Android 2.1 quoted-printable) and the export round trip.
import assert from "node:assert/strict";
import { dupKeys, NO_YEAR, parseVcf, parseVDate, toVcf } from "./vcard";

// iPhone export: folded lines, escaped commas, year-less birthday, labelled anniversary, photo, two phones.
const iphone = [
  "BEGIN:VCARD", "VERSION:3.0", "PRODID:-//Apple Inc.//iPhone OS 18.0//EN",
  "N:Sharma;Priya;;;", "FN:Priya Sharma", "ORG:Infosys;",
  "TITLE:Engineer",
  "EMAIL;type=INTERNET;type=HOME;type=pref:Priya@Example.com",
  "TEL;type=HOME;type=VOICE:+91 80 2345 6789",
  "TEL;type=CELL;type=VOICE;type=pref:+91 98450 12345",
  "item1.ADR;type=HOME;type=pref:;;12 MG Road;Bengaluru;KA;560001;India",
  "NOTE:Met at college\\, 2010\\nLikes chai",
  "BDAY;X-APPLE-OMIT-YEAR=1604:1604-02-29",
  "item2.X-ABDATE;type=pref:2015-11-20", "item2.X-ABLabel:_$!<Anniversary>!$_",
  "PHOTO;ENCODING=b;TYPE=JPEG:/9j/4AAQSkZJRgABAQAAAQABAAD/2wBD",
  " AAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQ",
  "END:VCARD",
].join("\r\n");

// Android 2.1 export: quoted-printable UTF-8 name with a soft line break, bare params, contact_event anniversary.
const android = [
  "BEGIN:VCARD", "VERSION:2.1",
  "N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:=E0=A4=B0=E0=A4=BE=E0=A4=AE;;;;",
  "FN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:=E0=A4=B0=E0=A4=BE=E0=A4=AE =E0=A4=95=E0=A5=81=E0=A4=AE=E0=A4=BE=",
  "=E0=A4=B0",
  "TEL;CELL;PREF:9876543210",
  "TEL;WORK:+1 (555) 010-2000",
  "EMAIL;HOME:ram@example.in",
  "BDAY:19850612",
  "X-ANDROID-CUSTOM:vnd.android.cursor.item/contact_event;2012-01-26;1;;;;;;;;;;;;;",
  "END:VCARD",
  "BEGIN:VCARD", "VERSION:2.1", "N:;;;;", "ORG:Apollo Pharmacy", "TEL;WORK:040 2345 6789", "END:VCARD",
  "BEGIN:VCARD", "VERSION:2.1", "N:;;;;", "END:VCARD", // nothing to name it by: dropped
].join("\n");

const [p] = parseVcf(iphone);
assert.equal(p.name, "Priya Sharma");
assert.deepEqual(p.phones, ["+91 98450 12345", "+91 80 2345 6789"], "mobile first");
assert.deepEqual(p.emails, ["priya@example.com"]);
assert.equal(p.birthday, `${NO_YEAR}-02-29`, "year-less 29 Feb kept in the leap sentinel year");
assert.equal(p.anniversary, "2015-11-20");
assert.equal(p.company, "Infosys · Engineer");
assert.equal(p.city, "Bengaluru");
assert.equal(p.notes, "Met at college, 2010\nLikes chai\nOther phones: +91 80 2345 6789");

const a = parseVcf(android);
assert.equal(a.length, 2, "the card with no name is dropped");
assert.equal(a[0].name, "राम कुमार", "quoted-printable UTF-8 with a soft break");
assert.deepEqual(a[0].phones, ["9876543210", "+1 (555) 010-2000"]);
assert.equal(a[0].birthday, "1985-06-12");
assert.equal(a[0].anniversary, "2012-01-26");
assert.equal(a[1].name, "Apollo Pharmacy", "falls back to the company");

assert.equal(parseVDate("--0512"), `${NO_YEAR}-05-12`);
assert.equal(parseVDate("1990-05-12T00:00:00Z"), "1990-05-12");
assert.equal(parseVDate("1990-02-30"), null, "not a real date");
assert.equal(parseVDate("1990-02-29"), null, "1990 is not a leap year");

// Round trip: our export reads back the same.
const out = toVcf([
  { name: "Priya Sharma", phone: "+91 98450 12345", email: "priya@example.com", birthday: `${NO_YEAR}-02-29`, anniversary: new Date("2015-11-20"), company: "Infosys; R&D", city: "Bengaluru", notes: "Line one, ok\nLine two", relationship: "friend" },
  { name: "राम कुमार ".repeat(12).trim(), phone: "9876543210" },
], (v) => (v === "friend" ? "Friend" : v));
assert.ok(out.includes("BDAY:--02-29"), "year-less birthday exported as --MM-DD");
assert.ok(out.split("\r\n").every((l) => Array.from(l).length <= 71), "lines folded");
const back = parseVcf(out);
assert.equal(back.length, 2);
assert.deepEqual({ ...back[0], categories: back[0].categories }, {
  name: "Priya Sharma", phones: ["+91 98450 12345"], emails: ["priya@example.com"], birthday: `${NO_YEAR}-02-29`, anniversary: "2015-11-20",
  company: "Infosys; R&D", city: "Bengaluru", notes: "Line one, ok\nLine two", categories: ["Friend"],
});
assert.equal(back[1].name, "राम कुमार ".repeat(12).trim(), "long non-Latin name survives folding");

assert.deepEqual(dupKeys({ name: "X", phone: "+91 98450-12345" }), dupKeys({ name: "Y", phone: "9845012345" }), "same last 10 digits");
assert.deepEqual(dupKeys({ name: "  Apollo   Pharmacy " }), ["n:apollo pharmacy"]);
console.log("check:vcard passed");
