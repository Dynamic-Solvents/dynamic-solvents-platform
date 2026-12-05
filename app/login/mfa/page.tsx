import { redirect } from "next/navigation";
import { isPortalAdminRole } from "../../../lib/supabase/admin-access";
import { getStaffMembership } from "../../../lib/supabase/auth";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { staffHomePath } from "../../../lib/supabase/safe-redirect";
import { MfaForm } from "./MfaForm";
import { PageTemplate } from "../../ds/marketing/PageTemplate";

export default async function MfaPage() {
  const identity = await getStaffMembership();
  if (!identity || !isPortalAdminRole(identity.membership.role)) redirect("/login");
  const client = await createSupabaseServerClient();
  const { data: assurance } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assurance?.currentLevel === "aal2") redirect(staffHomePath());
  const { data } = await client.auth.mfa.listFactors();
  return <PageTemplate><main className="shell section-pad empty-state"><p className="eyebrow">DS administrator security</p>
    <h1>Verify your administrator sign-in</h1>
    <p>Use an authenticator app before managing staff access.</p>
    <MfaForm existingFactorId={data?.totp[0]?.id} />
  </main></PageTemplate>;
}
