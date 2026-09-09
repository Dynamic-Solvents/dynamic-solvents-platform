## Summary

Describe the user-visible or operational outcome and the reason for the change.

## Risk and security

- [ ] No secrets, customer records, shipment data, or generated production documents are committed.
- [ ] Authentication, authorization, data-retention, and audit implications were reviewed where relevant.
- [ ] New inputs are validated at the system boundary.
- [ ] Database or configuration changes include a rollback path.

## Verification

- [ ] `npm run lint`
- [ ] `npm test`
- [ ] `npm run test:coverage` (when configured)
- [ ] `npm run build`
- [ ] Responsive, keyboard, and reduced-motion checks completed for UI changes.
- [ ] Portal role isolation and audit logging checked for operational changes.

## Deployment

- [ ] Required environment values are documented and configured outside GitHub.
- [ ] Staging validation is complete.
- [ ] Production deployment and rollback owners are identified.
