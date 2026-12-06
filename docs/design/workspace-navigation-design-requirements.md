# Role-aware navigation and view coverage

Status: Project-wide design requirement requested by the user. Product UI implementation remains deferred until all required pages and states have been designed, reviewed, and approved.

## Navigation and shared visual rules

Navigation follows the authenticated identity kind and role in `app/workspace/WorkspaceShell.tsx`. Hide destinations the current identity cannot access; do not reuse one person's sidebar as the default for every user. The active destination must remain clear in expanded and collapsed states.

- Put the profile in the sidebar footer once. Do not duplicate it in the top-right header or show the user's email elsewhere on the page.
- Keep the expand/collapse control inside the sidebar header, icon-only, and keyboard accessible with a non-visible accessible name.
- The expanded menu shows labels for the current user's permitted destinations. The collapsed rail shows icons only.
- Use a solid red Sign out action without glow. Its collapsed version is an icon-only red button.
- Rectangular buttons and selected boxes use a soft 6–8px rounded-rectangle treatment, not sharp corners or pill shapes. Compact status chips may retain their distinct shape.
- Main content writing—headings, body copy, record labels, and data values—uses black or near-black for readability. Keep blue for navigation, links, and interactive accents; preserve semantic status colors.

## Current navigation policy to design against

| Identity | Visible workspace destinations | Role-gated destinations |
| --- | --- | --- |
| Staff | Overview, Operational tools, Enquiries, Sources, Fleet visibility, Notifications | External accounts and Director overview for `administrator`, `portal_admin`, and `director_manager`; Careers for `administrator` and `portal_admin` |
| Client | Client portal | None |
| Assignment user | Assignments | None |

Settings and Account security remain in the Account section for each identity. Validate the exact audience and permission for each page against current access rules before drawing that page.

## Page-by-page coverage before implementation

Design and review every visible destination for the specific role that can reach it. Continue through nested routes and views, including all of Settings and Account security. For each page, settle its content hierarchy, visible actions, active navigation, and relevant loading, empty, error, success, and permission states. Review collapsed/expanded navigation and mobile navigation where that view is in scope. Lock each view only after the user approves its image reference. Begin product UI implementation only after every required page and nested settings view has been covered and approved.
