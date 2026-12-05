"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode } from "react";
import { staffNavigation } from "../../lib/operations/staff-workspace";
import { ROLE_DISPLAY_NAMES } from "../../lib/domain/roles";
import type { ClientMembershipRole, PortalRole } from "../../lib/domain/generated";

export function WorkspaceShell({ role, level, name, children, dispatchEnabled=false, enquiriesEnabled=false, directorEnabled=false }: {
  role:PortalRole | ClientMembershipRole; level:string; name:string; children?:ReactNode; dispatchEnabled?:boolean; enquiriesEnabled?:boolean; directorEnabled?:boolean;
}) {
  const route = usePathname();
  const links = staffNavigation(role,level);
  return <div className="ds-surface sw-shell">
    <a href="#staff-workspace-main" className="sw-skip">Skip to workspace</a>
    <aside className="sw-sidebar">
      <p className="sw-wordmark"><b>DS</b> Dynamic Solvents</p>
      <nav aria-label="Staff workspace">{links.map(({path,label}) => <Link key={path} href={path}
        aria-current={path === route ? "page" : undefined}>{label}</Link>)}
        {links.length>0&&dispatchEnabled&&<Link href="/staff/dispatch" aria-current={route==="/staff/dispatch"?"page":undefined}>Dispatch & fleet</Link>}
        {links.length>0&&enquiriesEnabled&&<Link href="/staff/enquiries" aria-current={route==="/staff/enquiries"?"page":undefined}>Enquiries</Link>}
        {directorEnabled&&level==="aal2"&&(role==="director"||role==="admin")&&
          <Link href="/staff/director" aria-current={route==="/staff/director"?"page":undefined}>Director overview</Link>}
      </nav>
      <p className="sw-user"><span>Signed in</span><strong>{name}</strong>{ROLE_DISPLAY_NAMES[role]}</p>
    </aside>
    <main className="sw-content" id="staff-workspace-main">{children}</main>
  </div>;
}
