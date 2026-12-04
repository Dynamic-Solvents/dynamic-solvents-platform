# Dynamic Solvents staff journey: research and concept

This pass improves the returning staff flow from sign-in through the open operations queue to a reviewed job action. It preserves the existing Dynamic Solvents identity, role gates, database workflow states and server-side command checks.

## Mobbin flow observations

| Reference flow | Screen sequence observed | Pattern applied to Dynamic Solvents |
| --- | --- | --- |
| [HoneyBook — Logging in](https://mobbin.com/flows/2b4a4b45-4a6d-498e-be0f-1ecc2c49f4c4) | 1. Focused sign-in form. 2. Separate six-digit phone-check screen with resend and support recovery affordances. 3–5. Successful arrival in the authenticated home experience and its persistent navigation. | Keep identity work focused. When privileged staff need MFA, show only the challenge or authenticator setup, recovery guidance and the next step. Leave email and factor maintenance under Settings. |
| [Zoho CRM — Workqueue](https://mobbin.com/flows/2d9afba7-69f0-4157-892d-93cf3de859bc) | 1–3. The Workqueue stays in view while the task list, status/date controls, filter affordance and record counts remain visible. 4. The home screen summarizes open tasks and meetings in smaller tables. 5. A selected Leads worklist expands into a denser, paginated table. | Keep the queue in a compact table, put search/status/owner controls above it, show the real result count, and paginate at the API. Keep each row’s next action adjacent to its state. |
| [Snowflake — Resolving a case](https://mobbin.com/flows/d341d10e-c8da-48c7-a17c-ac4f16ba57d5) | 1. A case record keeps context and the resolve action together. 2. A confirmation dialog names the irreversible action while the record remains visible. 3. The closed state and success message make completion visible. | Open dispatch, movement completion and job closure from their record. Put the selected job, current state and related readiness or stop evidence in a keyboard-operable confirmation dialog; show success or a fresh-review conflict result afterward. |

These flows inform interaction order and information hierarchy only. Product terminology, operational status values, organization scope and visual identity remain Dynamic Solvents’ own.

## Returning staff journey and states

1. A signed-out visit to Operations or a direct job link goes to `/login?next=…`. The return value is allowlisted; job links accept only a UUID path. The sign-in screen stays neutral.
2. After authentication, active staff membership is checked. Only an authenticated account with no active staff membership sees access denied. Existing staff roles and their MFA assurance requirements still gate the workspace.
3. Staff who need MFA see an authenticator challenge or setup first. After verification, the page offers the validated return route. Account maintenance remains in Settings.
4. The queue starts with open jobs. Loading, a failed request, a truly empty queue and a search with no results have distinct messages and recovery actions. Status, primary owner and search filters combine with counted server-side pagination.
5. A job link opens organization-scoped details directly. The page shows movement stops, reviewed readiness facts, charges and linked documents. Dispatch, movement completion and closure show a record-specific review before their existing version-checked command runs.
6. A network failure leaves the form/dialog values available for retry. A version conflict fetches the current record, closes the stale review and requires another review before retry. Successful writes refresh the record and announce the result.

## Concept selection

![Operations queue concept](concepts/workspace-queue-concept.png)

![Job detail and review concept](concepts/workspace-job-detail-concept.png)

The selected direction is a compact, table-first queue with a separate job record. Status, owner and next action stay visible at scan speed; movements, readiness, charges, documents and consequential actions sit with the selected job. The generated records are visibly synthetic and are not used by the product or tests.

The rendered desktop queue and dispatch-review captures use one synthetic job and reviewer. They were checked against the concepts for hierarchy and spacing, while Playwright also checked the responsive layout at 720px and 390px, direct job links, keyboard focus, a failed dispatch retry and a version-conflict refresh.

- [Rendered queue check](rendered-checks/operations-queue.png)
- [Rendered dispatch-review check](rendered-checks/job-dispatch-review.png)

On this Windows checkout, the first 12ui installer attempt stalled and the second exited with `spawn EINVAL`; neither produced a usable CLI. No 12ui candidate generation or paid plan was dispatched. Implementation follows the two saved image concepts and Mobbin interaction findings; the generated images are design references, not production data.
