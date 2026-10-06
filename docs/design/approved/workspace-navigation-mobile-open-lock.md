# Mobile navigation drawer — design lock

Status: Approved by the user on 2026-09-25. Product UI implementation remains deferred until all required pages and states are designed and approved.

## Locked view

- [Open mobile drawer](workspace-navigation-mobile-open-v1.png) — mobile viewport, 390 × 844, shown over the dispatch review page.
- The drawer background uses the same deep navy as the approved expanded web sidebar. Foreground labels and icons use the approved high-contrast light treatment.
- The icon-only control in the drawer header closes the mobile panel. Overview remains active on nested job and dispatch routes.
- For the synthetic non-admin identity “Synthetic Reviewer · Operations Controller”, show Overview, Operational tools, Enquiries, Sources, Fleet visibility, Notifications, Settings, and Account security. Hide role-gated admin destinations.
- Keep the profile once in the drawer footer, omit the email, and use a solid red Sign out button without glow.
- Preserve the approved soft rectangular corners and the underlying page scrim. The open navigation pattern was informed by the [Mobbin ChatGPT navigation screen](https://mobbin.com/screens/763a5d89-528d-45a5-9d51-e0cbaf526880), adapted to the product’s role rules and visual identity.

Treat this image as the visual acceptance reference if implemented later. Do not implement until remaining role-specific pages and states have been reviewed and locked.
