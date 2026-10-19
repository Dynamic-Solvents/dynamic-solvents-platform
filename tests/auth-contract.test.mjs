import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

test("login uses password auth and does not expose public registration", async () => {
  const [page, form, actions] = await Promise.all([
    readFile(new URL("app/login/page.tsx", root), "utf8"),
    readFile(new URL("app/staff-login/LoginForm.tsx", root), "utf8"),
    readFile(new URL("app/staff-login/actions.ts", root), "utf8"),
  ]);

  assert.match(form, /type=["']email["']/i);
  assert.match(form, /type=\{showPassword \? ["']text["'] : ["']password["']\}/i);
  assert.match(form, /aria-label=\{showPassword \? ["']Hide password["'] : ["']Show password["']\}/i);
  assert.match(actions, /signInWithPassword/);
  assert.match(actions, /resetPasswordForEmail/);
  assert.match(actions, /updateUser\(\{ password \}\)/);
  assert.match(actions, /flowType: "implicit"/);
  assert.match(actions, /redirectTo: new URL\("\/login", siteUrl\)/);
  assert.doesNotMatch(`${page}\n${actions}`, /signUp\s*\(/);
});

test("login keeps workspace routing intact while using standard browser history", async () => {
  const [form, actions, continuePage, securityPage, securityForm, shell, loginPage, loginCss] = await Promise.all([
    readFile(new URL("app/staff-login/LoginForm.tsx", root), "utf8"),
    readFile(new URL("app/staff-login/actions.ts", root), "utf8"),
    readFile(new URL("app/login/continue/page.tsx", root), "utf8"),
    readFile(new URL("app/account-security/page.tsx", root), "utf8"),
    readFile(new URL("app/account-security/SecurityForms.tsx", root), "utf8"),
    readFile(new URL("app/login/AuthPageShell.tsx", root), "utf8"),
    readFile(new URL("app/login/page.tsx", root), "utf8"),
    readFile(new URL("app/login/login.module.css", root), "utf8"),
  ]);

  assert.match(form, /name="next" value=\{next\}/);
  assert.doesNotMatch(form, /name="from"/);
  assert.match(actions, /const requested = formData\.get\("next"\)/);
  assert.match(actions, /safeWorkspaceReturnPath\(requested\)/);
  assert.match(continuePage, /workspaceDestination/);
  assert.match(continuePage, /account-security\?next=\$\{encodeURIComponent\(next\)\}&intent=signin/);
  assert.doesNotMatch(`${actions}\n${continuePage}\n${securityPage}`, /safePublicReturnPath|params\.from|formData\.get\("from"\)/);
  assert.match(securityForm, /window\.location\.replace\(`\/login\/continue\?next=/);
  assert.match(shell, /className=\{styles\.logoLink\}/);
  assert.doesNotMatch(shell, /Private operations portal|eyebrow/);
  assert.doesNotMatch(shell, /ArrowLeft|backButton|Return to the previous page/);
  assert.doesNotMatch(shell, /PublicFrame/);
  assert.match(loginPage, /variant="login"/);
  assert.match(loginCss, /\.loginPage \.intro\{margin-bottom:52px\}/);
  assert.match(loginCss, /@media\(max-width:850px\)\{\.loginPage \.intro\{margin-bottom:34px\}\}/);
  assert.match(securityPage, /variant=\{hasFactor \? "signinMfa" : undefined\}/);
  assert.match(securityPage, /Verify your sign-in/);
  assert.match(securityPage, /Enter the 6-digit code from your authenticator app\./);
  assert.match(securityForm, /window\.location\.replace\(`\/login\/continue\?next=/);
  assert.match(securityForm, /You’ll go straight to your workspace after verification\./);
  assert.match(loginCss, /\.loginPage \.formContent h1,\.signinMfaPage \.formContent h1\{font-size:clamp\(2\.25rem,2\.65vw,2\.5rem\);line-height:1\.05\}/);
  assert.match(loginCss, /\.signinMfaPage \.formContent h1\{margin-bottom:26px\}/);
  assert.match(loginCss, /\.loginPage \.authColumn,\.signinMfaPage \.authColumn\{transform:translateY/);
  assert.match(loginCss, /@media\(orientation:landscape\) and \(max-height:540px\) and \(min-width:700px\)/);
  assert.match(securityForm, /className=\{authStyles\.visuallyHidden\}>Lost your authenticator/);
});

test("operations checks the user and active membership on the server", async () => {
  const [page, auth] = await Promise.all([
    readFile(new URL("app/operations/page.tsx", root), "utf8"),
    readFile(new URL("lib/supabase/auth.ts", root), "utf8"),
  ]);

  assert.match(page, /requireStaffMembership/);
  assert.doesNotMatch(page, /operations-data/);
  assert.doesNotMatch(page, /identityConfigured/);
  assert.match(auth, /account-security\?next=\$\{encodeURIComponent\(safeReturnPath\)\}/);
  assert.match(auth, /\/login\?error=unauthorised/);
  assert.match(auth, /if \(!user\) redirect\(`\/login\?next=/);
  assert.match(auth, /findPreMfaStaffMembership\(client, user\.id/);
});

test("staff invitations use the verified administrator gate and reserved generation command", async () => {
  const [route, auth, adminAccess] = await Promise.all([
    readFile(new URL("app/api/staff/invitations/route.ts", root), "utf8"),
    readFile(new URL("lib/supabase/auth.ts", root), "utf8"),
    readFile(new URL("lib/supabase/admin-access.ts", root), "utf8"),
  ]);

  assert.match(route, /requirePortalAdmin/);
  assert.match(route, /headers\.get\(["']origin["']\)/);
  assert.match(route, /generateLink/);
  assert.match(route, /reserve_invitation_generation/);
  assert.match(route, /finalize_staff_invitation_generation/);
  assert.match(route, /p_request_id: requestId/);
  assert.match(route, /We could not create that invitation/);
  assert.doesNotMatch(route, /SUPABASE_SERVICE_ROLE_KEY[^\n]+NEXT_PUBLIC/);
  assert.match(auth, /getAuthenticatorAssuranceLevel/);
  assert.match(auth, /canInviteStaff/);
  assert.match(adminAccess, /currentLevel === ["']aal2["']/);
});

test("proxy refreshes Supabase auth only for private routes", async () => {
  const proxy = await readFile(new URL("proxy.ts", root), "utf8");

  assert.match(proxy, /updateSession/);
  assert.match(proxy, /\/operations/);
  assert.match(proxy, /\/api\/staff/);
});

test("legacy staff-login route redirects to the public login route", async () => {
  const page = await readFile(new URL("app/staff-login/page.tsx", root), "utf8");

  assert.match(page, /redirect\(suffix \? `\/login\?\$\{suffix\}` : "\/login"\)/);
});

test("auth migrations extend roles and keep invitation records server-only", async () => {
  const sql = (await Promise.all([
    readFile(new URL("supabase/migrations/202609120001_staff_auth_foundation.sql", root), "utf8"),
    readFile(new URL("supabase/migrations/202609120002_staff_invitations.sql", root), "utf8"),
  ])).join("\n");

  assert.match(sql, /add value if not exists 'portal_admin'/i);
  assert.match(sql, /add value if not exists 'staff'/i);
  assert.match(sql, /create table public\.staff_invitations/i);
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /revoke all on public\.staff_invitations from anon, authenticated/i);
  assert.match(sql, /Server-only staff invitation record/i);
});
