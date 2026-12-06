# Remaining workspace screen drafts

Status: Implementation in progress. Existing approved images and drafts are visual guidance only; no new images are being generated and image review is not an implementation gate. This inventory records reference coverage for the workspace and authenticated flows.

Use the [workspace design review gallery](workspace-review-pack/index.html) when existing composition guidance is useful. The shared shell dimensions and role visibility are defined in [workspace-role-navigation-contract.md](workspace-role-navigation-contract.md), and motion behavior is in [workspace-motion-spec.md](workspace-motion-spec.md). The references do not override the product's validated behavior, role permissions, or responsive requirements.

## Shared shell references for this review

| State | Desktop | Mobile |
| --- | --- | --- |
| Expanded sidebar | [Draft v2](concepts/workspace-shell-expanded-desktop-draft-v2.png) | Uses the mobile page shell with the drawer closed |
| Collapsed navigation | [Draft v2](concepts/workspace-shell-collapsed-desktop-draft-v2.png) | Not applicable |
| Open navigation drawer | Not applicable | [Draft v2](concepts/workspace-navigation-mobile-open-draft-v2.png) |

These image compositions are drafts; apply the exact numeric dimensions in the shared shell contract during review.

Use synthetic records in the local review workspace. The public marketing website and public careers/application flow are outside this workspace pass. Product UI implementation is in progress; publishing remains separate.

## Sources — Operations Controller and managers

| Screen/state | Desktop | Mobile |
| --- | --- | --- |
| Matching context added — current draft | Draft exists | Draft exists |
| Controller source-review visibility and restricted actions | [Draft](concepts/workspace-source-controller-actions-desktop-draft-v1.png) | [Draft](concepts/workspace-source-controller-actions-mobile-draft-v1.png) |
| Verify movement fact — evidence entry and review | [Draft v2](concepts/workspace-source-verify-fact-desktop-draft-v2.png) | [Draft v1](concepts/workspace-source-verify-fact-mobile-draft-v1.png) |
| Movement fact saved outcome | [Draft v2](concepts/workspace-source-fact-saved-desktop-draft-v2.png) | [Draft v2](concepts/workspace-source-fact-saved-mobile-draft-v2.png) |
| Manager fact revocation — reason/review and saved outcome | [Review form](concepts/workspace-source-revoke-fact-desktop-draft-v1.png), [saved outcome](concepts/workspace-source-revoke-fact-saved-desktop-draft-v1.png) | [Review form](concepts/workspace-source-revoke-fact-mobile-draft-v1.png), [saved outcome](concepts/workspace-source-revoke-fact-saved-mobile-draft-v1.png) |
| Revised source report — superseded row and fresh review | [Draft v1](concepts/workspace-source-revised-report-desktop-draft-v1.png) | [Draft v2](concepts/workspace-source-revised-report-mobile-draft-v2.png) |
| Upload source PDF form | [Draft](concepts/workspace-source-upload-desktop-draft-v1.png) | [Draft](concepts/workspace-source-upload-mobile-draft-v1.png) |
| Report queued — awaiting security scan | [Draft](concepts/workspace-source-queued-desktop-draft-v1.png) | [Draft](concepts/workspace-source-queued-mobile-draft-v1.png) |
| Clean scan and complete extraction results | [Draft](concepts/workspace-source-scan-results-desktop-draft-v1.png) | [Draft](concepts/workspace-source-scan-results-mobile-draft-v1.png) |
| Upload network failure — preserve fields and retry | [Draft](concepts/workspace-source-upload-retry-desktop-draft-v1.png) | [Draft](concepts/workspace-source-upload-retry-mobile-draft-v1.png) |
| Security scan rejected | [Draft](concepts/workspace-source-scan-rejected-desktop-draft-v1.png) | [Draft](concepts/workspace-source-scan-rejected-mobile-draft-v1.png) |
| Unsupported report format — manual fact evidence | [Draft](concepts/workspace-source-invalid-format-desktop-draft-v1.png) | [Draft](concepts/workspace-source-invalid-format-mobile-draft-v1.png) |
| Incomplete extraction — partial rows and manual evidence | [Draft](concepts/workspace-source-incomplete-extraction-desktop-draft-v1.png) | [Draft](concepts/workspace-source-incomplete-extraction-mobile-draft-v1.png) |
| Refresh failure from stale/version-conflict recovery | [Draft](concepts/workspace-source-refresh-failed-desktop-draft-v1.png) | [Draft](concepts/workspace-source-refresh-failed-mobile-draft-v1.png) |
| Director/manager source navigation and permitted actions | Not drafted | Not drafted |

