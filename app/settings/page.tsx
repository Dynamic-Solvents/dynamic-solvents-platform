import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getWorkspaceIdentity } from "../../lib/profile/server";
import { WorkspaceShell } from "../workspace/WorkspaceShell";
import { SettingsPanel } from "./SettingsPanel";

export const metadata: Metadata = { title: "Settings", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const identity = await getWorkspaceIdentity();
  if (!identity) redirect("/login?error=unauthorised");
  return <WorkspaceShell identity={identity}><SettingsPanel identity={identity} /></WorkspaceShell>;
}
