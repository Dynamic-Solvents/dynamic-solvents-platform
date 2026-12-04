import Link from "next/link";
import type { Metadata } from "next";
import { getStaffMembership, requirePeopleAdmin } from "../../../lib/supabase/auth";
import { StateBlock } from "../../ds";
import { PeopleScreen } from "./PeopleScreen";
import { loadPeople } from "./server";
import "./people.css";
import styles from "./styles";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "People & access", robots: { index: false, follow: false },
};

export default async function PeoplePage() {
  const identity = await getStaffMembership();
  if (!identity || identity.membership.role !== "admin")
    return <main className={styles.page}><StateBlock state="error" title="Admin access required" description="Only Admins can manage staff access." /><Link href="/operations">Back to operations</Link></main>;
  const verified = await requirePeopleAdmin();
  if (!verified || verified.membership.id !== identity.membership.id)
    return <main className={styles.page}><StateBlock state="error" title="Verify your sign-in" description="Use your authenticator before managing staff access." /><Link href="/login/mfa">Verify authenticator</Link></main>;
  const snapshot = await loadPeople(verified).catch(() => null);
  if (!snapshot)
    return <main className={styles.page}><StateBlock state="error" title="People could not be loaded" description="No changes were made." /><Link href="/operations/people">Try again</Link></main>;
  return <PeopleScreen {...snapshot} />;
}
