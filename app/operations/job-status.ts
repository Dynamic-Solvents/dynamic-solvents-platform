/** Display labels for operations job statuses, shared by the Work queue and the Shipments list. */
export const STATUS_LABELS: Record<string, string> = {
  draft: "Draft", accepted: "Accepted", planned: "Planned", ready: "Ready", dispatched: "Dispatched",
  partially_completed: "Partially completed", completed: "Completed", closed: "Closed", cancelled: "Cancelled",
};
