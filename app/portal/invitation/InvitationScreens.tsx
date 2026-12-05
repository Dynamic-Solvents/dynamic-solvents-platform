"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { AuthShell, Icons, type AuthSide } from "../../login/AuthShell";
import { MatchHint, PasswordField } from "../../login/fields";
import { acceptInvite, verifyInviteLink, type FormResult } from "../actions";

const SIDE: AuthSide = {
  eyebrow: "Client portal",
  hero: <>Your shipments, <em>in one place.</em></>,
  lede: "See progress our team publishes, request work and download shared documents.",
  photo: "yard",
};
const initial: FormResult = { message: "" };
const roleLabel = (role: string) => role === "client_admin" ? "Client admin" : "Viewer";

function Alert({ message }: { message: string }) {
  return message ? <p className="au-alert" data-tone="critical" role="alert">{Icons.warn}<span>{message}</span></p> : null;
}

function SignOut() {
  return <form action="/api/auth/logout" method="post" style={{ marginTop: 22 }}>
    <button type="submit" className="au-linkbtn" style={{ color: "#5B6776", fontWeight: 500, textDecoration: "none", fontSize: 14 }}>Not you? Sign out</button>
  </form>;
}

export function OpenInvitation() {
  const [state, action, pending] = useActionState(verifyInviteLink, initial);
  function send(form: FormData) {
    const token = new URLSearchParams(location.hash.slice(1)).get("token");
    if (token) {
      history.replaceState(history.state, "", location.pathname + location.search);
      form.set("token", token);
    }
    action(form);
  }
  return <AuthShell side={SIDE}>
    <div className="au-ico" data-tone="blue">{Icons.mail}</div>
    <h1>Open your invitation</h1>
    <p className="au-sub">Continue to see which company invited you and to set up your access.</p>
    <form action={send} className="au-form"><Alert message={state.message} />
      <button className="au-btn" type="submit" disabled={pending}>{pending ? "Checking…" : "Continue"}</button>
    </form>
    <p className="au-fine" style={{ marginTop: 22 }}>Already have an account? <Link href="/login?next=/portal/invitation">Sign in with the invited email</Link>.</p>
  </AuthShell>;
}

export function AcceptInvitation({ invite, email }: { invite: { id: string; display_name: string; role: string }; email: string }) {
  const [state, action, pending] = useActionState(acceptInvite, initial);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const mismatch = confirmation.length > 0 && password !== confirmation;
  const short = password.length > 0 && password.length < 12;
  return <AuthShell side={SIDE}>
    <h1>Join {invite.display_name}</h1>
    <p className="au-sub">You’re invited to the Dynamic Solvents client portal as a <span className="au-role">{roleLabel(invite.role)}</span></p>
    <form action={action} className="au-form"><Alert message={state.message} />
      <input type="hidden" name="invite" value={invite.id} />
      <label htmlFor="client-email">Email address<input id="client-email" className="au-input" type="email" value={email} readOnly autoComplete="username" /></label>
      <PasswordField id="client-password" label="Choose a password" name="password" autoComplete="new-password" minLength={12} maxLength={128}
        value={password} onChange={event => setPassword(event.target.value)} ok={password.length >= 12} invalid={short}
        hint={short ? <span className="au-hint" data-tone="critical">Use at least 12 characters.</span> : undefined} />
      <PasswordField id="client-confirm" label="Confirm password" name="confirmation" autoComplete="new-password" minLength={12} maxLength={128}
        value={confirmation} onChange={event => setConfirmation(event.target.value)} ok={confirmation.length > 0 && !mismatch} invalid={mismatch}
        hint={<MatchHint password={password} confirmation={confirmation} />} />
      <p className="au-fine" style={{ marginTop: -6 }}>Already have a Dynamic Solvents password? Leave both blank.</p>
      <button className="au-btn" type="submit" disabled={pending || short || mismatch || (password.length > 0 && !confirmation)}>
        {pending ? "Accepting…" : "Accept invitation"}</button>
    </form>
    <p className="au-fine" style={{ marginTop: 20 }}>{invite.role === "client_admin"
      ? "Client admins can request work and invite people from their company."
      : "Viewers can see shipments and documents. Only a client admin can request work or invite people."}</p>
  </AuthShell>;
}

export function NoInvitation({ signedIn, hasPortal }: { signedIn: boolean; hasPortal: boolean }) {
  if (hasPortal) return <AuthShell side={SIDE}>
    <div className="au-ico" data-tone="green">{Icons.ok}</div>
    <h1>You’re already in</h1>
    <p className="au-sub">There’s no open invitation for this account, but you already have portal access.</p>
    <div className="au-form"><Link className="au-btn" href="/portal">Go to My shipments</Link></div>
    <SignOut />
  </AuthShell>;
  return <AuthShell side={SIDE}>
    <div className="au-ico" data-tone="amber">{Icons.clock}</div>
    <h1>This invitation isn’t available</h1>
    <p className="au-sub">It may have expired, been used already, or been sent to a different email. Ask your company admin to send a new one.</p>
    {signedIn ? <SignOut /> : <div className="au-form"><Link className="au-btn" data-variant="secondary" href="/login?next=/portal/invitation">Sign in with the invited email</Link></div>}
  </AuthShell>;
}
