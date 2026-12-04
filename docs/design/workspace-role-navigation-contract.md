# Workspace role and navigation contract

Status: implementation contract. Route checks, APIs, and database policies remain authoritative; hiding a link or action never replaces authorization.

## Shared shell

- Expanded desktop sidebar: 220 px. Collapsed rail: 64 px. Mobile drawer: `min(288px, 84vw)`.
- Remove the standalone `WORKSPACE` label under the logo. Keep the collapse/expand control inside the sidebar header.
- Desktop navigation rows: 42 px; mobile targets: at least 44 px; icons: 18 px.
- Show profile only in the sidebar. Use compact, left-aligned flat red Sign out at 116 × 38 px on desktop; 44 px high on mobile; 44 × 44 px icon-only in the collapsed rail.
- Preserve the Dynamic Solvents navy/blue identity, black main writing, role labels, and softly rounded rectangular buttons/cards.

## Navigation by identity and role

| Identity | Always visible | Role-gated links |
| --- | --- | --- |
| Staff | Overview, Operational tools, Enquiries, Sources, Fleet visibility, Notifications; Settings, Account security | External accounts and Director overview only when the server capability allows them. Careers only for Administrator/Portal Administrator. |
| Client | Client portal; Settings, Account security | No staff links or controls. |
| Driver | Assignments; Settings, Account security | Only work covered by the authenticated driver's assignments. |
| Subcontractor | Assignments; Settings, Account security | Only the currently granted movement; expired, revoked, or reassigned grants reveal no other work or reason for revocation. |

Within staff navigation, Operations Controller, Coordinator, legacy Staff, and Director Manager keep the same baseline links only where route access is available. Administrator and Portal Administrator receive the additional links allowed by server policy. The exact capability map must come from the authenticated server identity and be reused by navigation and page controls.

## Action visibility

- Fleet registration, staff/client access administration, Careers administration, and duty scheduling are visible only to the roles allowed by their existing server endpoints. In particular, do not expose Fleet registration to non-administrators or duty-schedule actions to `director_manager` when its endpoint requires Administrator/Portal Administrator.
- Enquiry triage controls appear only for roles permitted to triage. Staff see their assigned-only work and allowed status actions.
- Operations tools show only controls available to the current role. A hidden or disabled action is not an authorization boundary; the server continues to reject unauthorized requests.
- Account maintenance (email/authenticator factors and preferences) stays in Settings or Account security. Sign-in MFA challenge/setup remains a focused authentication step.

## Data boundaries visible in design

- Client screens may show the client's requests, accepted jobs, explicitly published milestones/ETAs, and documents intentionally shared to that client. They never show internal notes, internal charges, driver personal details, or exact GPS.
- Staff review screens keep job instructions, movements, stops, reports, source rows, matching context, and verified facts visibly distinct.
- Driver/subcontractor screens show only their assigned or granted movement and capture forms supported by the existing model. Reported location does not imply work completion.
- No unverified deadline, risk score, availability conflict, lifecycle status, applicant score, or restore action is introduced.
