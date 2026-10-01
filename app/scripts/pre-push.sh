#!/bin/sh
# Git pre-push hook: the whole-app UI and performance check (app/scripts/ui-audit.mjs) before anything is pushed.
# Install once per clone:  cp app/scripts/pre-push.sh .git/hooks/pre-push   (npm run hooks:install does this)
# It skips itself when the app isn't running, so it never blocks a push for setup reasons. Skip once: --no-verify.
root=$(git rev-parse --show-toplevel)
node "$root/app/scripts/ui-audit.mjs"