## Operations queue and tools

| Screen/state | Desktop | Mobile |
| --- | --- | --- |
| Operations queue on mobile | Locked desktop exists | [Draft](concepts/workspace-queue-mobile-draft-v1.png) |
| Queue search and result state | [Draft](concepts/workspace-queue-filtered-search-desktop-draft-v1.png) | [Draft v2](concepts/workspace-queue-filtered-search-mobile-draft-v2.png) |
| Status and owner filter selection/results | [Draft v3](concepts/workspace-queue-filter-desktop-draft-v3.png) | [Draft v2](concepts/workspace-queue-filter-mobile-draft-v2.png) |
| Empty open queue | [Draft](concepts/workspace-queue-empty-desktop-draft-v1.png) | [Draft](concepts/workspace-queue-empty-mobile-draft-v1.png) |
| Search with no matching jobs | [Draft](concepts/workspace-queue-no-search-desktop-draft-v1.png) | [Draft](concepts/workspace-queue-no-search-mobile-draft-v1.png) |
| Queue loading | [Draft](concepts/workspace-queue-loading-desktop-draft-v1.png) | [Draft](concepts/workspace-queue-loading-mobile-draft-v1.png) |
| Queue load failure and retry | [Draft](concepts/workspace-queue-error-desktop-draft-v1.png) | [Draft](concepts/workspace-queue-error-mobile-draft-v1.png) |
| Queue row/action menu and next-action review | Not drafted | Not drafted |
| Movement assignment form | [Draft v2](concepts/workspace-movement-assignment-desktop-draft-v2.png) | [Draft v2](concepts/workspace-movement-assignment-mobile-draft-v2.png) |
| Subcontractor assignment variant | [Draft](concepts/workspace-subcontractor-assignment-desktop-draft-v1.png) | [Draft v2](concepts/workspace-subcontractor-assignment-mobile-draft-v2.png) |
| Assignment blocked by recorded driver leave | [Draft](concepts/workspace-driver-availability-conflict-desktop-draft-v1.png) | [Draft](concepts/workspace-driver-availability-conflict-mobile-draft-v1.png) |
| Assignment saved and scoped task link | [Draft v2](concepts/workspace-movement-assignment-saved-desktop-draft-v2.png) | [Draft v2](concepts/workspace-movement-assignment-saved-mobile-draft-v2.png) |
| Subcontractor assignment saved | [Draft](concepts/workspace-subcontractor-assignment-saved-desktop-draft-v1.png) | [Draft v2](concepts/workspace-subcontractor-assignment-saved-mobile-draft-v2.png) |
| Current and previous movement-access history | [Draft](concepts/workspace-movement-access-history-desktop-draft-v1.png) | [Draft](concepts/workspace-movement-access-history-mobile-draft-v1.png) |
| Revoke movement access review | [Draft](concepts/workspace-movement-access-revoke-review-desktop-draft-v1.png) | [Draft](concepts/workspace-movement-access-revoke-review-mobile-draft-v1.png) |
| Movement access revoked outcome | [Draft](concepts/workspace-movement-access-revoked-desktop-draft-v1.png) | [Draft](concepts/workspace-movement-access-revoked-mobile-draft-v1.png) |
| Driver leave and availability form/history | [Draft](concepts/workspace-driver-leave-desktop-draft-v1.png) | [Draft](concepts/workspace-driver-leave-mobile-draft-v1.png) |
| Driver report review and stop-completion review/outcome | [Approved](approved/workspace-report-review-desktop-v1.png), [stop review](approved/workspace-stop-completion-review-desktop-v1.png), [pickup complete](approved/workspace-pickup-completed-desktop-v1.png) | [Approved](approved/workspace-report-review-mobile-v1.png), [stop review](approved/workspace-stop-completion-review-mobile-v1.png), [pickup complete](approved/workspace-pickup-completed-mobile-v1.png) |
| Private source documents: upload and mixed scan/review list | [Draft](concepts/workspace-private-documents-desktop-draft-v1.png) | [Draft](concepts/workspace-private-documents-mobile-draft-v1.png) |
| Private document queued after upload | [Draft](concepts/workspace-private-documents-queued-desktop-draft-v1.png) | [Draft](concepts/workspace-private-documents-queued-mobile-draft-v1.png) |
| Security scan rejected | [Draft](concepts/workspace-private-documents-rejected-desktop-draft-v1.png) | [Draft](concepts/workspace-private-documents-rejected-mobile-draft-v1.png) |
| Staff verification saved | [Draft](concepts/workspace-private-documents-verified-desktop-draft-v1.png) | [Draft](concepts/workspace-private-documents-verified-mobile-draft-v1.png) |
| Upload network failure and retry with selected file retained | [Draft](concepts/workspace-private-documents-retry-desktop-draft-v1.png) | [Draft](concepts/workspace-private-documents-retry-mobile-draft-v1.png) |
| Administrator / Portal Administrator client organisations and member roster | [Draft v2](concepts/workspace-client-access-admin-desktop-draft-v2.png) | [Draft v2](concepts/workspace-client-access-admin-mobile-draft-v2.png) |
| Client invitation sent outcome | [Draft v2](concepts/workspace-client-invitation-saved-desktop-draft-v2.png) | [Draft v2](concepts/workspace-client-invitation-saved-mobile-draft-v2.png) |
| Create client organisation form and empty-member outcome | [Form](concepts/workspace-client-organisation-create-desktop-draft-v1.png), [outcome](concepts/workspace-client-organisation-created-desktop-draft-v1.png) | [Form](concepts/workspace-client-organisation-create-mobile-draft-v1.png), [outcome](concepts/workspace-client-organisation-created-mobile-draft-v1.png) |
| Active client-member revoke review and saved outcome | [Review v2](concepts/workspace-client-access-revoke-review-desktop-draft-v2.png), [saved](concepts/workspace-client-access-revoked-desktop-draft-v1.png) | [Review v2](concepts/workspace-client-access-revoke-review-mobile-draft-v2.png), [saved](concepts/workspace-client-access-revoked-mobile-draft-v1.png) |
| Link a submitted client request to an accepted job — form, review and linked outcome | [Form](concepts/workspace-client-request-link-form-desktop-draft-v1.png), [review](concepts/workspace-client-request-link-review-desktop-draft-v1.png), [linked](concepts/workspace-client-request-linked-desktop-draft-v1.png) | [Form](concepts/workspace-client-request-link-form-mobile-draft-v1.png), [review](concepts/workspace-client-request-link-review-mobile-draft-v1.png), [linked](concepts/workspace-client-request-linked-mobile-draft-v1.png) |
| Publish client milestone — no ETA, confirmed-ETA variant, review and outcome | [No ETA](concepts/workspace-client-milestone-desktop-draft-v1.png), [confirmed ETA](concepts/workspace-client-milestone-confirmed-eta-desktop-draft-v1.png), [review](concepts/workspace-client-milestone-review-desktop-draft-v1.png), [published](concepts/workspace-client-update-published-desktop-draft-v1.png) | [No ETA](concepts/workspace-client-milestone-mobile-draft-v1.png), [confirmed ETA](concepts/workspace-client-milestone-confirmed-eta-mobile-draft-v1.png), [review](concepts/workspace-client-milestone-review-mobile-draft-v1.png), [published](concepts/workspace-client-update-published-mobile-draft-v1.png) |
| Share a verified document — active list, share form, review, saved outcome, revoke review and revoked outcome | [List](concepts/workspace-client-shared-documents-desktop-draft-v1.png), [form](concepts/workspace-client-share-document-desktop-draft-v1.png), [review](concepts/workspace-client-share-review-desktop-draft-v1.png), [saved](concepts/workspace-client-share-saved-desktop-draft-v1.png), [revoke review](concepts/workspace-client-share-revoke-review-desktop-draft-v1.png), [revoked](concepts/workspace-client-share-revoked-desktop-draft-v1.png) | [List](concepts/workspace-client-shared-documents-mobile-draft-v1.png), [form](concepts/workspace-client-share-document-mobile-draft-v1.png), [review](concepts/workspace-client-share-review-mobile-draft-v1.png), [saved](concepts/workspace-client-share-saved-mobile-draft-v1.png), [revoke review](concepts/workspace-client-share-revoke-review-mobile-draft-v1.png), [revoked](concepts/workspace-client-share-revoked-mobile-draft-v1.png) |
| Client access admin denied / MFA / empty / loading / failure states | Not drafted | Not drafted |
| Administrator/Portal Administrator Staff Access — roster, invite, role change, revoke, MFA gate and last-administrator safeguard | [Roster](concepts/workspace-staff-access-list-desktop-draft-v1.png), [invite](concepts/workspace-staff-invite-desktop-draft-v1.png), [invite queued](concepts/workspace-staff-invitation-queued-desktop-draft-v1.png), [role review](concepts/workspace-staff-role-review-desktop-draft-v1.png), [role saved](concepts/workspace-staff-role-updated-desktop-draft-v1.png), [revoke review](concepts/workspace-staff-revoke-review-desktop-draft-v1.png), [revoked](concepts/workspace-staff-revoked-desktop-draft-v1.png), [MFA gate](concepts/workspace-staff-mfa-required-desktop-draft-v1.png), [last-admin safeguard](concepts/workspace-staff-last-admin-desktop-draft-v1.png) | [Roster](concepts/workspace-staff-access-list-mobile-draft-v1.png), [invite](concepts/workspace-staff-invite-mobile-draft-v1.png), [invite queued](concepts/workspace-staff-invitation-queued-mobile-draft-v1.png), [role review](concepts/workspace-staff-role-review-mobile-draft-v1.png), [role saved](concepts/workspace-staff-role-updated-mobile-draft-v1.png), [revoke review](concepts/workspace-staff-revoke-review-mobile-draft-v1.png), [revoked](concepts/workspace-staff-revoked-mobile-draft-v1.png), [MFA gate](concepts/workspace-staff-mfa-required-mobile-draft-v1.png), [last-admin safeguard](concepts/workspace-staff-last-admin-mobile-draft-v1.png) |
| Staff Access empty/loading/load-error and command network-retry states | Not drafted | Not drafted |
| Tool-section empty, loading, permission and failure states | Not drafted | Not drafted |

