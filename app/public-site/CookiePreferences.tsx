"use client";

import { CaretDown, X } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { PublicLink } from "./PublicLink";
import { hasPublicFeedback } from "./PublicNavigationPending";

const STORAGE_KEY = "ds.cookie-choice.v1";
const NOTICE_VERSION = "2026-10-02-essential-only";
const LIFETIME_MS = 180 * 24 * 60 * 60 * 1000;
type Choice = "acknowledged" | "optional-declined";
type ChoiceRecord = { schemaVersion: 1; noticeVersion: typeof NOTICE_VERSION; choice: Choice; expiresAt: number };

// Only a notice decision survives client navigation. No identity or private storage is read.
let memoryChoice: ChoiceRecord | null = null;
// Set only in a readable client frame. Internal route remounts reuse this document's deadline.
let noticeDeadline: number | null = null;

function validRecord(value: unknown): value is ChoiceRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<ChoiceRecord>;
  return record.schemaVersion === 1 && record.noticeVersion === NOTICE_VERSION
    && (record.choice === "acknowledged" || record.choice === "optional-declined")
    && typeof record.expiresAt === "number" && Number.isFinite(record.expiresAt)
    && record.expiresAt > Date.now();
}

function readChoice(): ChoiceRecord | null {
  let stored: string | null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    // Browsing and essential features remain available when storage is disabled.
    return validRecord(memoryChoice) ? memoryChoice : null;
  }
  if (stored) {
    try {
      const parsed: unknown = JSON.parse(stored);
      if (validRecord(parsed)) {
        memoryChoice = { schemaVersion: 1, noticeVersion: NOTICE_VERSION, choice: parsed.choice, expiresAt: parsed.expiresAt };
        return memoryChoice;
      }
    } catch { /* Corrupt records cannot acknowledge the current notice. */ }
    memoryChoice = null;
    return null;
  }
  return validRecord(memoryChoice) ? memoryChoice : null;
}

function NoticeCopy() {
  return <>
    <p>This site uses essential cookies and storage where needed for sign-in and secure features. We do not use analytics or advertising cookies.</p>
    <p>Accept acknowledges this notice. Decline records that you do not want optional cookies. Both choices keep essential features available and do not permit future tracking.</p>
  </>;
}

