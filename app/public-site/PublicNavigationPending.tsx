"use client";

import { usePathname } from "next/navigation";
import { createPortal } from "react-dom";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

type PendingToken = { key: symbol; id: number; destination: string };
type PendingOwner = { arm: (destination: string) => PendingToken; report: (token: PendingToken, pending: boolean) => void; cancel: () => void };
const PendingContext = createContext<PendingOwner | null>(null);
let nextTokenId = 0;

export function usePublicPendingOwner() { return useContext(PendingContext); }

/** Functional feedback keeps its reading space while decorative surfaces stand aside. */
export function hasPublicFeedback(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLElement>("#public-main [role='alert'], #public-main .form-status.error, #public-main .form-status.success, #public-main .ps-application-status"))
    .some(element => !!element.textContent?.trim() && element.getClientRects().length > 0);
}

type Connection = EventTarget & { saveData?: boolean };
function connection(): Connection | undefined { return (navigator as Navigator & { connection?: Connection }).connection; }

/** Only the truck rotates. The road and genuine centre mark remain stationary. */
function LoadingSurface({ visible, tokenId }: { visible: boolean; tokenId: number }) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const surface = surfaceRef.current;
    if (!surface) return;
    const preferences = matchMedia("(prefers-reduced-motion: reduce)");
    const network = connection();
    const update = () => {
      surface.dataset.motion = preferences.matches || network?.saveData ? "static" : "orbit";
      surface.dataset.paused = String(document.hidden || !visible);
    };
    update();
    preferences.addEventListener("change", update);
    network?.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      preferences.removeEventListener("change", update);
      network?.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [visible]);

  return <div ref={surfaceRef} className="ps-navigation-loading" hidden={!visible}
    data-loading-token={tokenId} data-motion="static" data-paused="true" role="status" aria-live="polite" aria-atomic="true">
    <svg className="ps-loader-art" viewBox="0 0 360 360" aria-hidden="true" focusable="false">
      <circle className="ps-loader-road" cx="180" cy="180" r="142" />
      <circle className="ps-loader-road-line" cx="180" cy="180" r="142" />
      <image className="ps-loader-logo" href="/dynamic-solvents-logo.png" x="101" y="124" width="158" height="112" />
      <g className="ps-loader-orbit" data-loader-truck-orbit>
        <g className="ps-loader-truck" transform="translate(180 38)">
          <path className="ps-loader-wheels" d="M-17 -11 H-9 V-8 H-17 Z M-17 8 H-9 V11 H-17 Z M10 -11 H17 V-8 H10 Z M10 8 H17 V11 H10 Z" />
          <rect className="ps-loader-trailer" x="-22" y="-8" width="31" height="16" rx="1.5" />
          <path className="ps-loader-trailer-rule" d="M-18 -6 V6 M5 -6 V6" />
          <image href="/dynamic-solvents-logo.png" x="-14" y="-5.5" width="16" height="11" />
          <path className="ps-loader-cabin" d="M11 -8 H17 Q22 -8 22 -3 V3 Q22 8 17 8 H11 Z" />
          <path className="ps-loader-windshield" d="M17 -5 H19 V5 H17 Z" />
          <path className="ps-loader-lights" d="M22 -5 V-3 M22 3 V5" />
        </g>
      </g>
    </svg>
    <span className="ps-loader-status">Loading</span>
  </div>;
}

/** An intent never creates a loader without Link's real pending=true. */
export function PublicNavigationPending({ children, rootId = "public-site" }: { children: ReactNode; rootId?: string }) {
  const pathname = usePathname();
  const mountedRef = useRef(true);
  const latestRef = useRef<PendingToken | null>(null);
  const activeRef = useRef<PendingToken | null>(null);
  const [active, setActive] = useState<PendingToken | null>(null);
  const [presentation, setPresentation] = useState<PendingToken | null>(null);
  const [obstructed, setObstructed] = useState(false);

  const cancel = useCallback(() => {
    latestRef.current = null;
    activeRef.current = null;
    if (mountedRef.current) { setActive(null); setPresentation(null); }
  }, []);
  const arm = useCallback((destination: string) => {
    const token = { key: Symbol("public-navigation"), id: ++nextTokenId, destination };
    latestRef.current = token;
    return token;
  }, []);
  const report = useCallback((token: PendingToken, pending: boolean) => {
    if (!mountedRef.current) return;
    if (pending && latestRef.current?.key === token.key) {
      activeRef.current = token;
      setActive(token);
    } else if (!pending && activeRef.current?.key === token.key) {
      activeRef.current = null;
      setActive(null);
      setPresentation(null);
    }
  }, []);
  const owner = useMemo(() => ({ arm, report, cancel }), [arm, report, cancel]);

  useEffect(() => {
    mountedRef.current = true;
    cancel();
    window.addEventListener("popstate", cancel);
    return () => {
      window.removeEventListener("popstate", cancel);
      mountedRef.current = false;
      latestRef.current = null;
      activeRef.current = null;
    };
  }, [pathname, cancel]);

  useEffect(() => {
    const root = document.getElementById(rootId);
    if (!root) return;
    const update = () => setObstructed(root.dataset.cookieSettingsOpen === "true" || root.dataset.publicNavOpen === "true" || !!root.querySelector(".ps-mobile-menu[open]") || hasPublicFeedback(root));
    let disposed = false;
    queueMicrotask(() => { if (!disposed) update(); });
    const observer = new MutationObserver(update);
    observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["data-cookie-settings-open", "data-public-nav-open", "open", "class"] });
    return () => { disposed = true; observer.disconnect(); };
  }, [rootId, pathname]);

  useEffect(() => {
    const root = document.getElementById(rootId);
    if (!active || !root) return;
    root.dataset.publicPending = "true";
    root.dataset.publicPendingToken = String(active.id);
    const reveal = setTimeout(() => {
      if (mountedRef.current && activeRef.current?.key === active.key) setPresentation(active);
    }, 300);
    return () => {
      clearTimeout(reveal);
      if (root.dataset.publicPendingToken === String(active.id)) {
        delete root.dataset.publicPending;
        delete root.dataset.publicPendingToken;
      }
    };
  }, [active, rootId]);

  const shown = !!presentation && active?.key === presentation.key && !obstructed;
  useEffect(() => {
    const root = document.getElementById(rootId);
    if (!root || !shown) return;
    const previousInert = root.inert;
    const previousBusy = root.getAttribute("aria-busy");
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousPathname = pathname;
    root.dataset.publicLoading = "true";
    root.inert = true;
    root.setAttribute("aria-busy", "true");
    document.body.style.overflow = "hidden";
    return () => {
      delete root.dataset.publicLoading;
      root.inert = previousInert;
      if (previousBusy === null) root.removeAttribute("aria-busy");
      else root.setAttribute("aria-busy", previousBusy);
      document.body.style.overflow = previousOverflow;
      // Cancellation restores a connected trigger; committed routes keep native focus.
      if (location.pathname === previousPathname && previousFocus?.isConnected
        && document.activeElement === document.body) previousFocus.focus({ preventScroll: true });
    };
  }, [shown, rootId, pathname]);

  return <PendingContext.Provider value={owner}>
    {children}
    {presentation && active?.key === presentation.key && typeof document !== "undefined"
      && createPortal(<LoadingSurface key={presentation.id} tokenId={presentation.id} visible={shown} />, document.body)}
  </PendingContext.Provider>;
}
