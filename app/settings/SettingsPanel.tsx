"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, CheckCircle, SidebarSimple } from "@phosphor-icons/react";
import type { WorkspaceIdentity } from "../../lib/profile/server";
import { parseProfileInput, profileInitials, profileRoleLabel } from "../../lib/profile/validation";
import { safeWorkspaceReturnPath } from "../../lib/account-security/policy";
import { saveProfile, type ProfileActionState } from "./actions";
import styles from "./settings.module.css";
import finish from "./settings-finish.module.css";

type Section = "profile" | "security" | "preferences";
const SIDEBAR_EVENT = "dynamic-solvents-sidebar-change";
function subscribePreference(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(SIDEBAR_EVENT, callback);
  return () => { window.removeEventListener("storage", callback); window.removeEventListener(SIDEBAR_EVENT, callback); };
}

export function SettingsPanel({ identity }: { identity: WorkspaceIdentity }) {
  const router = useRouter();
  const params = useSearchParams();
  const section: Section = params.get("section") === "security" ? "security" : params.get("section") === "preferences" ? "preferences" : "profile";
  const home = identity.kind === "staff" ? "/operations" : identity.kind === "client" ? "/client" : "/assignments";
  const nextValue = params.get("next");
  const returnPath = nextValue ? safeWorkspaceReturnPath(nextValue) : home;
  const safeReturn = returnPath.startsWith("/settings") ? home : returnPath;
  const sidebarKey = "dynamic-solvents-sidebar-hidden:" + identity.userId;
  const collapsed = useSyncExternalStore(subscribePreference, () => {
    try { return window.localStorage.getItem(sidebarKey) === "true"; }
    catch { return false; }
  }, () => false);
  const [preferenceMessage, setPreferenceMessage] = useState("");
  const [preferenceError, setPreferenceError] = useState(false);
  const [savedProfile, setSavedProfile] = useState({ fullName: identity.fullName, phone: identity.phone });
  const [profile, setProfile] = useState(savedProfile);
  const [leavingFor, setLeavingFor] = useState<string | null>(null);
  const leaveDialog = useRef<HTMLDialogElement>(null);
  const [state, action, pending] = useActionState(async (previous: ProfileActionState, formData: FormData) => {
    try {
      const result = await saveProfile(previous, formData);
      if (result.saved) {
        const parsed = parseProfileInput({ fullName: formData.get("fullName"), phone: formData.get("phone") });
        if (parsed) { setSavedProfile(parsed); setProfile(parsed); }
        router.refresh();
      }
      return result;
    } catch {
      return { saved: false, message: "The connection failed. Your changes are still here. Try saving again." };
    }
  }, {} as ProfileActionState);
  const dirty = profile.fullName !== savedProfile.fullName || profile.phone !== savedProfile.phone;

  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    const guardNavigation = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const target = new URL(anchor.href, window.location.href);
      if (target.origin !== window.location.origin || target.href === window.location.href || (target.pathname === window.location.pathname && target.search === window.location.search)) return;
      event.preventDefault();
      event.stopPropagation();
      setLeavingFor(target.pathname + target.search + target.hash);
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", guardNavigation, true);
    return () => { window.removeEventListener("beforeunload", beforeUnload); document.removeEventListener("click", guardNavigation, true); };
  }, [dirty]);

  useEffect(() => {
    const dialog = leaveDialog.current;
    if (leavingFor && dialog && !dialog.open) dialog.showModal();
    if (!leavingFor && dialog?.open) dialog.close();
  }, [leavingFor]);

  function sectionHref(value: Section) {
    const query = new URLSearchParams({ section: value });
    if (nextValue) query.set("next", safeReturn);
    return "/settings?" + query;
  }
  function savePreference(value: boolean) {
    try {
      window.localStorage.setItem(sidebarKey, String(value));
      window.dispatchEvent(new Event(SIDEBAR_EVENT));
      setPreferenceError(false);
      setPreferenceMessage("Navigation preference saved on this device.");
    } catch {
      setPreferenceError(true);
      setPreferenceMessage("This browser could not save the preference. Allow local storage and try again.");
    }
  }

  return <main className={styles.page + " " + finish.page}>
    <Link className={finish.back} href={safeReturn}><ArrowLeft aria-hidden="true" /> Back to your workspace</Link>
    <div className={styles.heading}><p className={styles.eyebrow}>Account</p><h1>Settings</h1><p>Your personal details, security and workspace preferences.</p></div>
    <div className={styles.layout}>
      <nav className={styles.tabs} aria-label="Settings sections">
        {(["profile", "security", "preferences"] as const).map(item => <Link key={item} href={sectionHref(item)} aria-current={section === item ? "page" : undefined} className={finish.sectionLink + (section === item ? " " + styles.selected : "")}>{item[0].toUpperCase() + item.slice(1)}</Link>)}
      </nav>
      <div className={styles.content}>
        {section === "profile" && <>
          <section className={styles.card} aria-labelledby="profile-title">
            <div className={styles.cardHeader}><div><h2 id="profile-title">Personal information</h2><p>These details appear in your workspace.</p></div><span className={styles.avatar} aria-hidden="true">{profileInitials(savedProfile.fullName)}</span></div>
            <form action={action} className={styles.form} aria-busy={pending}>
              <label htmlFor="profile-name">Full name<input id="profile-name" name="fullName" type="text" autoComplete="name" value={profile.fullName} onChange={event => setProfile(current => ({ ...current, fullName: event.target.value }))} minLength={2} maxLength={160} required readOnly={pending} /></label>
              <label htmlFor="profile-phone">Mobile phone <span>(optional)</span><input id="profile-phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" placeholder="+27821234567" value={profile.phone} onChange={event => setProfile(current => ({ ...current, phone: event.target.value }))} pattern={"\\+[1-9][0-9]{7,14}"} aria-describedby="phone-hint" readOnly={pending} /></label>
              <p id="phone-hint" className={styles.hint}>Include the + and country code.</p>
              <label htmlFor="profile-email">Email address<input id="profile-email" type="email" value={identity.email} readOnly aria-describedby="email-hint" /></label>
              <p id="email-hint" className={styles.hint}>Change your verified email in Account security.</p>
              {state.message && <p className={state.saved ? styles.success : styles.error} role={state.saved ? "status" : "alert"}>{state.saved && <CheckCircle aria-hidden="true" className={finish.inlineIcon} />}{state.message}</p>}
              <div className={finish.actions}><button className={styles.primary} type="submit" disabled={pending || !dirty}>{pending ? "Saving…" : "Save profile"}</button>{dirty && <button className={finish.secondary} type="button" disabled={pending} onClick={() => setProfile(savedProfile)}>Discard changes</button>}</div>
              {dirty && <p className={finish.unsaved} role="status">You have unsaved changes.</p>}
            </form>
          </section>
          <section className={styles.card} aria-labelledby="workspace-title"><h2 id="workspace-title">Workspace access</h2><p>An administrator manages your organization and role.</p><dl className={styles.facts}><div><dt>Organization</dt><dd>{identity.organization}</dd></div><div><dt>Role</dt><dd>{profileRoleLabel(identity.role)}</dd></div></dl></section>
        </>}
        {section === "security" && <section className={styles.card} aria-labelledby="security-title"><h2 id="security-title">Account security</h2><p>Manage your verified email and authenticator app.</p><Link className={styles.textLink} href={"/account-security?next=" + encodeURIComponent(sectionHref("security"))}>Open account security <span aria-hidden="true">→</span></Link></section>}
        {section === "preferences" && <section className={styles.card} aria-labelledby="preferences-title"><h2 id="preferences-title">Workspace preferences</h2><p>Your navigation choice applies to this account on this device.</p>
          <fieldset className={finish.preference}><legend><SidebarSimple aria-hidden="true" /> Desktop navigation</legend><label><input type="radio" name="sidebar" checked={!collapsed} onChange={() => savePreference(false)} /> Expanded — show icons and labels</label><label><input type="radio" name="sidebar" checked={collapsed} onChange={() => savePreference(true)} /> Collapsed — show icons</label></fieldset>
          {preferenceMessage && <p className={preferenceError ? styles.error : styles.success} role={preferenceError ? "alert" : "status"}>{preferenceMessage}</p>}
          <p className={finish.preferenceHint}>On smaller screens, the menu button opens navigation. Motion follows your device’s reduced-motion setting.</p>
        </section>}
      </div>
    </div>
    <dialog ref={leaveDialog} className={finish.dialog} aria-labelledby="unsaved-title" onCancel={() => setLeavingFor(null)} onClose={() => setLeavingFor(null)}><h2 id="unsaved-title">Leave without saving?</h2><p>Your profile has unsaved changes.</p><div className={finish.actions}><button className={finish.secondary} type="button" autoFocus onClick={() => setLeavingFor(null)}>Keep editing</button><button className={styles.primary} type="button" disabled={pending} onClick={() => { const target = leavingFor; setProfile(savedProfile); setLeavingFor(null); if (target) router.push(target); }}>Discard and continue</button></div></dialog>
  </main>;
}
