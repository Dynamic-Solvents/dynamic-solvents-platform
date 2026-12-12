import type { Metadata } from "next";
import type { ReactNode } from "react";
import { WorkspaceShell } from "./WorkspaceShell";
import { staffWorkspaceIdentity } from "./server";
import "./workspace.css";
import "./stages.css";

export const metadata: Metadata = {
  title:"Staff workspace | Dynamic Solvents",
  robots:{index:false,follow:false},
};

export default async function StaffLayout({children}:{children:ReactNode}) {
  const { identity,level } = await staffWorkspaceIdentity();
  return <WorkspaceShell role={identity.membership.role} name={identity.membership.display_name} level={level} dispatchEnabled={process.env.DISPATCH_WORKSPACE_ENABLED==="1"}
      enquiriesEnabled={process.env.ENQUIRY_WORKSPACE_ENABLED==="1"}
      directorEnabled={process.env.DIRECTOR_WORKSPACE_ENABLED==="1"}>
    {children}
  </WorkspaceShell>;
}
