import { redirect } from "next/navigation";
import { getExternalManager } from "../../../lib/external-access/server";
import { ExternalAccessManager } from "./ExternalAccessManager";

export const metadata = { title: "External accounts", robots: { index: false, follow: false } };

export default async function ExternalAccessPage() {
  const actor = await getExternalManager();
  if (!actor) redirect("/login/continue");
  return <main style={{ maxWidth: 900, margin: "4rem auto", padding: "0 1.5rem" }}>
    <h1>Driver and subcontractor accounts</h1>
    <p>Invite named people, then link their account to each movement assignment. Revoking an account removes access immediately.</p>
    <ExternalAccessManager />
  </main>;
}
