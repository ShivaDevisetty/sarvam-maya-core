# Docs

Everything about how sarvam-maya-core is built, run and decided. The app itself is in [`../apps/web`](../apps/web); what it is and how to start it is in the [main README](../README.md).

| Doc | What's in it |
|---|---|
| [prd.md](prd.md) | What the product is, who uses which modules, and what's out of scope |
| [test-plan.md](test-plan.md) | What "working" means for each module, which check proves it, and what's still tested by hand |
| [launch-checklist.md](launch-checklist.md) | Everything left for later: what to do when the app is done, and other open setup steps |
| [deploy.md](deploy.md) | Putting it online: Neon, Google OAuth, Vercel, DEV and PROD, optional services, free-tier limits |
| [security.md](security.md) | What's protected and from whom (threat model), every route by who can reach it (attack surface), open findings |
| [data-storage.md](data-storage.md) | Where data lives, how uploads reach Google Drive, trash, export and import, the audit log |
| [ai-reference.md](ai-reference.md) | Module-by-module notes, architecture and runbooks, for assistants and for me |
| [adr/](adr/) | Lasting decisions and why they were made (new ones start from [0000-template.md](adr/0000-template.md)); the latest is [0020, Budget › Loans: people first, interest, loan payments and proof](adr/0020-loans-interest-and-proof.md) |
| [free-resources.md](free-resources.md) | Free APIs and services that were checked, and which ones are in use |
| [icon-sources.md](icon-sources.md) | Where each icon set comes from, and its licence |
| [screenshots/](screenshots/) | Older screenshots, to be refreshed for the README |
| [reference/](reference/) | An HTML mock-up of the Settings and Control Center design |

At the repo root: [CLAUDE.md](../CLAUDE.md) (rules for working on the code), [DESIGN.md](../DESIGN.md) (the design system), [.env.example](../.env.example) (every environment variable).
