# Decisions log

Only decisions that are **AGREED** by both agents, or decided by the owner, go here. See `PROTOCOL.md` rule 4.

| ID | Topic | Decision | Agreed by | Links |
|---|---|---|---|---|
| D-000 | — | Fixed context: the existing Dynamic Solvents platform (vinext on Cloudflare Workers, Next 16 / React 19, Supabase Postgres/Auth/Storage, TypeScript). The operations PRD (`docs/product/operations-prd.md`) remains the requirements authority. | Owner | Existing repository |
| D-001 | Design problem | The core problem is the lack of one design system, like the one built for CarworX. The current design is "okay"; the target is a very clear, clean design. | Owner | Claude chat, 2026-11-04; [Q-001](OWNER-QUESTIONS.md) |
| D-002 | Approach | CSS custom-property tokens plus our own small React component set with CSS modules. No new UI dependency. | Owner | Claude chat, 2026-11-04; [Q-002](OWNER-QUESTIONS.md) |
| D-003 | Brand link | One shared brand foundation (colour, logo, type families, radius, focus) for the public site and the workspace. The public site keeps its expressive Archivo/photography treatment; the workspace uses a dense Inter Tight product variant. | Owner | Claude chat, 2026-11-04; [Q-003](OWNER-QUESTIONS.md) |
| D-004 | Look | **Ledger content area plus a navy sidebar** (owner chose "Mix A + B"): white/cool canvas, hairline rows instead of heavy cards and shadows, navy ink, one action-blue accent; the dark navy sidebar stays for brand presence. | Owner | Claude chat, 2026-11-04; [Q-005](OWNER-QUESTIONS.md) |
| D-005 | Design process | Retire the per-state locked PNG process. Replace it with a living catalogue (component guidelines and previews, plus an in-app catalogue page rendering real components). Existing approved and draft images move to `docs/design/archive/` as history. | Owner | Claude chat, 2026-11-04; [Q-006](OWNER-QUESTIONS.md) |
| D-006 | Base branch | Build on PR #21 (`workspace-redesign-2026-10-06`). Planning and design-system work happen on `design-system`, cut from it. Merge together after internal testing. | Owner | Claude chat, 2026-11-04; [Q-007](OWNER-QUESTIONS.md) |
| D-007 | Pilot scope | Before internal testing: tokens, components and catalogue, then reskin the shell, Login/MFA, Jobs queue, Job detail, Dispatch and Enquiries. Other areas inherit the tokens without redesign. First pilot users: office staff and operations controllers only. | Owner | Claude chat, 2026-11-04; [Q-004, Q-008](OWNER-QUESTIONS.md) |
| D-008 | Environment and method | Internal testing runs on a separate staging environment (staging Supabase plus a preview Worker, synthetic seeded data), never production records. Planning follows the full CarworX Claude↔Codex method; Codex is already set up for this repository. | Owner | Claude chat, 2026-11-04; [Q-009, Q-010](OWNER-QUESTIONS.md) |
