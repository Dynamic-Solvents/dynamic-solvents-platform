import { createRoot } from "react-dom/client";
import { CareersAdmin } from "../../app/operations/careers/CareersAdmin";
import { StaffAccessPanel } from "../../app/operations/StaffAccessPanel";
import { ExternalAccessManager } from "../../app/assignments/manage/ExternalAccessManager";

const view = new URLSearchParams(location.search).get("view");
createRoot(document.getElementById("root")!).render(view === "careers" ? <CareersAdmin /> : view === "staff" ? <StaffAccessPanel /> : <ExternalAccessManager />);
