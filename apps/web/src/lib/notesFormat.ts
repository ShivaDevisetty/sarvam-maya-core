// Notes (Apple Notes look, Bear-style writing): list groups, previews and a tiny markdown.
// Writing: "[ ] " / "[x] " starts a checklist item, "- " a bullet, "# " a heading, **text** is bold.
import { daysBetween } from "./taskDates";
import { dateLocale } from "./displayState";

export type Block = { kind: "check" | "bullet" | "heading" | "text"; text: string; checked?: boolean; line: number };

export function blocks(content: string): Block[] {
  return content.split("\n").map((raw, line) => {
    const check = raw.match(/^\s*\[( |x|X)\]\s?(.*)$/);
    if (check) return { kind: "check", checked: check[1] !== " ", text: check[2], line };
    const bullet = raw.match(/^\s*[-*]\s+(.*)$/);
    if (bullet) return { kind: "bullet", text: bullet[1], line };
    const heading = raw.match(/^#{1,3}\s+(.*)$/);
    if (heading) return { kind: "heading", text: heading[1], line };
    return { kind: "text", text: raw, line };
  });
}

// "**bold**" splits into alternating plain / bold parts: ["a ", "b", " c"] where odd indexes are bold.
export const boldParts = (text: string) => text.split(/\*\*(.+?)\*\*/g);

// Tick or untick the checklist item on one line.
export function toggleCheck(content: string, line: number): string {
  const lines = content.split("\n");
  if (lines[line] === undefined) return content;
  lines[line] = lines[line].replace(/^(\s*)\[( |x|X)\]/, (_, pad: string, mark: string) => `${pad}[${mark === " " ? "x" : " "}]`);
  return lines.join("\n");
}

// One line of plain text for the list (markers and ** removed, lines joined with " · ").
export const preview = (content: string) =>
  content.split("\n").map((l) => l.replace(/^\s*(\[( |x|X)\]|[-*]|#{1,3})\s*/, "").replace(/\*\*/g, "").trim()).filter(Boolean).join(" · ");

export const wordCount = (content: string) => (preview(content).replace(/·/g, " ").match(/\S+/g) ?? []).length;

// Apple Notes' list groups: Pinned, Today, Previous 7 Days, Previous 30 Days, then one per month ("September 2026").
export function groupOf(note: { pinned: boolean; updatedAt: string }, today: string): string {
  if (note.pinned) return "Pinned";
  const day = note.updatedAt.slice(0, 10);
  const d = daysBetween(day, today);
  if (d <= 0) return "Today";
  if (d <= 7) return "Previous 7 Days";
  if (d <= 30) return "Previous 30 Days";
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(dateLocale(), { month: "long", year: "numeric", timeZone: "UTC" });
}
