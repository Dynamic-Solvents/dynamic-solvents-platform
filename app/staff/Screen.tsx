import { StateBlock } from "../ds/components";
import { staffQueuePage, type StaffScreen } from "../../lib/operations/staff-workspace";
import { runStaffAction } from "./actions";
import { StaffBoard } from "./StaffBoard";
import { loadStaffWorkspace } from "./server";

export type StaffPageProps = { searchParams?: Promise<Record<string, string | string[] | undefined>> };
export async function Screen({screen,searchParams}:StaffPageProps & {screen:StaffScreen}) {
  const page = staffQueuePage((await searchParams)?.page);
  const data = await loadStaffWorkspace(screen,page);
  if (data.unavailable) return <StateBlock state="error" title="Workspace unavailable"
    description="The latest records could not be loaded. Reload to try again." />;
  return <StaffBoard screen={screen} items={data.items} initialNow={data.now}
    role={data.role} staffId={data.staffId} page={page} more={data.more} runStaffAction={runStaffAction} />;
}
