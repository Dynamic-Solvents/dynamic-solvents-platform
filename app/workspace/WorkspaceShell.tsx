"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "../site-image";
import { profileInitials, profileRoleLabel } from "../../lib/profile/validation";
import type { WorkspaceIdentity } from "../../lib/profile/server";
import styles from "./workspace.module.css";

const SIDEBAR_KEY = "dynamic-solvents-sidebar-hidden";
const SIDEBAR_EVENT = "dynamic-solvents-sidebar-change";

function subscribeSidebar(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(SIDEBAR_EVENT, callback);
  return () => { window.removeEventListener("storage", callback); window.removeEventListener(SIDEBAR_EVENT, callback); };
}

export function WorkspaceShell({ identity, children }: { identity: WorkspaceIdentity; children: React.ReactNode }) {
  const pathname = usePathname();
  const sidebarKey = `${SIDEBAR_KEY}:${identity.userId}`;
  const [fallbackHidden, setFallbackHidden] = useState(false);
  const storedHidden = useSyncExternalStore(subscribeSidebar, () => {
    try { return window.localStorage.getItem(sidebarKey) === "true"; } catch { return null; }
  }, () => false);
  const hidden = storedHidden ?? fallbackHidden;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { if (drawerOpen) closeRef.current?.focus(); }, [drawerOpen]);
  useEffect(() => {
    if (!drawerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [drawerOpen]);

  function toggleSidebar() {
    try { window.localStorage.setItem(sidebarKey, String(!hidden)); } catch { setFallbackHidden(!hidden); }
    window.dispatchEvent(new Event(SIDEBAR_EVENT));
  }
  function closeDrawer() { setDrawerOpen(false); window.requestAnimationFrame(() => menuRef.current?.focus()); }
  function handleDrawerKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") { event.preventDefault(); closeDrawer(); return; }
    if (event.key !== "Tab") return;
    const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("a,button,[tabindex]:not([tabindex='-1'])"));
    if (!focusable.length) return;
    const first = focusable[0]; const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  const nav = identity.kind === "staff"
    ? [
        { group: "Workspace", links: [
          { href: "/operations", text: "Overview" },
          { href: "/operations/enquiries", text: "Enquiries" },
          { href: "/operations/sources", text: "Sources" },
          { href: "/operations/fleet", text: "Fleet visibility" },
          { href: "/operations/notifications", text: "Notifications" },
          ...(["administrator", "portal_admin", "director_manager"].includes(identity.role) ? [{ href: "/assignments/manage", text: "External accounts" }] : []),
          ...(["administrator", "portal_admin", "director_manager"].includes(identity.role) ? [{ href: "/operations/director", text: "Director overview" }] : []),
          ...(["administrator", "portal_admin"].includes(identity.role) ? [{ href: "/operations/careers", text: "Careers" }] : []),
        ] },
        { group: "Account", links: [{ href: "/settings", text: "Settings" }, { href: "/account-security", text: "Account security" }] },
      ]
    : identity.kind === "client" ? [
        { group: "Workspace", links: [{ href: "/client", text: "Client portal" }] },
        { group: "Account", links: [{ href: "/settings", text: "Settings" }, { href: "/account-security", text: "Account security" }] },
      ] : [
        { group: "Workspace", links: [{ href: "/assignments", text: "Assignments" }] },
        { group: "Account", links: [{ href: "/settings", text: "Settings" }, { href: "/account-security", text: "Account security" }] },
      ];

  const sidebar = <>
    <Link href={identity.kind === "staff" ? "/operations" : identity.kind === "client" ? "/client" : "/assignments"} className={styles.brand} aria-label="Dynamic Solvents workspace home" onClick={() => setDrawerOpen(false)}>
      <Image src="/dynamic-solvents-logo.png" width={424} height={299} alt="" /><span>WORKSPACE</span>
    </Link>
    <nav aria-label="Workspace navigation">
      {nav.map(section => <div className={styles.navGroup} key={section.group}>
        <p>{section.group}</p>
        {section.links.map(link => <Link key={link.href} href={link.href}
          aria-current={pathname === link.href ? "page" : undefined}
          className={pathname === link.href ? styles.active : undefined} onClick={() => setDrawerOpen(false)}>{link.text}</Link>)}
      </div>)}
    </nav>
    <div className={styles.sidebarFoot}><span className={styles.avatar}>{profileInitials(identity.fullName)}</span><div><strong>{identity.fullName}</strong><small>{profileRoleLabel(identity.role)}</small></div></div>
    <form action="/api/auth/logout" method="post" className={styles.signout}><button type="submit">Sign out</button></form>
  </>;

  return <div className={`${styles.shell} ${hidden ? styles.collapsed : ""}`}>
    <aside className={styles.sidebar} inert={drawerOpen}>{sidebar}</aside>
    <div className={styles.main} inert={drawerOpen}>
      <header className={styles.topbar}>
        <div className={styles.menuControls}>
          <button ref={menuRef} className={styles.mobileMenu} type="button" onClick={() => setDrawerOpen(true)} aria-label="Open navigation" aria-expanded={drawerOpen}>☰</button>
          <button className={styles.desktopMenu} type="button" onClick={toggleSidebar} aria-label={hidden ? "Show sidebar" : "Hide sidebar"} aria-pressed={hidden}>{hidden ? "☰  Show menu" : "☰  Hide menu"}</button>
          <span className={styles.crumb}>{identity.organization}</span>
        </div>
        <Link href="/settings" className={styles.profileLink} aria-label={`Settings for ${identity.fullName}`}><span className={styles.avatar}>{profileInitials(identity.fullName)}</span><span className={styles.profileName}>{identity.fullName}</span></Link>
      </header>
      {children}
    </div>
    {drawerOpen && <div className={styles.backdrop} onMouseDown={event => { if (event.target === event.currentTarget) closeDrawer(); }}>
      <div className={styles.drawer} role="dialog" aria-modal="true" aria-label="Navigation" onKeyDown={handleDrawerKeyDown}>
        <button ref={closeRef} className={styles.close} type="button" onClick={closeDrawer} aria-label="Close navigation">×</button>
        {sidebar}
      </div>
    </div>}
  </div>;
}
