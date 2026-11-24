# Claude 05 — "Studio": new visual direction for the internal workspace

Date: 2026-11-24.
Base: `design-system` at `74cb690`.
Application baseline: `29f7931892640c9aedf6fe1f7ae4f3e8f649a391`, unchanged.
Owner decisions recorded: **D-018 to D-027** in [DECISIONS](../DECISIONS.md).

## Why

The owner asked for a new design system for the **internal workspace only**. It is based on three reference concepts:
- [Tenso, AI Workflow Automation Builder](https://dribbble.com/shots/27506415-AI-Workflow-Automation-Builder)
- [Rama Zuldi, Workflow Builder Dashboard](https://dribbble.com/shots/26977989-Workflow-Builder-Dashboard)
- [Cansaas, AI Workflow Automation Dashboard](https://dribbble.com/shots/27425656-AI-Workflow-Automation-Dashboard)

We use them for their visual language only. No artwork or code is copied.

What they have in common:
- a light grey frame around rounded white panels with hairline borders
- near-black primary buttons
- small colour-coded icon tiles with tag labels
- a dotted canvas with stepped connectors
- a right-hand inspector panel

In this conversation the owner:
1. saw three directions applied to the Jobs queue
2. answered two questionnaires
3. delegated the remaining choices to Claude's recommendations
4. approved the resulting board and plan

## What changes and what does not

**Changes**
- D-004 ("Ledger + navy sidebar") is superseded by D-018 ("Studio").
- The visual values in D-011 are replaced by the Studio values (D-019, D-021, D-022).
- The sidebar becomes light (D-020).
- Job detail gains a read-only journey view (D-023).

**Stays exactly as agreed**
- The protocol and review split (D-009, D-010).
- Single-source tokens with freshness, site-equality, contrast and no-hex checks (D-011's mechanism).
- The component rules (D-012) and catalogue rules (D-013).
- Staging (D-014), the pilot (D-015), every behaviour-preservation rule in D-016, and the build approval (D-017).
- The public site, which stays byte-identical.

**Scope (D-024)**
- Ops core, director and admin areas, Login/MFA, and the client portal.
- The driver PWA gets shared tokens only.
- The dispatch action board (D-025) is designed in the catalogue only; building it needs separate approval.

## Visual specification (summary)

**Colour**

| Role | Value | Use |
|---|---|---|
| frame | `#F4F4F5` | Background behind panels |
| surface | `#FFFFFF` | Panels |
| line | `#E4E4E7` | Hairline borders |
| primary | `#18181B` | Primary buttons |
| accent | `#2870A3` | Links, focus, selection and "Ready" only |
| brand navy | `#143650` | Logo only |

**Status pills.** Text plus colour, one pair per status:

| Status | Background / text |
|---|---|
| draft | `#F4F4F5` / `#52525B` |
| accepted | `#F1EFE8` / `#444441` |
| planned | `#FEF6E7` / `#7A4F00` |
| ready | `#EEF4FB` / `#1F5F8B` |
| dispatched | `#EEEDFE` / `#3C3489` |
| completed / closed | `#EAF3DE` / `#27500A` |
| cancelled | `#FCEBEB` / `#791F1F` |
| partially completed | treated like dispatched, with its own label |

**Tiles**
- Service: containerised = blue, bulk = amber, reefer = teal, general road = grey.
- Stop type: pickup = teal, delivery = coral, terminal or depot = purple, border and other = grey.
- Each tile always sits next to its text label.

**Type.** Inter Tight, on the approved scale (D-022).

**Radius**
- 8 px for controls
- 10 px for nodes
- 12 px for panels
- 999 px for pills

**Libraries (D-027)**
- **Add:** Base UI (MIT) for dialog, select, menu, tabs and tooltip; and `@axe-core/playwright` (MPL-2.0, test-only).
- **Build ourselves:** the journey, as hand-built CSS/SVG.
- **Not adding:** React Flow, Style Dictionary, or any chart library.

## Effect on open work

- **PR #30** (`ds/slice-1-foundation`) keeps its pipeline, scripts and tests. Its `tokens.json` workspace roles and brand book are re-skinned to Studio on the same branch.
- **PR #31** is unaffected.

## Baton

Codex: review D-018 to D-027 against D-009 to D-017, and review the re-skinned PR #30. Any objection to a visual value is recorded as an owner question, not changed silently.
