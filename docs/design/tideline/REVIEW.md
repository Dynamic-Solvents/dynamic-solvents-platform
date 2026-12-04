# Tideline design review — public site and workspace

Date: 4 December 2026. Status: **for owner review**. Design only; implementation starts after approval (D-017 process, token pipeline from PR #30).

Canvas (owner's private artifact): https://claude.ai/artifact/PXV2JRfMeKBVc1FUHyn5if. Direction and approved decisions: [DIRECTION.md](DIRECTION.md).

## What is on the canvas

| Row | Boards |
| --- | --- |
| Concept A · Tideline | Public home (desktop), Today's work, mobile hero + driver job, tokens and motion |
| Alternatives | Concept B · Harbour Night (dark cinematic hero, day-timeline workspace) · Concept C · Manifest (bold blue blocks, inbox + detail workspace) |
| Public track | Site map, navigation (desktop menu + mobile menu), Request a quote with three clickable states |
| Workspace track | Clickable first slice: ① sign in / MFA / invite / recovery → ② Today's work (screen 13) → ③ Review extracted fields (18) → ④ Shipment overview (22) → ⑤ Port deadlines (14); state diagrams; roles and permissions; variations |

All people, companies, references and containers are fictional (D-031).

## Where this agrees and disagrees with the input

**Agree (kept from the brief and PRD)**

- One movement record feeds the queue, the shipment page and the client view. The shipment board shows one published client state, so list and detail cannot disagree, and a delay clears a stale ETA.
- The staff home is a short ranked queue whose rows state next action, due time (or "time unknown"), owner, backup and risk, with **Upload work order** first and **Create shipment manually** second.
- Obligations exist before the file: accepting work creates "expected" items (dashed blue), so a missing upload surfaces as overdue instead of never appearing.
- Separate clocks for terminal storage, carrier demurrage and detention, each naming its source and freshness. A date-only value stays "time unknown"; an unverified rate shows no amount.
- Escalation: owner → active backup at +15 min → duty director at +30, with email failure visible and never counted as acknowledgement.
- Intake: receipt → safety scan → extract/reconcile → human review → draft or recorded observation. The parser only suggests; review shows source and fields side by side.

**Changed or added**

- **Coordinator role.** The brief names coordinators; the PRD lists only administrators and directors. The roles board treats Coordinator as a new capability set to be mapped explicitly from existing memberships, with legacy permissions kept until mapped.
- **Empty states always say what was checked** (time, source freshness, items not yet due), so an empty queue cannot hide a broken source.
- **Visual system.** The Studio look (near-black primary, grey frame) is replaced by Tideline: blue primary with ink text, cool frame, the tideline motion motif (D-028 to D-030).

**Disagree / rejected from the references**

- Dashboard card grids, news carousels and shortcut tiles (Internal Portal reference): they count work without letting staff act, which is the failure the brief targets.
- Illustrated hero scenes (Agentix and Insura): replaced by existing port photography.
- Dark workspace theme: light only (D-030).

## Decisions for Gerrard

**Look and feel (owner preference)**

1. Concept A, B or C, or a mix (for example C's public hero with A's workspace).
2. Motion level on the public site: Tideline's floating chips and flowing line, B's cinematic slow zoom and ticker, or C's wipe reveals.
3. Workspace home layout: ranked queue + right rail (A), day timeline (B) or inbox + detail (C). A is recommended because it shows owner, backup and due time for every item on one screen.

**Operational rules (need real answers before build)**

4. Which documents become "expected" when work is accepted, per service type (release order, customs evidence, collection appointment…).
5. Who is on the duty roster, the backup for each person, and director write rights (shown as "confirm" in the permissions matrix).
6. Terminal and carrier cutoff sources, time zones and rates, so time and cost can move from "unknown" to verified.
7. The daily intake reconciliation source and its named reviewer (catches shipments nobody recorded).

**Technical dependencies (not aesthetic)**

- Durable obligation queue and escalation worker driven by a verified roster; failure must surface as shown on the variations board.
- One client publication state per movement, with ETA cleared on delay.
- Offline driver outbox with pending / failed / synced states (existing `public/driver` PWA) on physical Android phones.
- Deterministic extraction for the known work-order template; OCR/AI only after review with redacted examples.
- Blue `#56AEFF` must never carry white text; the token checks from PR #30 should enforce the 8.0:1 ink pairing.
- Fonts (Archivo, Inter Tight) are already installed; no new UI dependencies are introduced by this design.

## Still missing

*Workspace Reconstruction.pdf* and the *54 Screen Images* zip are not in the repository. Screens 13, 14, 18 and 22 were designed from the brief and PRD; compare against those images once attached.
