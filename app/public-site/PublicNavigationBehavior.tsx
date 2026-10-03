"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

type DisclosureKind = "desktop" | "compact-main" | "compact-group";
type Disclosure = {
  details: HTMLDetailsElement;
  summary: HTMLElement;
  panel: HTMLElement;
  kind: DisclosureKind;
  desired: boolean;
  timer?: ReturnType<typeof setTimeout>;
  name: string | null;
  expanded: string | null;
  label: string | null;
  hidden: string | null;
  inert: boolean;
  height: string;
  rows: { element: HTMLElement; delay: string }[];
};

function restoreAttribute(element: HTMLElement, name: string, value: string | null) {
  if (value === null) element.removeAttribute(name);
  else element.setAttribute(name, value);
}

/** One captured header owns disclosure transitions, measurements and their cleanup. */
export function PublicNavigationBehavior({ rootId = "public-header" }: { rootId?: string }) {
  const pathname = usePathname();

  useEffect(() => {
    const header = document.getElementById(rootId);
    if (!header?.matches("[data-public-navigation]")) return;
    const publicRoot = header.closest<HTMLElement>("#public-site");
    const compact = window.matchMedia("(max-width: 1099px), (max-height: 500px)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection;
    const states: Disclosure[] = [];
    let disposed = false;
    let focusTimer: ReturnType<typeof setTimeout> | undefined;

    for (const details of header.querySelectorAll<HTMLDetailsElement>("details[data-public-disclosure]")) {
      const summary = details.querySelector<HTMLElement>(":scope > summary");
      const panel = details.querySelector<HTMLElement>(":scope > [data-public-panel]");
      if (!summary || !panel) continue;
      const rows = Array.from(panel.querySelectorAll<HTMLElement>("[data-public-row]"))
        .filter((row) => row.closest("[data-public-panel]") === panel)
        .map((element, index) => {
          const delay = element.style.getPropertyValue("--ps-nav-row-delay");
          element.style.setProperty("--ps-nav-row-delay", Math.min(index * 30 + 60, 240) + "ms");
          return { element, delay };
        });
      states.push({
        details, summary, panel, rows,
        kind: details.dataset.publicDisclosure as DisclosureKind,
        desired: details.open,
        name: details.getAttribute("name"),
        expanded: summary.getAttribute("aria-expanded"),
        label: summary.getAttribute("aria-label"),
        hidden: panel.getAttribute("aria-hidden"),
        inert: panel.inert,
        height: panel.style.height,
      });
      // Native exclusivity remains the no-JS fallback. Enhancement closes peers gently.
      details.removeAttribute("name");
    }
    const main = states.find((state) => state.kind === "compact-main");
    const canAnimate = () => !reduced.matches && !connection?.saveData && !document.hidden;
    const alive = () => !disposed && header.isConnected;
    const cancel = (state: Disclosure) => {
      if (state.timer !== undefined) clearTimeout(state.timer);
      state.timer = undefined;
    };
    const syncPublicOpen = () => {
      if (!publicRoot || publicRoot.querySelector("[data-public-navigation]") !== header) return;
      const visibleOpen = compact.matches ? main?.details.open : states.some((state) => state.kind === "desktop" && state.details.open);
      if (visibleOpen) publicRoot.dataset.publicNavOpen = "true";
      else publicRoot.removeAttribute("data-public-nav-open");
    };
    const syncAccess = (state: Disclosure, open: boolean) => {
      state.summary.setAttribute("aria-expanded", String(open));
      if (state.kind === "compact-main") state.summary.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
      state.panel.inert = !open;
      state.panel.setAttribute("aria-hidden", String(!open));
    };
    const settle = (state: Disclosure, open: boolean) => {
      cancel(state);
      state.desired = open;
      state.details.open = open;
      state.details.dataset.disclosureState = open ? "open" : "closed";
      state.details.dataset.navSettled = "true";
      state.panel.style.height = state.kind === "compact-group" ? (open ? "auto" : "0px") : state.height;
      state.rows.forEach(({ element }) => { element.dataset.navRowState = open ? "settled" : "closed"; });
      syncAccess(state, open);
      syncPublicOpen();
    };
    const closeChildren = () => {
      for (const state of states) if (state.kind === "compact-group") settle(state, false);
    };
    const close = (state: Disclosure, immediate = false) => {
      if (!state.details.open && !state.desired) return;
      cancel(state);
      state.desired = false;
      syncAccess(state, false);
      if (immediate || !canAnimate()) {
        settle(state, false);
        if (state.kind === "compact-main") closeChildren();
        return;
      }
      if (state.kind === "compact-group") {
        state.panel.style.height = state.panel.getBoundingClientRect().height + "px";
        // Capture the current visual height once, including an interrupted opening.
        void state.panel.offsetHeight;
      }
      state.details.removeAttribute("data-nav-settled");
      state.details.dataset.disclosureState = "closing";
      state.rows.forEach(({ element }) => { element.dataset.navRowState = "closing"; });
      if (state.kind === "compact-group") state.panel.style.height = "0px";
      state.timer = setTimeout(() => {
        if (!alive() || state.desired) return;
        settle(state, false);
        if (state.kind === "compact-main") closeChildren();
      }, state.kind === "compact-group" ? 220 : 200);
    };
    const open = (state: Disclosure) => {
      // Scope peer closing to one desktop row or one compact subgroup level.
      if (state.kind !== "compact-main") {
        for (const peer of states) if (peer !== state && peer.kind === state.kind && peer.desired) close(peer);
      }
      const wasOpen = state.details.open;
      const currentHeight = wasOpen && state.kind === "compact-group" ? state.panel.getBoundingClientRect().height : 0;
      cancel(state);
      state.desired = true;
      state.details.open = true;
      syncAccess(state, true);
      state.details.removeAttribute("data-nav-settled");
      state.rows.forEach(({ element }) => element.removeAttribute("data-nav-focused"));
      if (!canAnimate()) {
        settle(state, true);
        return;
      }
      if (!wasOpen) {
        state.details.dataset.disclosureState = "preparing";
        state.rows.forEach(({ element }) => { element.dataset.navRowState = "closed"; });
      }
      if (state.kind === "compact-group") state.panel.style.height = currentHeight + "px";
      // Establish the opening origin, or the current interrupted state, before reversal.
      void state.panel.offsetHeight;
      state.details.dataset.disclosureState = "opening";
      state.rows.forEach(({ element }) => { element.dataset.navRowState = "opening"; });
      if (state.kind === "compact-group") state.panel.style.height = state.panel.scrollHeight + "px";
      syncPublicOpen();
      state.timer = setTimeout(() => {
        if (!alive() || !state.desired) return;
        state.timer = undefined;
        state.details.dataset.disclosureState = "open";
        if (state.kind === "compact-group") state.panel.style.height = "auto";
      }, 300);
    };
    const closeAll = (immediate = false) => {
      if (immediate) {
        states.forEach((state) => settle(state, false));
        return;
      }
      // Keep child composition intact during the main panel's short exit.
      states.filter((state) => state.kind !== "compact-group").forEach((state) => close(state));
      if (!main?.details.open) closeChildren();
    };
    const stateFor = (element: Element | null) => states.find((state) => state.details === element);
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const summary = target?.closest("summary");
      const state = summary?.parentElement ? stateFor(summary.parentElement) : undefined;
      if (state && event.button === 0) {
        event.preventDefault();
        if (state.desired) close(state);
        else open(state);
      } else if (target?.closest("a[href]")) {
        // Do not intercept or delay Link/native navigation, including modified clicks.
        closeAll();
      }
    };
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !header.contains(event.target)) closeAll();
    };
    const onFocusIn = (event: FocusEvent) => {
      if (focusTimer !== undefined) clearTimeout(focusTimer);
      focusTimer = undefined;
      const target = event.target instanceof Element ? event.target : null;
      let details = target?.closest("details[data-public-disclosure]") ?? null;
      while (details) {
        const state = stateFor(details);
        if (state?.desired) settle(state, true);
        details = details.parentElement?.closest("details[data-public-disclosure]") ?? null;
      }
      target?.closest("[data-public-row]")?.setAttribute("data-nav-focused", "true");
    };
    const onFocusOut = (event: FocusEvent) => {
      // Chrome can briefly make body active between focusout and focusin. Use the
      // destination first so internal focus transfers cannot inert the next click.
      if (event.relatedTarget instanceof Node) {
        if (!header.contains(event.relatedTarget)) closeAll();
        return;
      }
      if (focusTimer !== undefined) clearTimeout(focusTimer);
      focusTimer = setTimeout(() => {
        focusTimer = undefined;
        if (alive() && !header.contains(document.activeElement)) closeAll();
      }, 0);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const target = event.target instanceof Element ? event.target : null;
      const nearest = stateFor(target?.closest("details[data-public-disclosure]") ?? null);
      const state = states.find((candidate) => candidate.kind === "compact-group" && candidate.desired && compact.matches)
        ?? (nearest?.desired ? nearest : undefined)
        ?? states.find((candidate) => candidate.desired && (compact.matches ? candidate.kind === "compact-main" : candidate.kind === "desktop"));
      if (!state) return;
      event.preventDefault();
      state.summary.focus();
      close(state);
    };
    const onScroll = () => header.classList.toggle("ps-header-scrolled", window.scrollY >= 48);
    const onBreakpoint = () => closeAll(true);
    const onResize = () => {
      for (const state of states) {
        if (state.kind === "compact-group" && state.details.open) settle(state, state.desired);
      }
    };
    const onPreference = () => {
      header.dataset.publicNavMotion = canAnimate() ? "on" : "off";
      if (!canAnimate()) states.forEach((state) => settle(state, state.desired));
    };
    const onNativeToggle = (event: Event) => {
      const state = stateFor(event.target instanceof Element ? event.target : null);
      if (!state || !alive()) return;
      if (state.details.open === state.desired || state.details.dataset.disclosureState === "closing") return;
      if (state.details.open) open(state);
      else { settle(state, false); if (state.kind === "compact-main") closeChildren(); }
    };

    states.forEach((state) => { settle(state, state.desired); state.details.addEventListener("toggle", onNativeToggle); });
    onPreference();
    header.classList.add("ps-header-enhanced", "ps-navigation-enhanced");
    onScroll();
    header.addEventListener("click", onClick);
    header.addEventListener("focusin", onFocusIn);
    header.addEventListener("focusout", onFocusOut);
    header.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("visibilitychange", onPreference);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    compact.addEventListener("change", onBreakpoint);
    reduced.addEventListener("change", onPreference);
    connection?.addEventListener("change", onPreference);

    return () => {
      disposed = true;
      if (focusTimer !== undefined) clearTimeout(focusTimer);
      header.removeEventListener("click", onClick);
      header.removeEventListener("focusin", onFocusIn);
      header.removeEventListener("focusout", onFocusOut);
      header.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("visibilitychange", onPreference);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      compact.removeEventListener("change", onBreakpoint);
      reduced.removeEventListener("change", onPreference);
      connection?.removeEventListener("change", onPreference);
      states.forEach((state) => {
        cancel(state);
        state.details.removeEventListener("toggle", onNativeToggle);
        state.details.open = false;
        state.details.removeAttribute("data-disclosure-state");
        state.details.removeAttribute("data-nav-settled");
        restoreAttribute(state.details, "name", state.name);
        restoreAttribute(state.summary, "aria-expanded", state.expanded);
        restoreAttribute(state.summary, "aria-label", state.label);
        restoreAttribute(state.panel, "aria-hidden", state.hidden);
        state.panel.inert = state.inert;
        state.panel.style.height = state.height;
        state.rows.forEach(({ element, delay }) => {
          if (delay) element.style.setProperty("--ps-nav-row-delay", delay);
          else element.style.removeProperty("--ps-nav-row-delay");
          element.removeAttribute("data-nav-focused");
          element.removeAttribute("data-nav-row-state");
        });
      });
      header.classList.remove("ps-header-enhanced", "ps-navigation-enhanced", "ps-header-scrolled");
      header.removeAttribute("data-public-nav-motion");
      if (publicRoot?.querySelector("[data-public-navigation]") === header) publicRoot.removeAttribute("data-public-nav-open");
    };
  }, [pathname, rootId]);

  return null;
}
