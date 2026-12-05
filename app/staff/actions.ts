"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseAdminClient } from "../../lib/supabase/admin";
import { validUuid } from "../../lib/operations/client-portal";
import { staffWorkspaceIdentity } from "./server";

export type StaffActionResult = { ok: boolean; message: string };
const failure = { ok:false, message:"This item changed or the action is not allowed. Refresh and try again." };

export async function runStaffAction(_previous: StaffActionResult | null, form: FormData): Promise<StaffActionResult> {
  const { client, identity } = await staffWorkspaceIdentity();
  const { id:actor,organization_id:org,role } = identity.membership;
  const action = form.get("intent");
  const id = form.get("record");
  if (!validUuid(id) || !["acknowledge","verify","accept","plan"].some(value => value === action)) return failure;
  const view = action === "acknowledge" ? "wp4_staff_alerts" : action === "verify" ? "wp4_staff_intake" : "wp4_staff_jobs";
  const extra = action === "verify" ? ",source,scan_status,status" : view === "wp4_staff_jobs" ? ",status,version" : "";
  const { data, error } = await client.from(view).select(`owner_id,backup_id${extra}`).eq("organization_id",org).eq("id",id)
    .maybeSingle().returns<{ owner_id: string | null; backup_id: string | null; source?: string;
      scan_status?: string; status?: string; version?: number } | null>();
  if (error || !data?.owner_id || !data.backup_id || data.owner_id === data.backup_id) return failure;
  if (role !== "admin" && role !== "director" && ![data.owner_id,data.backup_id].includes(actor)) return failure;
  if (action === "verify" && (form.get("reviewed") !== "yes" || data.source !== "upload" ||
      data.scan_status !== "clean" || data.status !== "needs_review")) return failure;
  const version = form.get("version");
  if ((action === "accept" || action === "plan") &&
      (String(data.version) !== version || data.status !== (action === "accept" ? "draft" : "accepted"))) return failure;
  const service = createSupabaseAdminClient();
  const result = action === "acknowledge" ? await service.rpc("acknowledge_phase4_alert",{ p_actor:actor,p_alert:id })
    : action === "verify" ? await service.rpc("verify_operations_document",{ p_actor:actor,p_document:id })
    : await service.rpc("command_operations_job",{ actor_membership_id:actor,job_id:id,
      expected_version:Number(version),command_name:action });
  if (result.error) return failure;
  revalidatePath("/staff","layout");
  return { ok:true,message:action === "acknowledge" ? "Alert acknowledged."
    : action === "verify" ? "Document verified." : action === "accept" ? "Job accepted." : "Job moved to planned." };
}
