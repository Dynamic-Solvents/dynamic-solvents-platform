"use client";
import { CommandIdentityContext } from "../../lib/operations/command-context";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Bell,
  Briefcase,
  ChartLineUp,
  ChatCircleDots,
  Database,
  ClipboardText,
  FileText,
  ClockCounterClockwise,
  Gear,
  House,
  IdentificationBadge,
  List,
  ShieldCheck,
  SidebarSimple,
  SignOut,
  UsersThree,
  Wrench,
  Truck,
  X,
} from "@phosphor-icons/react";
import Image from "../site-image";
import { workspaceNavigation, workspaceHome, workspaceLinkActive } from "../../lib/profile/navigation";
import { profileInitials, profileRoleLabel } from "../../lib/profile/validation";
import type { WorkspaceIdentity } from "../../lib/profile/server";
import styles from "./workspace.module.css";
import { WorkspaceSearch,WorkspaceAttention } from "./WorkspaceSearch";
import { SubmissionNavigationGuard } from "./SubmissionNavigationGuard";

const SIDEBAR_KEY = "dynamic-solvents-sidebar-hidden";
const SIDEBAR_EVENT = "dynamic-solvents-sidebar-change";

const ICONS = {
  overview: House,
  tools: Wrench,
  enquiries: ChatCircleDots,
  sources: Database,
  fleet: Truck,
  notifications: Bell,
  external: UsersThree,
  director: ChartLineUp,
  careers: Briefcase,
  client: Briefcase,
  assignments: IdentificationBadge,
  settings: Gear,
  security: ShieldCheck,
} as const;

function subscribeSidebar(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(SIDEBAR_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SIDEBAR_EVENT, callback);
  };
}

function navigationIcon(href: string) {
  if (href === "/operations?view=all") return Truck;
  if (href === "/client/documents") return FileText;
  if (href === "/client/bookings") return ClipboardText;
  if (href === "/client") return Truck;
  if (href === "/assignments/submissions") return ClockCounterClockwise;
  if (href === "/operations" || href === "/operations/overview") return ICONS.overview;
  if (href === "/operations/tools" || href === "/operations/administration") return ICONS.tools;
  if (href.startsWith("/operations/enquiries")) return ICONS.enquiries;
  if (href.startsWith("/operations/sources")) return ICONS.sources;
  if (href === "/operations/fleet") return ICONS.fleet;
  if (href === "/operations/notifications") return ICONS.notifications;
  if (["/assignments/manage", "/operations/people", "/operations/partners", "/operations/outsourcing"].includes(href)) return ICONS.external;
  if (href.startsWith("/operations/director") || href === "/operations/approvals") return ICONS.director;
  if (href === "/operations/careers") return ICONS.careers;
  if (href.startsWith("/client")) return ICONS.client;
  if (href.startsWith("/assignments")) return ICONS.assignments;
  if (href === "/settings") return ICONS.settings;
  return ICONS.security;
}

