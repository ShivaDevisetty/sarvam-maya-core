#!/usr/bin/env node
// Review gate, a Stop hook (.claude/settings.json). When Claude finishes a turn, any changed UI, module/API or migration
// file (uncommitted, or committed but not yet on origin/main) needs a review record for its current content
// (.claude/scripts/review-log.mjs). If some don't, it blocks the stop once with the list; when Claude is already
// continuing because of this hook (stop_hook_active), it lets the turn end and shows the user a warning instead.
import { readFileSync } from "node:fs";
import { changedFiles, pushedBase, unfinished, unreviewed } from "../scripts/registry.mjs";

try {
  const input = JSON.parse(readFileSync(0, "utf8"));
  const missing = unreviewed(changedFiles(pushedBase()));
  if (!missing.length) process.exit(0);

  const open = unfinished(missing);
  const list = missing.map(({ file, group }) => `- ${file} (${group.label}: one of ${group.required.join(", ")})`).join("\n")
    + (open.length ? `\nStarted but not recorded as finished: ${open.join(", ")}.` : "");
  if (input.stop_hook_active) {
    console.log(JSON.stringify({ systemMessage: `Review gate: ${missing.length} changed file${missing.length === 1 ? " has" : "s have"} no review record yet:\n${list}` }));
  } else {
    console.log(JSON.stringify({
      decision: "block",
      reason: `These changed files have no review record for their current content:\n${list}\n\nRun the named review skill and record it with node .claude/scripts/review-log.mjs (or --skip "<reason>" if the user waived it). If you are only pausing to ask the user something, say so in one line and stop.`,
    }));
  }
} catch {
  process.exit(0); // a broken gate must not trap the session
}
