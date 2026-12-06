# Operations queue view lock

Status: Locked on 2026-09-25 after the user approved the design direction and requested the final shape/color refinements. This locks the non-admin staff queue view shown below; other user roles and pages remain to be designed one by one.

## Approved desktop references

- Expanded sidebar, 1440 × 1024: [workspace-queue-expanded-v1.png](workspace-queue-expanded-v1.png)
- Collapsed sidebar, 1440 × 1024: [workspace-queue-collapsed-v1.png](workspace-queue-collapsed-v1.png)

## Locked layout and behavior

The initial queue state is Open work. Keep All jobs, search, Status, Primary owner, Apply filters, Refresh, result count, pagination, and directly openable job rows visible in the hierarchy shown. Job rows emphasize status, primary owner, and next action. Use synthetic records only in design images; do not introduce dates, deadlines, risk scores, or other unsupported measures.

The pictured identity is a synthetic staff user, “Synthetic Reviewer · Operations Controller.” Show only destinations allowed for that identity. Keep the user profile once, in the sidebar footer. The page has no top-right profile/avatar and no duplicate signed-in email. The page heading begins at the top of the main canvas; there is no extra global profile bar.

The toggle is a simple icon-only button inside the sidebar header. The expanded state shows the permitted labels. The collapsed state becomes an icon-only rail with the same active Overview state. Sign out is solid red with white icon/text when expanded and a solid red icon-only button when collapsed; it has no glow, halo, bloom, or outer shadow.

Use soft rectangular corners on buttons and rectangular boxes: approximately 6–8px, keeping controls recognizably rectangular rather than sharp or pill-shaped. Apply consistently to actions, toggle, form controls, pagination, active navigation highlight, queue panel, and job cards. Compact status chips may keep their existing chip shape.

## Strict visual rule

At the two approved desktop states, match the references’ composition, spacing, visible navigation, controls, and hierarchy. Do not reintroduce a top profile, top app bar, visible toggle label, red glow, or unauthorized navigation item. If a role, viewport, state, or required content needs a different arrangement, create and approve that reference before implementation.