export function WorkspaceShell({ identity, children }: { identity: WorkspaceIdentity; children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const sidebarKey = `${SIDEBAR_KEY}:${identity.userId}`;
  const [fallbackHidden, setFallbackHidden] = useState(false);
  const storedHidden = useSyncExternalStore(
    subscribeSidebar,
    () => {
      try { return window.localStorage.getItem(sidebarKey) === "true"; }
      catch { return null; }
    },
    () => false,
  );
  const collapsed = storedHidden ?? fallbackHidden;
  const [hovered, setHovered] = useState(false);
  const [keyboardFocused, setKeyboardFocused] = useState(false);
  const preview = collapsed && (hovered || keyboardFocused);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMounted, setDrawerMounted] = useState(false);
  const closeTimer = useRef<number | null>(null);
  const openFrame = useRef<number | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { if (drawerOpen) closeRef.current?.focus(); }, [drawerOpen]);
  useEffect(() => () => {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    if (openFrame.current !== null) window.cancelAnimationFrame(openFrame.current);
  }, []);
  useEffect(() => {
    if (!drawerMounted) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [drawerMounted]);

  function toggleSidebar() {
    try { window.localStorage.setItem(sidebarKey, String(!collapsed)); }
    catch { setFallbackHidden(!collapsed); }
    window.dispatchEvent(new Event(SIDEBAR_EVENT));
    setHovered(false);
    setKeyboardFocused(false);
  }

  function openDrawer() {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    if (openFrame.current !== null) window.cancelAnimationFrame(openFrame.current);
    setDrawerMounted(true);
    setDrawerOpen(false);
    openFrame.current = window.requestAnimationFrame(() => {
      openFrame.current = null;
      setDrawerOpen(true);
    });
  }

  function closeDrawer() {
    setDrawerOpen(false);
    if (openFrame.current !== null) window.cancelAnimationFrame(openFrame.current);
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => {
      setDrawerMounted(false);
      window.requestAnimationFrame(() => menuRef.current?.focus());
    }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 140);
  }

  function handleDrawerKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (!drawerMounted) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeDrawer();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("a,button,[tabindex]:not([tabindex='-1'])"));
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  const homeHref = workspaceHome(identity);
  const nav = [
    { group: "Workspace", links: workspaceNavigation(identity) },
    { group: "Account", links: [
      { href: "/settings", text: "Settings" },
      { href: "/account-security", text: "Account security" },
    ] },
  ];
  const currentLink = nav.flatMap(section => section.links).find(link => workspaceLinkActive(pathname, searchParams.toString(), link.href));

  function renderNavigation(mobile = false) {
    return <>
      <div className={styles.sidebarHeader}>
        {mobile
          ? <button ref={closeRef} className={styles.sidebarToggle} type="button" onClick={closeDrawer} aria-label="Close navigation"><X weight="bold" aria-hidden="true" /></button>
          : <button className={styles.sidebarToggle} type="button" onClick={toggleSidebar} aria-label={collapsed ? "Reveal navigation permanently" : "Hide navigation"} aria-expanded={!collapsed || preview} aria-pressed={!collapsed} title={collapsed ? "Reveal navigation permanently" : "Hide navigation"}><SidebarSimple aria-hidden="true" /></button>}
        <Link href={homeHref} className={styles.brand} aria-label="Dynamic Solvents workspace home" onClick={() => {
          if (mobile) closeDrawer();
        }}>
          <Image src="/dynamic-solvents-logo.png" width={424} height={299} alt="" />
        </Link>
      </div>
      <nav className={styles.navigation} aria-label="Workspace navigation">
        {nav.map(section => <div className={styles.navGroup} key={section.group} aria-label={section.group}>
          <p>{section.group}</p>
          {section.links.map(link => {
            const Icon = navigationIcon(link.href);
            const active = workspaceLinkActive(pathname, searchParams.toString(), link.href);
            return <Link key={link.href} href={link.href} aria-current={active ? "page" : undefined} className={active ? styles.active : undefined} onClick={() => {
              if (mobile) closeDrawer();
            }} title={collapsed && !mobile ? link.text : undefined}>
              <Icon weight={active ? "fill" : "regular"} aria-hidden="true" />
              <span>{link.text}</span>
            </Link>;
          })}
        </div>)}
      </nav>
      <div className={styles.sidebarFoot}>
        <span className={styles.avatar}>{profileInitials(identity.fullName)}</span>
        <div><strong>{identity.fullName}</strong><small>{profileRoleLabel(identity.role)}</small></div>
      </div>
      <div className={styles.signout}><Link href="/logout" aria-label="Sign out"><SignOut aria-hidden="true" /><span>Sign out</span></Link></div>
    </>;
  }

  return <div data-workspace className={`${styles.shell} ${collapsed ? styles.collapsed : ""} ${preview ? styles.preview : ""}`}>
    <aside className={styles.sidebar} inert={drawerMounted}
      onPointerEnter={event => { if (event.pointerType !== "touch") setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onFocusCapture={event => setKeyboardFocused(event.target.matches(":focus-visible"))}
      onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setKeyboardFocused(false); }}>
      {renderNavigation()}
    </aside>
    <div className={styles.main} inert={drawerMounted}>
      <header className={styles.topbar}>
        <div className={styles.mobileBar}>
          <button ref={menuRef} type="button" onClick={openDrawer} aria-label="Open navigation" aria-expanded={drawerOpen}><List aria-hidden="true" /></button>
          <Link href={homeHref} className={styles.mobileBrand} aria-label="Dynamic Solvents workspace home"><Image src="/dynamic-solvents-logo.png" width={424} height={299} alt="" /></Link>
        </div>
        <span className={styles.pageLabel}>{pathname.startsWith("/notifications/") ? "Notifications" : currentLink?.text ?? "Workspace"}</span>
        <WorkspaceSearch workspace={identity.kind}/><div className={styles.topbarActions}><WorkspaceAttention workspace={identity.kind}/>
          <Link href={`/notifications/${identity.kind}`} className={styles.iconButton} aria-label="Notifications"><Bell aria-hidden="true" /></Link>
          <Link href="/settings" className={styles.avatar} aria-label={`Account settings for ${identity.fullName}`}>{profileInitials(identity.fullName)}</Link>
        </div>
      </header>
      <CommandIdentityContext.Provider value={identity.organizationId?{userId:identity.userId,organizationId:identity.organizationId}:null}>{children}</CommandIdentityContext.Provider>
    </div>
    <SubmissionNavigationGuard />
    {drawerMounted && <div className={styles.backdrop} data-open={drawerOpen} onMouseDown={event => { if (event.target === event.currentTarget) closeDrawer(); }}>
      <div className={styles.drawer} data-open={drawerOpen} role="dialog" aria-modal="true" aria-label="Navigation" onKeyDown={handleDrawerKeyDown}>
        {renderNavigation(true)}
      </div>
    </div>}
  </div>;
}
