# Dynamic Solvents platform architecture (Tideline rebuild)

Status: **approved** by the owner on 4 December 2026 (AR-01 to AR-08). This document is the contract between design (Claude), the builder (Codex) and review. Design decisions live in `docs/design/tideline/DIRECTION.md` (D-028 to D-034). All **AR-xx** decisions below are approved; changing one needs a new AR entry.

## 1. System map

```
                    ┌─────────────────────── Cloudflare Workers (vinext / Next 16, React 19) ───────────────────────┐
 Public visitors ──►│  Public site  /  /services  /request-a-quote ...   (no login)                                  │
 Staff ───────────►│  Staff portal /operations/*   (Supabase session + staff role + MFA for Admin/Director)         │
 Clients ─────────►│  Client portal /client/*      (Supabase session + client_membership)                           │
 Drivers ─────────►│  Driver view  /driver/[token] (single-movement access token, no account)                       │
                    └──────────────┬───────────────────────────────────────────────┬──────────────────────────────┘
                                   │ RPC / RLS (user JWT)                           │ service role (server only)
                             ┌─────▼──────────────── Supabase (Postgres + Auth + Storage) ──────────────────┐
                             │ Domain tables · RLS · command RPCs · outboxes · audit_events · storage buckets │
                             └─────▲────────────────────────────────────────────────────────────────────────┘
                                   │ claim / finish RPCs
                         Workers: scanners, notification senders, escalation, source reports (scripts/*)
```

Principles:
1. **Writes go through command RPCs**, never direct table writes from the app. Each RPC checks the actor's role, writes `audit_events`, and enqueues outbox rows. That is how "a person decides" and "everything is audited" are enforced in one place.
2. **Reads for staff use RLS** with the user's JWT. **Client reads go only through client-safe projections**: published updates, shared documents and confirmed ETAs. Internal records never reach a client query.
3. **Email and SMS are outbox rows** sent by workers. A sent email is never acknowledgement. Acknowledgement is a portal action recorded by an RPC.
4. **Time is either known or "time unknown"**, never guessed. Storage, demurrage and detention are separate `deadline_clocks`.

## 2. Structural decisions (approved 4 December 2026)

