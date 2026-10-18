type Context = { service_type?: string; direction?: string; trade_process?:string|null; geography?:string|null; cargo_items?:readonly {unNumber?:string}[]; handling_requirements?: string[] };

/** Presentation of the same movement requirements enforced by phase6_requirements_met. */
export function requiredReadinessCodes(movement: Context, job: Context): string[] {
  const service = movement.service_type ?? job.service_type;
  const direction = movement.trade_process ?? job.trade_process ?? movement.direction ?? job.direction;
  const codes = ["cargo_checked"];
  if (["containerised", "reefer"].includes(service ?? "")) {
    if (direction === "import") codes.push("carrier_release", "customs_cleared", "terminal_available");
    if (direction === "export") codes.push("empty_container_collected", "customs_cleared", "vgm_cutoff", "terminal_acceptance");
  }
  if ((["import","export"].includes(movement.trade_process??"") || (movement.geography??job.geography)==="cross_border")&&!codes.includes("customs_cleared"))codes.push("customs_cleared");
  const handling = movement.handling_requirements ?? [];
  if (service === "reefer" || handling.includes("reefer")) codes.push("reefer_setpoint");
  if (handling.includes("dangerous_goods") || (job.cargo_items??[]).some(item=>item.unNumber)) codes.push("dangerous_goods_docs");
  if (handling.includes("bonded")) codes.push("bonded_docs");
  return codes;
}