## Enquiries

| Screen/state | Desktop | Mobile |
| --- | --- | --- |
| Administrator triage status outcomes — representative saved Awaiting customer and closed/Resolved states | [Awaiting customer](concepts/workspace-enquiry-status-saved-desktop-draft-v1.png), [closed/Resolved](concepts/workspace-enquiry-closed-desktop-draft-v1.png) | [Awaiting customer](concepts/workspace-enquiry-status-saved-mobile-draft-v1.png), [closed/Resolved](concepts/workspace-enquiry-closed-mobile-draft-v1.png) |
| Triage settings and saved summary | [Form](concepts/workspace-enquiry-triage-settings-desktop-draft-v1.png), [saved](concepts/workspace-enquiry-triage-saved-desktop-draft-v1.png) | [Form](concepts/workspace-enquiry-triage-settings-mobile-draft-v1.png), [saved](concepts/workspace-enquiry-triage-saved-mobile-draft-v1.png) |
| Convert enquiry to draft job — form, explicit review, and linked result | [Form](concepts/workspace-enquiry-convert-form-desktop-draft-v1.png), [review](concepts/workspace-enquiry-convert-review-desktop-draft-v1.png), [created](concepts/workspace-enquiry-converted-desktop-draft-v1.png) | [Form](concepts/workspace-enquiry-convert-form-mobile-draft-v1.png), [review](concepts/workspace-enquiry-convert-review-mobile-draft-v1.png), [created](concepts/workspace-enquiry-converted-mobile-draft-v1.png) |
| Admin/staff empty, loading and error states | Not drafted | Not drafted |
| Assignment network retry and version-conflict recovery | Not drafted | Not drafted |
| Staff status update saved outcome | [Draft](concepts/workspace-enquiry-status-saved-desktop-draft-v1.png) | [Draft](concepts/workspace-enquiry-status-saved-mobile-draft-v1.png) |
| Triage settings load, validation, network failure and conflict recovery | Not drafted | Not drafted |

