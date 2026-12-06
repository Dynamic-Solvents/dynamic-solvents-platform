import { requireStaffMembership } from "../../../lib/supabase/auth";
import { getWorkspaceIdentity } from "../../../lib/profile/server";
import { WorkspaceShell } from "../../workspace/WorkspaceShell";
import { InstructionIntake } from "./InstructionIntake";
import styles from "../workspace-page.module.css";
export const metadata={title:"Instruction intake",robots:{index:false,follow:false}};
export default async function IntakePage(){
 await requireStaffMembership();const identity=await getWorkspaceIdentity("staff");
 if(!identity)throw new Error("Workspace identity unavailable");
 return <WorkspaceShell identity={identity}><main className={styles.page}><header className={styles.header}><p className={styles.eyebrow}>Operations</p><h1>Instruction intake</h1><p>Review a scanned work order before creating a shipment. Revisions remain attached to the existing shipment.</p></header><InstructionIntake/></main></WorkspaceShell>;
}
