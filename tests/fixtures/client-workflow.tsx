import { createRoot } from "react-dom/client";
import { ClientRequestForm } from "../../app/client/request-form";
import { ClientHandoverPanel } from "../../app/operations/ClientHandoverPanel";
import { SettingsPanel } from "../../app/settings/SettingsPanel";
import { workspaceCapabilities } from "../../lib/profile/capabilities";
import "../../app/workspace/workspace-typography.css";
import "./workspace-fixture.css";

const params = new URLSearchParams(location.search);
createRoot(document.getElementById("root")!).render(params.get("view") === "settings"
  ? <SettingsPanel identity={{ kind: "staff", userId: "fixture-settings-user", email: "demo@example.test", fullName: "Demo Operator", phone: "", role: "administrator", organization: "Dynamic Solvents", capabilities: workspaceCapabilities("staff", "administrator", "aal2") }} />
  : params.get("view") === "handover"
  ? <ClientHandoverPanel jobId="22222222-2222-4222-8222-222222222222" />
  : <ClientRequestForm userId="fixture-client-user" clientId={params.get("client") ?? "11111111-1111-4111-8111-111111111111"} />);