| ID | Problem found | Recommendation | Why |
|---|---|---|---|
| **AR-01** | Two parallel domain models. `shipments` (with work_orders, milestones, shipment_client_access, mark_shipment_ready) and `operations_jobs` (with movements, stops, readiness_facts) both exist. Every current API uses `operations_jobs`. | **One model: `operations_jobs` → `operations_movements` → `operations_stops`.** Freeze `shipments*`, move its useful parts (readiness capabilities, client access) onto jobs, then drop it in a later migration. In the UI a "shipment" is a job, and a movement (M1, M2…) is one truck leg. | The designs already think in jobs and movements (WO-2041 M2). Two models means two sets of rules to keep in sync. **Implementation:** WP-3A (#52) freezes legacy writes; WP-3C (#54) removes the frozen tables behind an atomic empty-table guard. Hosted rollout is tracked separately. |
| **AR-02** | Escalation rule is owner, then backup at +15 min, then duty director at +30, but the worker cycle runs **hourly** (GitHub Actions cron). | Move escalation and notification sending to a **5-minute schedule**: a Cloudflare Workers Cron Trigger or Supabase `pg_cron` calling `escalate_due_critical_alerts` and the outbox claimers. Keep GitHub Actions for heavy scans only. | An hourly job can't keep a 15-minute promise. The director screen's "reaches you at 07:54" must be true. |
| **AR-03** | `client_document_shares` is created twice, by two migrations with different shapes. | Keep the jobs-based shape (job_id, document_id, shared_by, revoked_at). Write one corrective migration and prove a clean `supabase db reset` passes in CI. | A fresh environment would otherwise fail, and the client "Shared documents" screen depends on it. |
| **AR-04** | Three driver token systems: driver_assignment_tokens, driver_access_tokens and movement_access (the API uses movement_access). | **Keep `movement_access` only.** Drop the other two after confirming nothing reads them. | One link per movement is the driver design, so one token system is needed. **Implemented:** WP-3B (#53) removes both legacy token tables; `movement_access` remains. |
| **AR-05** | Role names differ across the database, `lib/operations/types.ts` and `staff-access.ts`. | Apply D-034: `admin`, `director`, `ops_controller`, `staff`, `driver`, plus client `client_admin` and `client_viewer`. One TypeScript source of truth is generated from the enum. Migration: map administrator and portal_admin to admin, coordinator and staff to staff; remove finance_read_only from all RLS arrays. | Fixes audit V01 and finding A05 (enquiry reads open to driver and finance). |
| **AR-06** | Two styling systems: `app/globals.css` (Tailwind import plus 9 variables) and the unmerged `ds/slice-1/2` branches with an older "Studio" look. | Build a **fresh `app/ds/` on main from the Tideline tokens** (DIRECTION.md), reusing the component list and structure from the ds branches but not their colours. Retire the ds branches once replaced. | The ds branches have diverged from main (about 1,400 files) and carry superseded decisions. |
| **AR-07** | Shipment status names differ between types.ts and the database. | The database enum is the truth (`collected_gate_confirmed`, `delivered_returned`, `cancelled`). Generate the TypeScript types from it. | Same as AR-05. |
| **AR-08** | `client_requests` stores the request as free text only, so staff re-key every client request. | Add structured fields that match the public quote form (service, origin, destination, cargo, container count and size, ready date, deadline with "time unknown" allowed), keeping free text as notes. Staff convert a request into a job through one command RPC. | The client Request screen and the staff Intake screen then share one shape, and nothing is retyped. |

## 3. Route and screen map

Design boards are on the canvas (https://claude.ai/artifact/PXV2JRfMeKBVc1FUHyn5if). "Exists" describes today's code.

### Public site (no login)
| Route | Board | Exists | Build notes |
|---|---|---|---|
| `/` | CHome | styled (old look) | C+B home: hero bento, photo band HOME-04, photo strip HOME-05 to 12 |
| `/services` | CServices | styled | Template for the other content pages |
| `/request-a-quote`, `/contact` | CQuote | styled form | Keep `app/enquiry-form.tsx` logic; restyle only. Add field-level errors (A16). |
| `/industries`, `/safety-compliance`, `/about`, `/company-profile`, `/faqs`, `/resources`, `/legal/*` | CServices template | styled | Same template, same wording (D-028: wording unchanged) |
| `/careers`, `/careers/[id]` | CServices template | styled | Restyle only |
| `/staff-login`, `/login`, `/login/mfa` | CAccount | minimal | Sign in, MFA, invite and recovery states |

### Staff portal `/operations/*`
| Route | Board | Data (main reads / commands) | Roles |
|---|---|---|---|
| `/operations` (Today) | PortalBC | alerts, deadline_clocks, operations_jobs and movements, intake queue | all staff |
| `/operations/intake` | PortalIntake, CReview | source_documents (scan_status), parser suggestions; `verify_operations_document`, `link_operations_document` | staff and above |
| `/operations/jobs`, `/operations/jobs/[id]` | PortalShipments, CShipment | operations_jobs, movements, readiness_facts; `command_operations_job`, `record_operations_readiness` | staff and above; sign off ready = admin, ops_controller |
| `/operations/deadlines` | CDeadlines | deadline_clocks (by kind) | all staff |
| `/operations/dispatch` | PortalDispatch | movements, fleet_vehicles, fleet_latest_observations, driver_absences; `command_operations_movement`, `issue_movement_access` | staff and above |
| `/operations/enquiries` | PortalEnquiries | enquiries plus both outboxes. **Proposed new fields:** owner, backup, stage, first_reply_due_at | staff and above (not driver: A05) |
| `/operations/director` | PortalDirector | alerts by escalation level, owner/backup load, counts | director, admin |
| `/operations/people` | PortalPeople | organization_memberships, staff_invitations, audit_events; `grant_staff_membership`, `manage_staff_membership` | admin |
| `/operations/clients` | (PortalPeople pattern) | client_organizations, client_invitations; `command_client_publication` | admin, ops_controller |
| `/operations/careers`, `/sources`, `/notifications`, `/fleet` | existing panels, restyled | as today | as today |

### Client portal `/portal/*`
| Route | Board | Data |
|---|---|---|
| `/portal` | ClientHome | client-safe job projection, client_requests, client_job_updates |
| `/portal/request` | ClientRequest | `client_requests` (**AR-08:** add structured fields matching the quote form instead of free text only) |
| `/portal/shipments/[id]` | ClientShipment | client_job_updates (ETA only after a named staff member confirms it), client_document_shares (not revoked) |
| `/portal/team` | ClientTeam | client_memberships, client_invitations (client_admin only) |

### Driver `/driver/[token]` (new page; the API already exists)
| Route | Board | Data |
|---|---|---|
| `/driver/[token]` | DriverJob | `redeem_movement_access` → `read_driver_task`; `submit_driver_report` (arrived, collected, delivered, problem); proof of delivery upload → `scan-driver-evidence` worker |

Offline proof of delivery is stored on the phone and sent when signal returns. Uploads are never treated as delivered until the scan is clean and staff accept them.

## 4. Invariants (tests must prove each one)

1. Every open item has an owner and a backup. Unowned items appear in the director's "No owner" column and do not escalate.
2. Escalation: owner at 0, backup at +15 min, duty director at +30, until acknowledged in the portal. Email delivery never stops the clock.
3. A movement cannot reach `driver_dispatched` until its readiness facts are met. Only admin or ops_controller can sign off "ready".
4. Parser output is a suggestion. A document counts as evidence only after a person verifies it **and** the virus scan is clean.
5. A deadline without a confirmed hour is stored and shown as "time unknown", never defaulted to a time.
6. Clients see only their own organisation's projected data. ETAs show only with a named confirmer.
7. Every command RPC writes `audit_events`.
8. Every web enquiry is stored before any email is attempted, and failed emails stay visible until a person resolves them.

## 5. Frontend structure

```
app/ds/            tokens.css (Tideline), components: Button, Pill, StatusPill, Block, NavStrip, Timeline/Lanes,
                   RankedList, DetailPanel, Checklist, Field, DataTable, StateBlock, Toast
app/(public)/      marketing pages, one Page template + Hero, PhotoBand, PhotoStrip, Bento
app/operations/    shell (sidebar + navy strip) + one route per screen; server components fetch, client islands select
app/client/        client shell + 4 routes
app/driver/[token] mobile-first, offline-capable proof of delivery
lib/domain/        generated enums/types from the DB + pure rules (deadlines, escalation, readiness) with unit tests
```

- Shared pattern: every work screen = **NavStrip (counts) + Lanes (B) + RankedList + DetailPanel (C)**. Build it once and configure it per screen.
- Motion: CSS only (wipe, rise, lift, slow zoom), and `prefers-reduced-motion` removes all of it.
- Images: `public/media/v2/*` AVIF/WebP from the image plan, through `<picture>` with explicit sizes.

## 6. Build order (work packages; details in BUILD-HARNESS.md)

1. **WP-0 Foundations:** AR-03 migration fix plus a clean reset in CI, generated types (AR-05, AR-07), and the `app/ds` tokens and components.
2. **WP-1 Public site restyle** (frontend only, no data changes).
3. **WP-2 Roles migration** (AR-05) plus the People & access screen.
4. **WP-3 Model consolidation** (AR-01, AR-04): read paths first, then drop the frozen tables.
5. **WP-4 Staff portal shell** plus Today, Intake, Jobs and Deadlines. **Implementation:** the opt-in `/staff/*` rollout preserves the existing `/operations/*` routes. The four screens read scoped views with the staff JWT; existing audited commands handle acknowledgement, document verification, and draft-to-planned job transitions. Enable `STAFF_WORKSPACE_ENABLED=1` only where the WP-4 database migration is installed.
6. **WP-5 Dispatch** plus the driver page. **Implementation:** the guarded dispatch command records refusals before the server reports an error and rechecks clean readiness evidence. Opt in with `DISPATCH_WORKSPACE_ENABLED=1` and `DRIVER_WORKSPACE_ENABLED=1` in a compatible environment. The offline driver shell caches no API responses or credentials; proof remains locally queued for the original movement access until the server acknowledges its ID.
7. **WP-6 Enquiries** (new owner and stage fields) plus the 5-minute scheduler (AR-02). **Implementation:** one Cloudflare scheduled handler runs the enquiry ladder and leased outboxes. It remains disabled unless the Worker flag and operator routing are explicitly enabled and the old public-enquiry pg_cron job is paused. Legacy public enquiries stay unassigned until a human assigns both roles; historical tenant binding requires an audited operator confirmation. First reply, not provider acceptance, stops escalation. Existing unrelated scanner/operations jobs are unchanged.
8. **WP-7 Director view.** **Implementation:** the opt-in `/staff/director` board uses the approved Admin/Director read scope plus MFA. Only a Director can reassign; operational alerts use the owners of their linked job. Enquiry ownership changes never reset the scheduler's timestamps or recorded escalation level. Set `DIRECTOR_WORKSPACE_ENABLED=1` only after its migration in a compatible environment.
9. **WP-8 Client portal** (AR-08 structured requests).

Each package ships behind a flag, with its invariant tests, and is reviewed against its board before merge.

**AR-08 implementation:** WP-8 adds typed client requests, a transactional audited submission, tenant-bound projections and named ETA confirmation. Staging and production acceptance remain separate.

**Hosted release backlog:** Before applying WP-3C to production, prove the WP-3A freeze was applied and watch for zero legacy shipment writes after rollout. Reconcile actual migration history first, rehearse on isolated staging, and verify a recoverable backup. This observation does not gate development or CI; the migration must still refuse a nonempty legacy table.