## Fleet, notifications, director and external accounts

| Screen/state | Desktop | Mobile |
| --- | --- | --- |
| Fleet list and selected vehicle detail — tracker disabled, no position available | [Draft](concepts/workspace-fleet-overview-desktop-draft-v1.png) | [Draft](concepts/workspace-fleet-overview-mobile-draft-v1.png) |
| Administrator vehicle registration form and saved/error outcomes | Not drafted | Not drafted |
| Vehicle availability and assignment conflict | Not drafted — no verified availability field or conflict rule in the current fleet contract | Not drafted — no verified availability field or conflict rule in the current fleet contract |
| Stale/unavailable location | [Unavailable state draft](concepts/workspace-fleet-overview-desktop-draft-v1.png); stale state not drafted while Ezitrack remains disabled | [Unavailable state draft](concepts/workspace-fleet-overview-mobile-draft-v1.png); stale state not drafted while Ezitrack remains disabled |
| Notification alert review and acknowledgement outcome | [Open alert v2](concepts/workspace-notification-alert-open-desktop-draft-v2.png), [acknowledged](concepts/workspace-notification-alert-acknowledged-desktop-draft-v1.png) | [Open alert](concepts/workspace-notification-alert-open-mobile-draft-v1.png), [acknowledged](concepts/workspace-notification-alert-acknowledged-mobile-draft-v1.png) |
| Delivery failures and escalation gaps | [Draft](concepts/workspace-notification-delivery-escalation-desktop-draft-v1.png) | [Draft](concepts/workspace-notification-delivery-escalation-mobile-draft-v1.png) |
| Duty roster and Administrator/Portal Administrator schedule forms | [Draft](concepts/workspace-notification-duty-roster-desktop-draft-v1.png) | [Draft](concepts/workspace-notification-duty-roster-mobile-draft-v1.png) |
| Notification empty and load-error/retry | [Empty](concepts/workspace-notification-empty-desktop-draft-v1.png), [error](concepts/workspace-notification-error-desktop-draft-v1.png) | [Empty](concepts/workspace-notification-empty-mobile-draft-v1.png), [error](concepts/workspace-notification-error-mobile-draft-v1.png) |
| Notification loading, acknowledgement conflict/network, schedule validation/save/network and permission-denied states | Not drafted | Not drafted |
| Director overview — workload, capacity, leave, subcontracted work, evidence gaps and reporting limits | [Draft](concepts/workspace-director-overview-desktop-draft-v1.png) | [Draft](concepts/workspace-director-overview-mobile-draft-v1.png) |
| Director access denied, loading/error, empty sections and partial-data limit states | Not drafted | Not drafted |
| Administrator-only actions and access | Not drafted | Not drafted |
| External accounts manager, Driver/Subcontractor invite and queued result | [Manager list](concepts/workspace-external-accounts-desktop-draft-v1.png), [queued invite v2](concepts/workspace-external-invitation-queued-desktop-draft-v2.png) | [Manager list v2](concepts/workspace-external-accounts-mobile-draft-v2.png), [queued invite v2](concepts/workspace-external-invitation-queued-mobile-draft-v2.png) |
| Link one movement, fixed expiry, review and saved outcome | [Review](concepts/workspace-external-link-review-desktop-draft-v1.png), [saved](concepts/workspace-external-link-saved-desktop-draft-v1.png) | [Review](concepts/workspace-external-link-review-mobile-draft-v1.png), [saved](concepts/workspace-external-link-saved-mobile-draft-v1.png) |
| Account revoke review and outcome; linked grants become unavailable | [Review v2](concepts/workspace-external-revoke-review-desktop-draft-v2.png), [saved v2](concepts/workspace-external-revoked-desktop-draft-v2.png) | [Review](concepts/workspace-external-revoke-review-mobile-draft-v1.png), [saved](concepts/workspace-external-revoked-mobile-draft-v1.png) |
| External accounts empty/loading/error, permission, validation and network/conflict recovery | Not drafted | Not drafted |

