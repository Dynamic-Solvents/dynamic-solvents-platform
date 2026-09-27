# Login view design lock

Status: approved by the user on 2026-09-25. These references are the visual source of truth for the login view. Product UI implementation remains deferred until the remaining views are approved.

## Approved references

- Desktop: [login-desktop-v1.png](login-desktop-v1.png), designed for a 1440 × 1024 viewport.
- Mobile: [login-mobile-v1.png](login-mobile-v1.png), designed for a 390 × 844 viewport.

## Shared content and behavior

The view is the staff sign-in entry, including when the validated return destination is Operations. Preserve the copy shown in the images: “Dynamic Solvents workspace”, “Welcome back.”, “Sign in with the email and password linked to your invitation.”, “Email address”, “Password”, “Forgot password?”, “Sign in”, “New to the workspace? Ask your Dynamic Solvents contact for an invitation.”, and “Private workspace for invited Dynamic Solvents users.” Keep the email and password fields, password visibility control, primary sign-in action, password-recovery link, and invitation guidance in the positions and hierarchy shown.

The attached Supabase sentence was used only as a reference for a discreet bottom note. Do not add Supabase terms, unapproved legal statements, or marketing-email consent.

## Visual constraints

- Match each approved reference at its stated viewport, including composition, image treatment, brand mark, color, type hierarchy, spacing, field styling, button styling and footer placement.
- Keep the entire login view within one viewport at both reference sizes; no vertical page scroll and no additional below-the-fold page content.
- On mobile, use the single-column image-and-form arrangement shown. Do not force the desktop split view or add the desktop photo-side slogan if it is not present in the approved mobile image.
- Do not add or remove visible content or controls. Any visual or copy deviation requires a revised reference and user approval.
- The images lock the default sign-in view only. Validation, loading, failure, MFA, password recovery and authenticated/denied states need their own approved views before they are implemented.
