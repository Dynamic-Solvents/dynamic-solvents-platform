# Tideline: design direction for the public site and the workspace

Date: 4 December 2026. Owner: Gerrard Lewu. Status: **direction approved; design and review only** (no app, deployment, access or integration changes).

Inputs: [Claude handoff brief](https://github.com/Dynamic-Solvents/dynamic-solvents-platform/blob/docs/claude-reconstruction-handoff/docs/design/claude-reconstruction-handoff.md) (`docs/claude-reconstruction-handoff` branch), the [Operations PRD](../../product/operations-prd.md), the decision log on the `design-system` branch (`planning/DECISIONS.md`, D-000 to D-027) and the owner's reference shots (below).

The design canvas, holding every board referred to here, is the owner's private artifact: https://claude.ai/artifact/PXV2JRfMeKBVc1FUHyn5if

## Decisions approved by the owner (4 December 2026)

These continue the `design-system` log. Each one replaces only the earlier decision it names; D-009 to D-017 (method, tokens pipeline, components, catalogue, staging, pilot, behaviour preservation, build approval) are unchanged.

| ID | Topic | Decision | Supersedes |
| --- | --- | --- | --- |
| D-028 | Primary colour | Dynamic Solvents logo blue `#56AEFF` is the primary colour on both surfaces. It fills primary buttons with ink text `#0C1118` (8.0:1). White text is never placed on it (2.36:1 fails). `#165FA6` is used for links and small blue text (6.5:1 on white); `#1C82E0` only for display text 24 px and above (3.95:1). Near-black is no longer the primary button. | D-019 |
| D-029 | Scope | The public site is redesigned with Tideline. Wording, page set, routes, logo and form behaviour stay the same; only design and motion change. | D-024 (public-site clause only) |
| D-030 | Workspace theme | The workspace stays light. Tokens remain structured so a dark theme can be added later. The cool frame `#EAF1F8` and line `#DCE6F0` replace the Studio greys `#F4F4F5` / `#E4E4E7`. | Confirms D-026; amends D-018 values |
| D-031 | Example data | Designs use fictional people and references (for example L. Mokoena, S. Naidoo, T. Dlamini, WO-2041). No real staff, client or operational records appear in design files. | None |
| D-032 | Chosen direction (revised same day) | Owner chose **Concept C · Manifest** as the base, mixed with elements of **Concept B · Harbour Night** so the site reads as a normal, image-led website. From C: bold blue blocks, bento grid, wipe-in reveals, slide-up headlines, black pill buttons, and the inbox + detail workspace. From B: full-width photo bands with slow zoom and navy overlay, glass tiles, a scrolling photo strip and a glowing route line. Workspace stays light (D-030) with a navy greeting strip. More photography is planned in [IMAGE-BRIEF.md](../../media/IMAGE-BRIEF.md) (40 images in three tiers). Canvas tab "Concept C + B · chosen". | Earlier note choosing B alone is superseded; A and B boards remain for reference |
| D-033 | Internal portal home | Owner chose a **mix of layouts B and C** for the staff home ("Today"): B's shape-of-the-day timeline (with a "no time given" lane and a live Now line) above C's ranked list + detail panel. Clicking a timeline chip opens the same item in the detail panel and highlights it in the list, so staff see the day and act on one item without leaving the page. Same C + B look as the public site; light background (D-030). Canvas tab "Internal portal · B + C chosen"; layouts A, B and C remain there for reference. | Supersedes the earlier recommendation of layout A in REVIEW.md |
| D-034 | Portal roles | Owner agreed to cut the staff roles from 8 to **5**. `administrator` + `portal_admin` merge into **Admin**: manages people and access, reads the audit log and can sign off a shipment as ready. `coordinator` + `staff` merge into **Staff**: the day-to-day work, without invitations, the audit log or the ready sign-off, so a second person still signs off. **Director**, **Operations controller** and **Driver** are unchanged. `finance_read_only` is **dropped**: it was never assigned, invitations can't grant it, no screens or billing feature exist, and it gave read access to every shipment document. Design a finance role together with invoicing if that is ever built. Client logins stay a separate set (`client_admin`, `viewer`) so they can never reach staff data. Align the role names in `lib/operations/types.ts` with the database at the same time (audit finding on vocabulary drift). This is a design recommendation only; no roles or access were changed. | Replaces the eight-role list on the Roles board |

## Tideline in one paragraph

One brand foundation used two ways. The **public site** is expressive: a rounded hero frame over real port photography, a floating pill navigation, large Archivo headlines with one italic blue accent phrase, and slow motion (floating glass service chips, rise-in text). The **workspace** is dense and calm: the same tokens at 14 px, hairline panels, a ranked action queue, and motion reserved for meaning (only critical items pulse). The signature is **the tideline**, one flowing blue route line that marks movement: the hero, step connectors, the escalation ladder and the job journey.

## Tokens

| Group | Values |
| --- | --- |
| Blue ramp | 50 `#EEF7FF` · 100 `#CFE6FF` · 300 `#8CC8FF` · **400 `#56AEFF` (brand)** · 500 `#1C82E0` · 700 `#165FA6` · 900 `#0B2A4A` |
| Neutrals | ink `#0C1118` · body muted `#3E4A58` · meta `#5B6776` (5.8:1) · line `#DCE6F0` · control border `#C9D6E3` · frame `#EAF1F8` · surface `#FFFFFF` |
| Status pills | Kept from Studio (D-018): critical `#FCEBEB`/`#8A1F1F`, high `#FEF6E7`/`#7A4F00`, ready `#EEF4FB`/`#1F5F8B`, dispatched `#EEEDFE`/`#3C3489`, completed `#EAF3DE`/`#27500A`. New: **time unknown** (dashed grey outline) and **expected** (dashed blue outline). Colour is always paired with words. |
| Type | Archivo 700 display + italic 600 accent; Inter Tight body. Public body 17–19 px; workspace body 14 px (D-022); form inputs 16 px minimum. Both fonts are already installed. |
| Radius | 10 control · 14 button · 20 panel · 28 hero frame · 999 pill |
| Motion | Rise-in 600–800 ms, ease `cubic-bezier(.2,.7,.2,1)`, 120 ms stagger, once per view. Float 6–8 s, 12 px max (public only). Card lift 4 px, 350 ms. Workspace rows fade in at 50 ms stagger. `prefers-reduced-motion` stops all motion with identical content. |

## References: what was borrowed, changed and rejected

These are concept shots, not working-product evidence. No artwork or code was copied.

| Reference | Borrowed | Changed | Rejected |
| --- | --- | --- | --- |
| [Agentix, Emote Agency](https://dribbble.com/shots/27733315-Agentix-AI-Agents-Landing-Page) | Framed hero card, centred headline with an italic accent word, floating pill nav, glass tiles drifting over the scene | Painted landscape replaced by the site's existing blue-hour port photograph; glass tiles carry real service names | Illustration style (no budget, and a freight firm earns trust with real photography) |
| [Insura, Emote Agency](https://dribbble.com/shots/27717850-Insura-Insurance-Claims-Landing-Page) | One dominant call to action under a short promise; scene bleeding into the bottom of the hero | Call to action is the existing "Request a quote"; secondary is "Our services" | Warm orange palette, QR download pattern |
| [Internal Portal, SGTD](https://dribbble.com/shots/27280505-Internal-Portal) | Three-column shell: navigation, main work, right rail of lists with status dots; greeting with date and time | Centre becomes a ranked action queue; right rail becomes expected-not-received documents, escalation ladder and failed dependencies | News carousel, shortcut tiles and the dark gold theme (D-030). The brief warns that dashboards which count work without letting users act will not fix missed uploads. |
| Handoff brief sources (GOV.UK task list and check answers, Carbon and shadcn data tables, Linear Inbox, WCAG 2.2) | Visible task status, review-before-commit, compact filterable tables, separating "seen" from "handled" | Adapted to deadlines, evidence and escalation | Snoozing critical freight work |

## Work plan

1. **Direction**: approved (this document).
2. **Public track**: sitemap and navigation (desktop and mobile), page template, quote journey in initial, validation and submitted states.
3. **Workspace track**: role-to-screen map, permissions matrix, state diagrams (intake, exception and escalation, dispatch, proof and closure), clickable first slice with account sign-in, invite and recovery, and variations (empty queue, unknown deadline, offline, denied access, failed dependency).
4. **Design review**: what changed from the input, why, and the owner decisions still open. Implementation starts only after approval, through the existing token pipeline (PR #30) and the D-017 build process.

Missing inputs: *Dynamic Solvents - Workspace Reconstruction.pdf* and *Dynamic Solvents - 54 Screen Images.zip* are not in the repository. The workspace boards are built from the brief and PRD and will be checked against screens 13, 14, 18 and 22 once supplied.
