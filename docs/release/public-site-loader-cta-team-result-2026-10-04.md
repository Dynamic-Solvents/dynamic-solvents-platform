# Dynamic Solvents scoped Site update — 4 October 2026

The approved loader/CTA/Team plan is implemented and verified locally against published version 17 (`feee918c16087dfecbab8efdfbddf47bc92d181a`). Publication receipts and live checks are appended after native deployment completes.

## Changes

- Retain full-screen navy loading and circular motion; scale the artwork to 128px on phones and 160px on larger screens, remove the visible caption, and retain an accessible hidden status and genuine navigation-pending behavior.
- Give Home “Explore services” an opaque ivory surface and navy label/arrow/2px border, with approximately 11.50:1 text contrast. Preserve its label, destination, primary action, composition and touch sizing.
- Require an explicit false Team release flag as well as complete profiles. Omit Home/About people teasers before rendering; retain navigation filtering, direct route 404 and sitemap omission. Preserve source files, six null records and design references.

## Validation

Typecheck passes; lint has zero errors and eleven existing prototype warnings. Changed files/new QA scripts have no lint findings. UI 44/44; domain 67/67; rendered tests with fresh build 9/9. Forty-one browser checks, seven actual Chrome 200% zoom destinations and 23 consent/loading regressions pass. No page errors or horizontal overflow. Root `design-qa.md` records `final result: passed` after opening matching combined and focused comparisons.

Evidence: `qa-public-site-loader-cta-team-2026-10-04/`; baseline: `qa-public-site-loader-cta-team-plan-2026-10-04/`.

## Release preservation

No form/API contracts, database, private storage, authentication, legal documents, operational notification queues, runtime values or dependencies changed. Unrelated dirty release evidence and historical reference folders remain preserved. The bundled Sites workflow resource is unavailable; use the established exact-source Git preparation/push and verified Worker archive workflow, with credentials only in hidden stdin/session memory.

Rollback for this scoped release is saved version 17, retaining the existing enquiry-read database repair. Public audience is retained; company-domain and operational acceptance work remain separate.