## Careers administration

| Screen/state | Desktop | Mobile |
| --- | --- | --- |
| Vacancy list and create/edit form | Not drafted | Not drafted |
| Vacancy preview and publish confirmation | Not drafted | Not drafted |
| Close/archive and restore outcomes | Not drafted | Not drafted |
| Private applicant review and decision states | Not drafted | Not drafted |

## Driver and subcontractor workspaces

| Screen/state | Desktop | Mobile |
| --- | --- | --- |
| Driver assigned-work list and no current assignments | [List](concepts/workspace-driver-assignment-list-desktop-draft-v1.png), [empty](concepts/workspace-driver-assignment-empty-desktop-draft-v1.png) | [List](concepts/workspace-driver-assignment-list-mobile-draft-v1.png), [empty](concepts/workspace-driver-assignment-empty-mobile-draft-v1.png) |
| Movement detail, ordered stops and acknowledgement | [Draft](concepts/workspace-driver-movement-detail-desktop-draft-v1.png) | [Draft](concepts/workspace-driver-movement-detail-mobile-draft-v1.png) |
| Arrival, cargo collection and completion evidence forms | [Arrival](concepts/workspace-driver-arrival-report-desktop-draft-v1.png), [cargo](concepts/workspace-driver-cargo-collected-desktop-draft-v1.png), [completion](concepts/workspace-driver-completion-proof-desktop-draft-v1.png) | [Arrival](concepts/workspace-driver-arrival-report-mobile-draft-v1.png), [cargo](concepts/workspace-driver-cargo-collected-mobile-draft-v1.png), [completion](concepts/workspace-driver-completion-proof-mobile-draft-v1.png) |
| Reefer check and problem report | [Reefer](concepts/workspace-driver-reefer-check-desktop-draft-v1.png), [problem](concepts/workspace-driver-problem-report-desktop-draft-v1.png) | [Reefer](concepts/workspace-driver-reefer-check-mobile-draft-v1.png), [problem](concepts/workspace-driver-problem-report-mobile-draft-v1.png) |
| Offline pending reports and successful sync receipt vs staff review | [Offline](concepts/workspace-driver-offline-pending-desktop-draft-v1.png), [received/review states v2](concepts/workspace-driver-report-sync-status-desktop-draft-v2.png) | [Offline](concepts/workspace-driver-offline-pending-mobile-draft-v1.png), [received/review states v2](concepts/workspace-driver-report-sync-status-mobile-draft-v2.png) |
| Sync retry failure | Not drafted | [Draft](concepts/workspace-driver-sync-retry-failed-mobile-draft-v1.png) |
| Subcontractor scoped link and assigned movement | Uses the movement-detail PWA draft; identity-specific entry still open | Uses the movement-detail PWA draft; identity-specific entry still open |
| Subcontractor link expired/revoked/reassigned | Not drafted | [Generic unavailable state](concepts/workspace-subcontractor-link-unavailable-mobile-draft-v1.png) |
| Driver/subcontractor load, validation, local-save, permission, expiry, sign-out and recovery states | Not drafted | Not drafted |