export function CookiePreferences({ rootId = "public-site" }: { rootId?: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const noticeRef = useRef<HTMLElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const rootRef = useRef<HTMLElement | null>(null);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dialogExitRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [ready, setReady] = useState(false);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [noticeExiting, setNoticeExiting] = useState(false);
  const [noticeEntered, setNoticeEntered] = useState(false);
  const [tucked, setTucked] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  function closeSettings() {
    const dialog = dialogRef.current;
    if (!dialog?.open) return;
    // Reveal a notice-owned trigger before native focus return; React commits the
    // matching state immediately after this event. Navigation/loading keeps priority.
    if (!tucked && noticeRef.current) noticeRef.current.hidden = false;
    setSettingsOpen(false);
    dialog.close();
    // Native modal closure releases focus/input immediately; the visual exit is CSS-only.
    if (returnFocusRef.current?.isConnected) returnFocusRef.current.focus({ preventScroll: true });
  }

  function choose(nextChoice: Choice) {
    const record: ChoiceRecord = { schemaVersion: 1, noticeVersion: NOTICE_VERSION, choice: nextChoice, expiresAt: Date.now() + LIFETIME_MS };
    memoryChoice = record;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(record)); } catch { /* In-memory fallback is sufficient for this visit. */ }
    setChoice(nextChoice);
    if (dialogRef.current?.open && returnFocusRef.current?.closest(".ps-cookie-notice")) {
      returnFocusRef.current = rootRef.current?.querySelector<HTMLElement>(".ps-footer [data-cookie-settings]") ?? null;
    }
    if (!dialogRef.current?.open) {
      setNoticeExiting(true);
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
      const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 160;
      exitTimerRef.current = setTimeout(() => { setNoticeExiting(false); exitTimerRef.current = null; }, duration);
    }
    closeSettings();
  }

  useEffect(() => {
    const root = document.getElementById(rootId);
    const dialog = dialogRef.current;
    if (!root || !dialog) return;
    rootRef.current = root;
    let disposed = false;
    let deadlineTimer: ReturnType<typeof setTimeout> | null = null;
    const readableFrame = requestAnimationFrame(() => {
      if (disposed) return;
      const stored = readChoice();
      setChoice(stored?.choice ?? null);
      noticeDeadline ??= performance.now() + 5000;
      deadlineTimer = setTimeout(() => { if (!disposed) setReady(true); }, Math.max(0, noticeDeadline - performance.now()));
    });
    const updateCoordination = () => {
      const hidden = root.dataset.publicLoading === "true" || root.dataset.publicNavOpen === "true"
        || !!root.querySelector(".ps-mobile-menu[open]") || hasPublicFeedback(root);
      setTucked(hidden);
    };
    const observer = new MutationObserver(updateCoordination);
    observer.observe(root, { attributes: true, subtree: true, childList: true, characterData: true, attributeFilter: ["data-public-loading", "data-public-nav-open", "open", "class"] });
    // Defer the initial DOM-derived update rather than changing state during hydration.
    queueMicrotask(() => { if (!disposed) updateCoordination(); });

    const openPreferences = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const trigger = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-cookie-settings]") : null;
      if (!trigger || !root.contains(trigger) || typeof dialog.showModal !== "function") return;
      event.preventDefault();
      if (dialogExitRef.current) { clearTimeout(dialogExitRef.current); dialogExitRef.current = null; }
      returnFocusRef.current = trigger;
      root.dataset.cookieSettingsOpen = "true";
      setSettingsOpen(true);
      if (!dialog.open) dialog.showModal();
    };
    const afterClose = () => {
      if (returnFocusRef.current?.isConnected) returnFocusRef.current.focus({ preventScroll: true });
      if (dialogExitRef.current) clearTimeout(dialogExitRef.current);
      const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 160;
      dialogExitRef.current = setTimeout(() => {
        if (disposed || dialog.open) return;
        delete root.dataset.cookieSettingsOpen;
        setSettingsOpen(false);
        dialogExitRef.current = null;
      }, duration);
    };
    const storageChanged = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY && event.key !== null) return;
      // A successful cross-tab removal invalidates the memory fallback as well.
      if (event.newValue === null) memoryChoice = null;
      const stored = readChoice();
      setChoice(stored?.choice ?? null);
    };
    // Capture before Link's navigation callback; a deliberately opened modal keeps its fallback href.
    root.addEventListener("click", openPreferences, true);
    dialog.addEventListener("close", afterClose);
    window.addEventListener("storage", storageChanged);
    return () => {
      disposed = true;
      cancelAnimationFrame(readableFrame);
      if (deadlineTimer) clearTimeout(deadlineTimer);
      observer.disconnect();
      root.removeEventListener("click", openPreferences, true);
      dialog.removeEventListener("close", afterClose);
      window.removeEventListener("storage", storageChanged);
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
      if (dialogExitRef.current) clearTimeout(dialogExitRef.current);
      if (dialog.open) dialog.close();
      delete root.dataset.cookieSettingsOpen;
      rootRef.current = null;
    };
  }, [rootId]);

  useEffect(() => {
    if (!ready || choice || tucked || settingsOpen) {
      if (!noticeExiting) {
        let disposed = false;
        queueMicrotask(() => { if (!disposed) setNoticeEntered(false); });
        return () => { disposed = true; };
      }
      return;
    }
    // Two frames guarantee a painted entry state without relying on @starting-style.
    let secondFrame = 0;
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(() => setNoticeEntered(true));
    });
    return () => { cancelAnimationFrame(firstFrame); cancelAnimationFrame(secondFrame); };
  }, [ready, choice, tucked, settingsOpen, noticeExiting]);

  const choices = <div className="ps-cookie-actions">
    <button type="button" className="ps-cookie-choice" onClick={() => choose("acknowledged")}>Accept</button>
    <button type="button" className="ps-cookie-choice" onClick={() => choose("optional-declined")}>Decline</button>
  </div>;

  return <>
    {ready && (!choice || noticeExiting) && <aside ref={noticeRef} className="ps-cookie-notice" aria-labelledby="ps-cookie-notice-title"
      hidden={tucked || settingsOpen} data-state={noticeExiting ? "closing" : noticeEntered ? "open" : "entering"} inert={noticeExiting || undefined} aria-hidden={noticeExiting || undefined}>
      <h2 id="ps-cookie-notice-title">Essential cookies only</h2>
      <p>Accept acknowledges this notice. Decline refuses optional cookies. Neither choice enables tracking.</p>
      {choices}
      <div className="ps-cookie-notice-links">
        <PublicLink className="ps-cookie-text-link" href="/legal/cookies#cookie-settings" data-cookie-settings>Cookie settings</PublicLink>
        <span aria-hidden="true">·</span>
        <PublicLink className="ps-cookie-text-link" href="/legal/cookies">Cookie policy</PublicLink>
      </div>
    </aside>}
    <dialog ref={dialogRef} className="ps-cookie-settings" aria-labelledby="ps-cookie-settings-title"
      onCancel={(event) => { event.preventDefault(); closeSettings(); }}>
      <div className="ps-cookie-settings-heading">
        <h2 id="ps-cookie-settings-title">Cookie settings</h2>
        <button type="button" className="ps-cookie-close" aria-label="Close settings" onClick={closeSettings}><X aria-hidden="true" size={24} /></button>
      </div>
      <NoticeCopy />
      <details className="ps-cookie-essential">
        <summary><span>Essential functions <span>Always active when needed</span></span><CaretDown size={16} aria-hidden="true" /></summary>
        <p>Essential storage supports sign-in and secure features when you use them. Blocking it in your browser may affect those functions.</p>
      </details>
      <p>No optional cookies are enabled.</p>
      {choice && <p className="ps-cookie-current">{choice === "acknowledged" ? "Your current choice: notice acknowledged." : "Your current choice: optional cookies declined."}</p>}
      {choices}
      <button type="button" className="ps-cookie-text-link" onClick={closeSettings}>Close settings</button>
    </dialog>
  </>;
}
