# Source conflict correction — Director/manager lock

Status: Approved and locked on 2026-09-26 after the user approved the desktop and mobile references. This locks the manager correction form only; saved correction and rejection outcomes, other roles, and recovery states remain separate designs.

## Approved references

- [Desktop](workspace-source-conflict-review-desktop-v1.png)
- [Mobile](workspace-source-conflict-review-mobile-v1.png)

## Locked purpose and hierarchy

Review the current matched source row alongside a new conflicting report row before replacing the match. Keep the report identity and scan/review state visible, explain why the two records conflict, preserve shared identifiers, and compare their raw status, hold, and last-free markers. Keep the original scanned PDF accessible.

The view is for a Director/manager. Its navigation includes External accounts and Director overview and excludes Careers. Administrator and portal administrator may also correct a match, but their navigation variants need separate references. A controller may inspect the conflict but cannot replace the existing match.

The correction reason is required, at least 10 characters, and saved to review history. Keep the correction action disabled until the requirement is met. Rejecting the incoming row is a separate action with its own reason and completion state; it must not be an immediate side effect of the correction form.

## Synthetic example and data limits

All records are synthetic. The example compares `NAVIS_24SEP_2026.pdf` with `NAVIS_25SEP_2026.pdf` for container `DSYN9988776`, terminal `NGQURA`, visit `VIS-SYN-3001`, and job `DS-SYN-2051`. The values differ in raw status (`Yard` / `Departed`), raw hold (`BLOCK RELEASE` / `RELEASED`), and raw last-free marker (`2026-Sep-27` / `--no time`).

These are unverified report markers, not movement facts, work evidence, readiness, or deadlines. The incoming raw status `Departed` has a neutral background; its `Changed` badge communicates the difference without assigning the status extra meaning. A correction replaces the current matched source row only after success. It does not verify movement facts.

The correction must target the current matched row. Where both observation timestamps are known and timezone-qualified, the database rejects replacement if the existing observation is newer. An upload timestamp is not an observation timestamp. A correction screen must fetch the referenced prior row and report directly rather than assume they are in the recent-report response.

## Mobbin-derived interaction rules

- [ChatGPT — Show changes](https://mobbin.com/flows/1d773ee4-a281-4da9-af47-0ec31b715a27): compare changed values in context without implying that a raw status has been verified.
- [Mistral — Restoring a version](https://mobbin.com/flows/cece9907-b624-4889-8622-45ae451b8d30): identify current and incoming records and require an intentional replacement action.
- [ElevenLabs — Review changes](https://mobbin.com/screens/ff16450b-9de9-4c60-8738-770be8df0a5c): keep a required review reason attached to a consequential update.
- [Semrush — Original and new content](https://mobbin.com/screens/ed82aafc-c4dc-442d-87fc-359f7347f940) and [Figma — Compare changes](https://mobbin.com/screens/ebb90bf9-735a-4f5f-968a-8152ff58dde8): keep current and incoming values aligned for comparison.

Dynamic Solvents terminology, data rules, permissions, and visual identity take precedence.

## Strict visual rule

Match the approved images' Director/manager sidebar destinations, Sources active state, no top-right profile, pale canvas, navy text, cobalt actions, soft rectangular corners, responsive side-by-side-to-stacked comparison, explicit correction reason, and disabled correction action until valid text is entered. Keep `Departed` neutral with its `Changed` badge. Do not make raw values look verified. Any materially different role, state, or viewport needs its own approved reference before implementation.

Product UI implementation remains deferred until every required page and state has been approved.
