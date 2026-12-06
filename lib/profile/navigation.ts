import type { WorkspaceCapabilities } from "./capabilities";

export type WorkspaceLink = { href: string; text: string };
export type NavigationIdentity = { kind: "staff" | "client" | "driver"; role: string; capabilities: WorkspaceCapabilities };

/** Navigation describes destinations; each destination separately authorizes its data and commands. */
export function workspaceNavigation(identity: NavigationIdentity): WorkspaceLink[] {
  if (identity.kind === "client") return [
    { href: "/client", text: "Shipments" },
    { href: "/client/bookings", text: "Booking requests" },
    { href: "/client/documents", text: "Documents" },
  ];
  if (identity.kind === "driver") return [
    { href: "/assignments", text: "My assignments" },
    { href: "/assignments/submissions", text: "Submission queue" },
  ];
  if (identity.role === "administrator") return [
    { href: "/operations/overview", text: "Overview" },
    { href: "/operations", text: "Operations" },
    { href: "/operations/people", text: "People & organisations" },
    { href: "/operations/fleet", text: "Fleet" },
    { href: "/operations/administration", text: "Administration" },
  ];
  if (identity.role === "director") return [
    { href: "/operations/director", text: "Overview" },
    { href: "/operations/approvals", text: "Approvals" },
    { href: "/operations", text: "Operations" },
    { href: "/operations/partners", text: "Partners" },
    { href: "/operations/director#reports", text: "Reports" },
  ];
  if (identity.role === "coordinator") return [
    { href: "/operations", text: "Work queue" },
    { href: "/operations/enquiries", text: "Bookings & enquiries" },
    { href: "/operations/shipments", text: "Shipments" },
    { href: "/operations/outsourcing", text: "Outsourcing" },
    { href: "/operations/fleet", text: "Fleet" },
  ];
  // Retired role identities receive no newly inferred role permissions.
  return [{ href: "/operations", text: "Operations" }];
}

export function workspaceHome(identity: NavigationIdentity): string {
  return workspaceNavigation(identity)[0].href;
}

export function workspaceLinkActive(pathname: string, search: string, href: string): boolean {
  const target = new URL(href, "https://workspace.invalid");
  if (target.hash) return false;
  const jobRecord = pathname.startsWith("/operations/jobs/");
  // A job record opened from the Shipments list keeps Shipments highlighted; otherwise it belongs to the Work queue.
  const fromShipments = new URLSearchParams(search).get("returnTo")?.startsWith("/operations/shipments") ?? false;
  if (target.pathname === "/operations") return pathname === "/operations" || (jobRecord && !fromShipments);
  if (target.pathname === "/operations/shipments") return pathname === "/operations/shipments" || (jobRecord && fromShipments);
  if (target.pathname === "/client") return pathname === "/client" || pathname.startsWith("/client/jobs/");
  if (target.pathname === "/assignments") return pathname === "/assignments";
  return pathname === target.pathname || pathname.startsWith(`${target.pathname}/`);
}
