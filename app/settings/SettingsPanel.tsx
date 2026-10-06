"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { WorkspaceIdentity } from "../../lib/profile/server";
import { profileInitials, profileRoleLabel } from "../../lib/profile/validation";
import { saveProfile, type ProfileActionState } from "./actions";
import styles from "./settings.module.css";

type Tab = "profile" | "security" | "preferences";

export function SettingsPanel({ identity }: { identity: WorkspaceIdentity }) {
  const [tab, setTab] = useState<Tab>("profile");
  const [state, action, pending] = useActionState(saveProfile, {} as ProfileActionState);
  return <main className={styles.page}>
    <div className={styles.heading}><p className={styles.eyebrow}>ACCOUNT / SETTINGS</p><h1>Settings</h1><p>Manage your personal details and account access.</p></div>
    <div className={styles.layout}>
      <nav className={styles.tabs} aria-label="Settings sections">
        {(["profile", "security", "preferences"] as const).map(item => <button key={item} type="button" aria-current={tab === item ? "page" : undefined} className={tab === item ? styles.selected : undefined} onClick={() => setTab(item)}>{item[0].toUpperCase() + item.slice(1)}</button>)}
      </nav>
      <div className={styles.content}>
        {tab === "profile" && <>
          <section className={styles.card} aria-labelledby="profile-title">
            <div className={styles.cardHeader}><div><h2 id="profile-title">Personal information</h2><p>These details appear in your workspace.</p></div><span className={styles.avatar} aria-hidden="true">{profileInitials(identity.fullName)}</span></div>
            <form action={action} className={styles.form}>
              <label htmlFor="profile-name">Full name<input id="profile-name" name="fullName" type="text" autoComplete="name" defaultValue={identity.fullName} minLength={2} maxLength={160} required /></label>
              <label htmlFor="profile-phone">Mobile phone <span>(optional)</span><input id="profile-phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" placeholder="+27821234567" defaultValue={identity.phone} pattern="\+[1-9][0-9]{7,14}" aria-describedby="phone-hint" /></label>
              <p id="phone-hint" className={styles.hint}>Use international format, including the + and country code.</p>
              <label htmlFor="profile-email">Email address<input id="profile-email" type="email" value={identity.email} readOnly aria-describedby="email-hint" /></label>
              <p id="email-hint" className={styles.hint}>Change your verified email in Account security.</p>
              {state.message && <p className={state.saved ? styles.success : styles.error} role="status">{state.message}</p>}
              <button className={styles.primary} type="submit" disabled={pending}>{pending ? "Saving…" : "Save profile"}</button>
            </form>
          </section>
          <section className={styles.card} aria-labelledby="workspace-title"><h2 id="workspace-title">Workspace access</h2><p>Your organization and role are managed by an administrator.</p><dl className={styles.facts}><div><dt>Organization</dt><dd>{identity.organization}</dd></div><div><dt>Role</dt><dd>{profileRoleLabel(identity.role)}</dd></div></dl></section>
        </>}
        {tab === "security" && <section className={styles.card} aria-labelledby="security-title"><h2 id="security-title">Account security</h2><p>Manage your verified email and sign-in protection.</p><Link className={styles.textLink} href="/account-security?next=/settings">Open account security <span aria-hidden="true">↗</span></Link></section>}
        {tab === "preferences" && <section className={styles.card} aria-labelledby="preferences-title"><h2 id="preferences-title">Workspace preferences</h2><p>The navigation sidebar can be shown or hidden using the control at the top left of your workspace. Your choice is saved on this device.</p><p>On smaller screens, use the menu button to open navigation.</p></section>}
      </div>
    </div>
  </main>;
}