See [driver and subcontractor draft notes](concepts/workspace-driver-assignment-draft-notes.md) for verified limits, Mobbin references, and remaining state gaps.

## Client workspace

| Screen/state | Desktop | Mobile |
| --- | --- | --- |
| Client home — request list and accepted work | [Draft v1](concepts/workspace-client-home-desktop-draft-v1.png) | [Draft v1](concepts/workspace-client-home-mobile-draft-v1.png) |
| New request form and submitted outcome | [Form](concepts/workspace-client-request-form-desktop-draft-v1.png), [submitted](concepts/workspace-client-request-submitted-desktop-draft-v1.png) | [Form](concepts/workspace-client-request-form-mobile-draft-v1.png), [submitted](concepts/workspace-client-request-submitted-mobile-draft-v1.png) |
| Request states — under review, accepted/linked and declined | [Under review](concepts/workspace-client-request-under-review-desktop-draft-v1.png), [accepted](concepts/workspace-client-request-accepted-desktop-draft-v1.png), [declined](concepts/workspace-client-request-declined-desktop-draft-v1.png) | [Under review](concepts/workspace-client-request-under-review-mobile-draft-v1.png), [accepted](concepts/workspace-client-request-accepted-mobile-draft-v1.png), [declined](concepts/workspace-client-request-declined-mobile-draft-v1.png) |
| Request clarification | No draft — current request model has no clarification status, message or reply field | No draft — current request model has no clarification status, message or reply field |
| Accepted job detail — public update/confirmed ETA and shared file | [Draft v1](concepts/workspace-client-job-detail-desktop-draft-v1.png) | [Draft v1](concepts/workspace-client-job-detail-mobile-draft-v1.png) |
| Client empty, loading, failure/retry, and no-milestone/no-document states | Not drafted | Not drafted |

