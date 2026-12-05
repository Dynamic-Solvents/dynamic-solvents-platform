export const FACT_LABELS: Readonly<Record<string, string>> = {
  cargo_checked:"Cargo checked",
  carrier_release:"Carrier release received and reviewed",
  customs_cleared:"Customs cleared",
  terminal_available:"Terminal availability confirmed",
  empty_container_collected:"Empty container collected",
  vgm_cutoff:"Verified gross mass cutoff recorded",
  terminal_acceptance:"Terminal acceptance confirmed",
  reefer_setpoint:"Reefer set point verified",
  dangerous_goods_docs:"Dangerous goods documents verified",
  bonded_docs:"Bonded transport documents verified",
};

export type DispatchCard = {
  id:string; sequence_number:number; status:"planned"|"ready"|"dispatched";
  movement_version:number; job_version:number; job_number:string;
  owner:string|null; backup:string|null; vehicle_reference:string|null;
  readiness:{missing:readonly string[];assigned:boolean}|null;
};

export function canApproveDispatch(role:unknown, level:unknown) {
  return role === "ops_controller" || (role === "admin" && level === "aal2");
}

export function dispatchBlockers(card:DispatchCard) {
  if (!card.readiness) return ["Readiness could not be verified"];
  const result=card.readiness.missing.map(code=>FACT_LABELS[code] ?? "Verified readiness evidence needed");
  if (card.status === "planned") result.push("Admin or Ops controller sign-off");
  if (!card.readiness.assigned) result.push("Current vehicle and driver assignment");
  return result;
}

export function dispatchIntent(card:DispatchCard, role:unknown,level:unknown): "mark_ready"|"dispatch"|null {
  if (!canApproveDispatch(role,level) || !card.readiness || card.readiness.missing.length) return null;
  if (card.status === "planned") return "mark_ready";
  if (card.status === "ready" && card.readiness.assigned) return "dispatch";
  return null;
}

const denial: Readonly<Record<string,string>> = {
  forbidden:"Only an Admin with MFA or an Ops controller can dispatch this movement.",
  unavailable:"This movement is not available.",
  stale:"The movement changed. Reload to see the current checks.",
  readiness_missing:"Readiness evidence is incomplete. Check the listed requirements.",
  sign_off_required:"The movement still needs readiness sign-off.",
  assignment_required:"The movement needs a current driver and vehicle assignment.",
};
export function dispatchDenial(value:unknown) {
  const code=String(value);
  return {message:denial[code] ?? "Dispatch could not be completed.", status:code==="forbidden" || code==="unavailable" ? 403 : 409};
}
