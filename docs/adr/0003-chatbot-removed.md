# 0003. Chatbot removed

- Status: accepted
- Date: 2026-09-18

## Context

The local chatbot (Ollama, the `ai` and `@ai-sdk/openai` packages, `/api/chat`, the `/chatbot` page) ran on mock data, was not wired to real module data, and was the largest cost on the sarvam-maya-core server: about 3 GB of RAM while answering and 11 GB of disk (a 9.2 GB Ollama image plus a 2 GB model), with slow CPU-only answers.

## Decision

Remove the chatbot from the UI and code, along with its Ollama service, packages (`ai`, `@ai-sdk/openai`, and `zod`, which only its tools used) and environment variables.

## Consequences

- The sarvam-maya-core memory budget falls from about 4.5 GB to about 1.7 GB (estimate).
- The database pieces were removed too, by migration `20260918000400_remove_chatbot`: the `ChatMessage` model and `chat_messages` table (2 test rows), the `CHATBOT` permission value, and the User1 CHATBOT permission row. The older migrations (`init`, `add_tasks`) still mention them because applied migrations are never edited.
- If a chatbot returns, revisit prompt-injection and permission checks first (see ADR 0001).
