import { StateBlock } from "../ds/components";
import { type StaffScreen } from "../../lib/operations/staff-workspace";
import { runStaffAction } from "./actions";
import { StaffBoard } from "./StaffBoard";
import { loadStaffWorkspace } from "./server";

export async function Screen({screen}:{screen:StaffScreen}) {
  const data = await loadStaffWorkspace(screen);
  if (data.unavailable) return <StateBlock state="error" title="Workspace unavailable"
    description="The latest records could not be loaded. Reload to try again." />;
  return <StaffBoard screen={screen} items={data.items} initialNow={data.now}
    role={data.role} staffId={data.staffId} truncated={data.truncated} runStaffAction={runStaffAction} />;
}