## Settings and account security

| Screen/state | Desktop | Mobile |
| --- | --- | --- |
| Staff profile/personal information — Operations Controller | [Draft](concepts/workspace-settings-staff-profile-desktop-draft-v1.png) | [Draft](concepts/workspace-settings-staff-profile-mobile-draft-v1.png) |
| Client profile/personal information | [Draft](concepts/workspace-settings-client-profile-desktop-draft-v1.png) | [Draft](concepts/workspace-settings-client-profile-mobile-draft-v1.png) |
| Driver profile/personal information | [Draft](concepts/workspace-settings-driver-profile-desktop-draft-v1.png) | [Draft](concepts/workspace-settings-driver-profile-mobile-draft-v1.png) |
| Workspace access | Included in each profile draft; further variants open | Included in each profile draft; further variants open |
| Preferences and persisted sidebar state | Not drafted | Not drafted |
| Security tabs and nested settings per identity | Not drafted | Not drafted |
| Save, validation, permission and load-failure states | Not drafted | Not drafted |
| Sign-in MFA challenge and setup | Not drafted | Not drafted |
| Verified-email and authenticator maintenance | Not drafted | Not drafted |
| Recovery and password reset | Not drafted | Not drafted |
| Return-path, denied-access and sign-in error states | Not drafted | Not drafted |

See [workspace settings and account security notes](concepts/workspace-settings-draft-notes.md) for Mobbin references and remaining flows.

## Job lifecycle

| Screen/state | Desktop | Mobile |
| --- | --- | --- |
| Client request and staff intake | Not drafted | Not drafted |
| Draft review and source revisions | Not drafted | Not drafted |
| Accept, reject and cancel review/outcomes | Not drafted | Not drafted |
| Multi-movement planning | Not drafted | Not drafted |
| Primary/backup ownership | Not drafted | Not drafted |
| Driver/subcontractor assignment and availability | Not drafted | Not drafted |
| Movement readiness and desktop dispatch review | Not drafted | Not drafted |
| Delivery report review and completion | Not drafted | Not drafted |
| Movement completion with evidence | Not drafted | Not drafted |
| Job closure with differing sibling movement states | Not drafted | Not drafted |
| Authorized exception review/outcome | Not drafted | Not drafted |
| Conflict, network, empty and retry states for lifecycle actions | Not drafted | Not drafted |

## Design constraints

- Preserve the approved identity-specific navigation, black/near-black main writing, blue interactions, red non-glowing sign-out, and softly rounded rectangular controls.
- Keep client-visible and internal operational data separate. Do not show clients internal notes, prices, driver personal details, or exact GPS.
- Keep instruction, movement, stop, report, source row, matching context, and verified fact as distinct record levels.
- Do not infer readiness, deadlines, risk scores, or proof of work from raw source markers or reported location.
- Apply Mobbin interaction patterns from multiple products to each workstream; Dynamic Solvents terminology, permissions, and evidence rules take precedence.
