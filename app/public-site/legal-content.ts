import copy from "./legal-copy.json";
import type { CopyNode } from "./content";

export type LegalDocument = {
  title: string;
  intro: string;
  status: string;
  statusText: string;
  updated: string;
  version: string;
  sections: { id: string; title: string; nodes: CopyNode[] }[];
};

export const legalDocuments = copy as unknown as Record<string, LegalDocument>;
export const legalRoutes = Object.keys(legalDocuments);

export const browserStorage = [
  { name: "ds.cookie-choice.v1", purpose: "Remembers acknowledgment of this notice or refusal of optional cookies. No identity is included.", trigger: "Accept or Decline", duration: "Choice validity: 180 days. Invalid, changed-version or expired records do not suppress the notice.", effect: "Browser site-data controls can remove the record. The notice can reappear; public browsing remains available with a visit-only fallback." },
  { name: "__cf_bm (hosting security cookie)", purpose: "Cloudflare uses this cookie on the hosted site to distinguish automated traffic and protect the service against abuse. It is delivered with HttpOnly and Secure attributes.", trigger: "Visiting the hosted site when its security protection requires the cookie", duration: "Expires after 30 minutes of continuous inactivity, according to Cloudflare. The observed hosted response also set a 30-minute expiry.", effect: "Blocking or clearing can lead to additional hosting security checks. Accept or Decline does not switch essential hosting protection on or off." },
  { name: "sb-…-auth-token and related sign-in cookies", purpose: "Authenticates invited users and supports secure sign-in/session continuity.", trigger: "Requested authorised sign-in", duration: "Depends on the active session configuration, sign-out and browser clearing. Exact runtime expiry remains under verification.", effect: "Blocking or clearing may prevent sign-in or end the browser session." },
  { name: "ds_driver_session / ds_external_assignment", purpose: "Provides access to an authorised driver task or remembers the selected external assignment. These cookies are HttpOnly and use SameSite Strict; HTTPS delivery uses Secure.", trigger: "Redeeming an authorised driver task link or selecting an authorised assignment", duration: "Expires with the granted task or assignment access. Signing out clears these cookies.", effect: "Clearing removes task or assignment access in this browser; operations may need to provide a new access link." },
  { name: "ds-driver-v1 (IndexedDB)", purpose: "Keeps driver reports and settings, including queued work and unsent proof for requested offline use.", trigger: "Authorised driver use", duration: "Until successful synchronization or authorised export, reconciliation and safe disposal. Review unsynchronised work after seven days; do not erase unsent proof automatically.", effect: "Clearing may remove unsent work. Preserve or export it before clearing a shared device." },
  { name: "ds-driver-shell-v3 (Cache Storage)", purpose: "Caches the driver interface so requested offline features can open without a connection.", trigger: "Driver interface and service worker use", duration: "Until browser clearing or replacement by a newer interface-cache version. Old interface caches are removed when a new service worker activates.", effect: "Clearing can make the driver interface unavailable offline until it loads again online." },
  { name: "ds-driver-logout (local storage)", purpose: "Coordinates pending driver sign-out across tabs. A temporary ds-driver-storage-check record tests whether browser storage is available and is immediately removed.", trigger: "Driver sign-out and local storage checks", duration: "The pending sign-out marker is removed after successful sign-out; a failed request keeps it for retry.", effect: "Clearing a pending marker can interrupt the local sign-out retry. End the session before clearing data on a shared device." },
  { name: "dynamic-solvents-sidebar-hidden:<user ID>", purpose: "Remembers the signed-in workspace user's sidebar display preference. It does not track public browsing.", trigger: "Changing the workspace sidebar display", duration: "Until that preference changes or the browser's site data is cleared.", effect: "Clearing resets the sidebar preference and does not remove business records." },
];
