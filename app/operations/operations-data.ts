export type ShipmentRisk = "critical" | "at-risk" | "on-track";

export type Shipment = {
  id: string;
  container: string;
  movement: "Import" | "Export";
  customer: string;
  route: string;
  state: string;
  deadline: string;
  deadlineLabel: string;
  exposure: string;
  owner: string;
  backup: string;
  risk: ShipmentRisk;
  source: string;
};

export const demoShipments: Shipment[] = [
  {
    id: "DEMO-2408",
    container: "DSDU 482019 7",
    movement: "Import",
    customer: "Demo consignee A",
    route: "Cape Town Port → Montague Gardens",
    state: "Ready for action",
    deadline: "Today · 14:00",
    deadlineLabel: "Last free: 4h 12m",
    exposure: "R4,850 / day",
    owner: "Lerato M.",
    backup: "David K.",
    risk: "critical",
    source: "Terminal availability notice",
  },
  {
    id: "DEMO-2411",
    container: "DSRU 109384 2",
    movement: "Export",
    customer: "Demo shipper B",
    route: "Paarl → Cape Town Port",
    state: "Awaiting prerequisites",
    deadline: "Tomorrow · 09:30",
    deadlineLabel: "VGM cut-off: 23h",
    exposure: "Cut-off risk",
    owner: "Nomsa P.",
    backup: "Lerato M.",
    risk: "at-risk",
    source: "Work order · human verified",
  },
  {
    id: "DEMO-2415",
    container: "DSCU 771205 6",
    movement: "Import",
    customer: "Demo consignee C",
    route: "Cape Town Port → Bellville",
    state: "Transport booked",
    deadline: "08 Sep · 11:00",
    deadlineLabel: "Collection window confirmed",
    exposure: "No current exposure",
    owner: "David K.",
    backup: "Nomsa P.",
    risk: "on-track",
    source: "Carrier release · human verified",
  },
];

export const activity = [
  { time: "09:48", title: "Pickup task created", detail: "Assigned to Lerato M.; David K. set as backup." },
  { time: "09:46", title: "Readiness verified", detail: "Terminal notice checked by Operations controller." },
  { time: "09:42", title: "Document extracted", detail: "4 fields require human review; no deadline inferred." },
  { time: "09:39", title: "Source received", detail: "Terminal availability notice added to the review queue." },
];

export const documents = [
  { name: "Terminal availability notice.pdf", kind: "Readiness source", status: "Verified", reviewer: "Lerato M." },
  { name: "Carrier release.pdf", kind: "Release", status: "Verified", reviewer: "Nomsa P." },
  { name: "Transport work order.pdf", kind: "Work order", status: "Needs review", reviewer: "Unassigned" },
];
