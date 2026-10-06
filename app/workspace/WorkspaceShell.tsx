"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Bell,
  Briefcase,
  ChartLineUp,
  ChatCircleDots,
  Database,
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
import { profileInitials, profileRoleLabel } from "../../lib/profile/validation";
import type { WorkspaceIdentity } from "../../lib/profile/server";
import styles from "./workspace.module.css";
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
  if (href === "/operations") return ICONS.overview;
  if (href === "/operations/tools") return ICONS.tools;
  if (href.startsWith("/operations/enquiries")) return ICONS.enquiries;
  if (href.startsWith("/operations/sources")) return ICONS.sources;
  if (href === "/operations/fleet") return ICONS.fleet;
  if (href === "/operations/notifications") return ICONS.notifications;
  if (href === "/assignments/manage") return ICONS.external;
  if (href === "/operations/director") return ICONS.director;
  if (href === "/operations/careers") return ICONS.careers;
  if (href === "/client") return ICONS.client;
  if (href === "/assignments") return ICONS.assignments;
  if (href === "/settings") return ICONS.settings;
  return ICONS.security;
}

function isActiveLink(pathname: string, href: string) {
  if (href === "/operations") return pathname === href || pathname.startsWith("/operations/jobs/");
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function WorkspaceShell({ identity, children }: { identity: WorkspaceIdentity; children: React.ReactNode }) {
  const pathname = usePathname();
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

  const homeHref = identity.kind === "staff" ? "/operations" : identity.kind === "client" ? "/client" : "/assignments";
  const nav = identity.kind === "staff"
    ? [
        { group: "Workspace", links: [
          { href: "/operations", text: "Work" },
          { href: "/operations/tools", text: "Tools & access" },
          { href: "/operations/enquiries", text: "Enquiries" },
          { href: "/operations/sources", text: "Sources & evidence" },
          { href: "/operations/fleet", text: "Fleet" },
          { href: "/operations/notifications", text: "Alerts" },
          ...(identity.capabilities.canViewExternalAccounts ? [{ href: "/assignments/manage", text: "External accounts" }] : []),
          ...(identity.capabilities.canViewDirectorOverview ? [{ href: "/operations/director", text: "Director overview" }] : []),
          ...(identity.capabilities.canManageCareers ? [{ href: "/operations/careers", text: "Careers" }] : []),
        ] },
        { group: "Account", links: [
          { href: "/settings", text: "Settings" },
          { href: "/account-security", text: "Account security" },
        ] },
      ]
    : identity.kind === "client"
      ? [
          { group: "Workspace", links: [{ href: "/client", text: "Client portal" }] },
          { group: "Account", links: [{ href: "/settings", text: "Settings" }, { href: "/account-security", text: "Account security" }] },
        ]
      : [
          { group: "Workspace", links: [{ href: "/assignments", text: "Assignments" }] },
          { group: "Account", links: [{ href: "/settings", text: "Settings" }, { href: "/account-security", text: "Account security" }] },
        ];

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
            const active = isActiveLink(pathname, link.href);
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
      <form action="/api/auth/logout" method="post" className={styles.signout}><button type="submit" aria-label="Sign out"><SignOut aria-hidden="true" /><span>Sign out</span></button></form>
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
      <div className={styles.mobileBar}>
        <button ref={menuRef} type="button" onClick={openDrawer} aria-label="Open navigation" aria-expanded={drawerOpen}><List aria-hidden="true" /></button>
      </div>
      {children}
    </div>
    <SubmissionNavigationGuard />
    {drawerMounted && <div className={styles.backdrop} data-open={drawerOpen} onMouseDown={event => { if (event.target === event.currentTarget) closeDrawer(); }}>
      <div className={styles.drawer} data-open={drawerOpen} role="dialog" aria-modal="true" aria-label="Navigation" onKeyDown={handleDrawerKeyDown}>
        {renderNavigation(true)}
      </div>
    </div>}
  </div>;
}
