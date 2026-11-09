#!/bin/sh
# Git pre-push hook. Install once per clone: npm run hooks:install (in apps/web), which copies this to .git/hooks/pre-push.
# 1. Every logic check, as CI's Checks stage runs them (npm run check:all): a failure blocks the push.
# 2. The whole-app UI and performance check (apps/web/scripts/ui-audit.mjs); it skips itself when the app isn't running,
#    so it never blocks a push for setup reasons.
root=$(git rev-parse --show-toplevel)
(cd "$root/apps/web" && npm run --silent check:all) || { echo "pre-push: check:all failed, so nothing was pushed. Fix it and push again." >&2; exit 1; }
node "$root/apps/web/scripts/ui-audit.mjs"
