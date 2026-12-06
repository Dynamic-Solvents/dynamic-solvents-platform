import { redirect } from "next/navigation";
import { getWorkspaceIdentity } from "../../lib/profile/server";
import { WorkspaceShell } from "../workspace/WorkspaceShell";

export default async function ClientLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const identity = await getWorkspaceIdentity("client");
  if (!identity) redirect("/login?next=/client");
  return <WorkspaceShell identity={identity}>{children}</WorkspaceShell>;
}
