// Notes (cards, Bear-style writing): previews, card tints and a tiny markdown.
// Writing: "[ ] " / "[x] " starts a checklist item, "- " a bullet, "# " a heading, **text** is bold.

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

// A note card's tint (one of Card's five), the same for every note that starts with the same #tag; no tag, no tint.
export const NOTE_TINTS = ["peach", "lilac", "mint", "yellow", "pink"] as const; // Card's tints (components/ui/Card.tsx), white left out
export type NoteTint = (typeof NOTE_TINTS)[number];
export function noteTint(tags: string[]): NoteTint | null {
  const tag = tags[0];
  if (!tag) return null;
  let h = 0;
  for (const ch of tag) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return NOTE_TINTS[h % NOTE_TINTS.length];
}
