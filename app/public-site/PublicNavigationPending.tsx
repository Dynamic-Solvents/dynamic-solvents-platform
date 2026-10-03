"use client";

import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { gsap as GsapType } from "gsap";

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

const LOADER_PATH = "M72 322 H154 Q174 322 174 302 V296 Q174 276 194 276 H366 Q386 276 386 296 V314 Q386 334 406 334 H488";
const LOADER_TRAVEL = "M72 322 H154 Q174 322 174 302 V296 Q174 276 194 276 H280";

type Connection = EventTarget & { saveData?: boolean };
function connection(): Connection | undefined { return (navigator as Navigator & { connection?: Connection }).connection; }
function motionDisabled() { return matchMedia("(prefers-reduced-motion: reduce)").matches || !!connection()?.saveData || document.hidden; }

function LoadingSurface({ kind, visible, tokenId }: { kind: "compact" | "full"; visible: boolean; tokenId: number }) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const settledRef = useRef(false);
  const workRef = useRef<ReturnType<typeof GsapType.context> | null>(null);
  const timelineRef = useRef<ReturnType<typeof GsapType.timeline> | null>(null);

  useEffect(() => {
    const surface = surfaceRef.current;
    if (!surface) return;
    const route = surface.querySelector<SVGPathElement>("[data-loader-route]");
    const travel = surface.querySelector<SVGPathElement>("[data-loader-travel]");
    const parcel = surface.querySelector<SVGGElement>("[data-loader-parcel]");
    if (!route || !travel || !parcel) return;
    let disposed = false;
    const settle = () => {
      const timeline = timelineRef.current;
      timelineRef.current = null;
      if (timeline) { timeline.eventCallback("onComplete", null); timeline.progress(1).kill(); }
      route.style.strokeDasharray = "none";
      route.style.strokeDashoffset = "0";
      parcel.setAttribute("transform", "translate(280 276)");
      surface.dataset.stage = "settled";
      settledRef.current = true;
    };
    const preferences = matchMedia("(prefers-reduced-motion: reduce)");
    const onPreference = () => { if (motionDisabled()) settle(); };
    preferences.addEventListener("change", onPreference);
    connection()?.addEventListener("change", onPreference);
    document.addEventListener("visibilitychange", onPreference);
    if (!visible || motionDisabled() || settledRef.current) {
      settle();
    } else {
      void import("gsap").then(({ gsap }) => {
        if (disposed || !surface.isConnected || surfaceRef.current !== surface || motionDisabled() || settledRef.current) return;
        workRef.current = gsap.context(() => {
          const length = route.getTotalLength();
          const travelLength = travel.getTotalLength();
          const position = { progress: 0 };
          gsap.set(route, { strokeDasharray: length, strokeDashoffset: length });
          parcel.setAttribute("transform", "translate(72 322)");
          surface.dataset.stage = "playing";
          const timeline = gsap.timeline({ onComplete: settle });
          timelineRef.current = timeline;
          timeline.to(route, { strokeDashoffset: 0, duration: 0.6, ease: "power2.out" }, 0.12);
          timeline.to(position, { progress: 1, duration: 1, ease: "power1.inOut", onUpdate: () => {
            if (disposed) return;
            const point = travel.getPointAtLength(travelLength * position.progress);
            parcel.setAttribute("transform", `translate(${point.x} ${point.y})`);
          } }, 0.3);
          timeline.to({}, { duration: 0.5 }, 1.3);
        }, surface);
      }).catch(() => { if (!disposed) settle(); });
    }
    return () => {
      disposed = true;
      preferences.removeEventListener("change", onPreference);
      connection()?.removeEventListener("change", onPreference);
      document.removeEventListener("visibilitychange", onPreference);
      settle();
      workRef.current?.revert();
      workRef.current = null;
      parcel.setAttribute("transform", "translate(280 276)");
    };
  }, [visible, tokenId]);

  return <div ref={surfaceRef} className={`ps-navigation-loading ps-navigation-loading--${kind}`} hidden={!visible}
    data-loading-token={tokenId} data-stage="settled" role="status" aria-live="polite" aria-atomic="true">
    <svg className="ps-loader-art" viewBox="0 0 560 440" aria-hidden="true" focusable="false">
      <image href="/dynamic-solvents-logo.png" x="168" y="72" width="224" height="158" />
      <path data-loader-route d={LOADER_PATH} />
      <path data-loader-travel d={LOADER_TRAVEL} visibility="hidden" />
      <circle cx="72" cy="322" r="4.5" /><circle cx="280" cy="276" r="4.5" /><circle cx="488" cy="334" r="4.5" />
      <g data-loader-parcel transform="translate(280 276)"><rect x="-12" y="-9" width="24" height="18" rx="1.5" /><path d="M-7 -6 V6 M-2 -6 V6 M3 -6 V6 M8 -6 V6" /></g>
    </svg>
    <p>Loading page</p>
  </div>;
}

/** A public-only owner. An intent never creates a loader without Link's real pending=true. */
export function PublicNavigationPending({ children, rootId = "public-site" }: { children: ReactNode; rootId?: string }) {
  const pathname = usePathname();
  const mountedRef = useRef(true);
  const latestRef = useRef<PendingToken | null>(null);
  const activeRef = useRef<PendingToken | null>(null);
  const [active, setActive] = useState<PendingToken | null>(null);
  const [presentation, setPresentation] = useState<{ token: PendingToken; kind: "compact" | "full" } | null>(null);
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
    // A committed route releases old work even when its Link survives reconciliation.
    cancel();
    return () => { mountedRef.current = false; latestRef.current = null; activeRef.current = null; };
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
    let largeLimit: ReturnType<typeof setTimeout> | null = null;
    const reveal = setTimeout(() => {
      if (!mountedRef.current || activeRef.current?.key !== active.key) return;
      const main = root.querySelector<HTMLElement>("#public-main");
      const mainStyle = main ? getComputedStyle(main) : null;
      const useful = !!main?.textContent?.trim() && !main.hidden && main.getAttribute("aria-hidden") !== "true"
        && mainStyle?.display !== "none" && mainStyle?.visibility !== "hidden";
      setPresentation({ token: active, kind: useful ? "compact" : "full" });
      if (!useful) largeLimit = setTimeout(() => {
        if (!mountedRef.current || activeRef.current?.key !== active.key) return;
        setPresentation((current) => current?.token.key === active.key ? { ...current, kind: "compact" } : current);
      }, 8000);
    }, 300);
    return () => {
      clearTimeout(reveal);
      if (largeLimit) clearTimeout(largeLimit);
      if (root.dataset.publicPendingToken === String(active.id)) {
        delete root.dataset.publicPending;
        delete root.dataset.publicPendingToken;
      }
    };
  }, [active, rootId]);

  const shown = !!presentation && active?.key === presentation.token.key && !obstructed;
  useEffect(() => {
    const root = document.getElementById(rootId);
    if (!root) return;
    if (shown) root.dataset.publicLoading = "true";
    else delete root.dataset.publicLoading;
    return () => { delete root.dataset.publicLoading; };
  }, [shown, rootId]);

  return <PendingContext.Provider value={owner}>
    {children}
    {presentation && active?.key === presentation.token.key && <LoadingSurface key={presentation.token.id} tokenId={presentation.token.id} kind={presentation.kind} visible={shown} />}
  </PendingContext.Provider>;
}
