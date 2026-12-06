import { createRoot } from "react-dom/client";
import { OperationsPortal } from "../../app/operations/OperationsPortal";
import { workspaceCapabilities } from "../../lib/profile/capabilities";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "../../app/workspace/workspace-typography.css";
import "./workspace-fixture.css";

createRoot(document.getElementById("root")!).render(<OperationsPortal identity={{ kind: "staff", userId: "fixture-user", email: "demo@example.test", fullName: "Demo Operator", phone: "", role: "administrator", organization: "Dynamic Solvents", capabilities: workspaceCapabilities("staff", "administrator", "aal2") }} initialFilters={{ view: "open" }} />);
