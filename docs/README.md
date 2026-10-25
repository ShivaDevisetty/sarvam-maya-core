# Docs

Everything about how sarvam-maya-core is built, run and decided. The app itself is in [`../apps/web`](../app); what it is and how to start it is in the [main README](../README.md).

| Doc | What's in it |
|---|---|
| [launch-checklist.md](launch-checklist.md) | Everything left for later: what to do when the app is done, and other open setup steps |
| [deploy.md](deploy.md) | Putting it online: Neon, the Google OAuth client, Vercel, secrets, free-tier limits |
| [data-storage.md](data-storage.md) | Where data lives, how uploads reach Google Drive, trash, export and import, the audit log |
| [ai-reference.md](ai-reference.md) | Module-by-module notes, architecture and runbooks, for assistants and for me |
| [adr/](adr/) | Lasting decisions and why they were made (new ones start from [0000-template.md](adr/0000-template.md)); the latest is [0008, Cashew's style](adr/0008-cashew-style.md) |
| [free-resources.md](free-resources.md) | Free APIs and services that were checked, and which ones are in use |
| [icon-sources.md](icon-sources.md) | Where each icon set comes from, and its licence |
| [design-systems/](design-systems/) | Reference design systems (Apple, Linear, Raycast and others) the UI borrows ideas from |
| [screenshots/](screenshots/) | The images in the main README, taken with demo data |
| [prompts/](prompts/) | A prompt for rebuilding or extending the Net Worth module |
| [reference/](reference/) | An HTML mock-up of the Settings and Control Center design |

At the repo root: [CLAUDE.md](../CLAUDE.md) (rules for working on the code), [DESIGN.md](../DESIGN.md) (the design system), [.env.example](../.env.example) (every environment variable).
