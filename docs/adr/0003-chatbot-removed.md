# 0003. Chatbot removed

- Status: accepted
- Date: 2026-09-18

## Context

The local chatbot (Ollama, the `ai` and `@ai-sdk/openai` packages, `/api/chat`, the `/chatbot` page) ran on mock data, was not wired to real module data, and was the largest cost on the Raspberry Pi: about 3 GB of RAM while answering and 11 GB of disk (a 9.2 GB Ollama image plus a 2 GB model), with slow CPU-only answers.

## Decision

Remove the chatbot from the UI and code, along with its Ollama service, packages (`ai`, `@ai-sdk/openai`, and `zod`, which only its tools used) and environment variables.

## Consequences

- The Pi memory budget falls from about 4.5 GB to about 1.7 GB (estimate).
- The database schema was left alone on purpose: the `ChatMessage` model, `chat_messages` table and `CHATBOT` permission value still exist, unused, and the seed still sets a CHATBOT permission row. Removing them needs a migration and drops data, so it is a separate, deliberate step.
- If a chatbot returns, revisit prompt-injection and permission checks first (see ADR 0001).
