// Synthetic-data render of the Work queue and Shipments pages for design evidence (no database, no sign-in).
import { createRoot } from "react-dom/client";
import { WorkQueue } from "../../app/operations/OperationsPortal";
import { ShipmentsList } from "../../app/operations/shipments/ShipmentsList";
import { WorkspaceShell } from "../../app/workspace/WorkspaceShell";
import { RevealRoot } from "../../app/ds/RevealRoot";
import { workspaceCapabilities } from "../../lib/profile/capabilities";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "../../app/ds/tokens.css";
import "../../app/workspace/workspace-typography.css";
import "./workspace-fixture.css";

const identity = { kind: "staff", userId: "evidence-user", email: "coordinator@example.test", fullName: "Demo Coordinator", phone: "", role: "coordinator", organization: "Example Logistics", organizationId: "evidence-org", capabilities: workspaceCapabilities("staff", "coordinator", "aal2") } as const;
const shipments = window.location.pathname === "/operations/shipments";
createRoot(document.getElementById("root")!).render(<>
  <WorkspaceShell identity={identity as never}>{shipments ? <ShipmentsList initialFilters={Object.fromEntries(new URLSearchParams(window.location.search))} /> : <WorkQueue identity={identity} />}</WorkspaceShell>
  <RevealRoot />
</>);
