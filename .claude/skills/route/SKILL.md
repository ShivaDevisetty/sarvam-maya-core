---
name: route
description: Preview which skills fit a request and the uncommitted files, from .claude/skills-registry.json, without starting any work.
argument-hint: "[what you're about to ask]"
allowed-tools: Bash(node .claude/hooks/route.mjs *)
disable-model-invocation: true
---

!`node .claude/hooks/route.mjs --preview "$ARGUMENTS"`

Show the user the output above as it is. Don't start any work and don't run the listed skills; this is a preview only.
