"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { abandonUnresolvedSubmissions, hasUnresolvedSubmission } from "../../lib/operations/submission-navigation";
import styles from "./submission-navigation.module.css";

export function SubmissionNavigationGuard() {
  const router = useRouter();
  const [destination, setDestination] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const guard = (event: MouseEvent) => {
      if (!hasUnresolvedSubmission() || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || (url.pathname === window.location.pathname && url.search === window.location.search)) return;
      event.preventDefault(); event.stopPropagation();
      setDestination(url.pathname + url.search + url.hash);
    };
    document.addEventListener("click", guard, true);
    return () => document.removeEventListener("click", guard, true);
  }, []);
  useEffect(() => {
    if (destination && !dialog.current?.open) dialog.current?.showModal();
    if (!destination && dialog.current?.open) dialog.current.close();
  }, [destination]);
  return <dialog ref={dialog} className={styles.dialog} aria-labelledby="submission-leave-title" onCancel={() => setDestination(null)} onClose={() => setDestination(null)}>
    <h2 id="submission-leave-title">Confirm the previous action first</h2>
    <p>Your action may already be saved. Stay here to retry the same action and confirm its outcome. Leaving clears these retry details.</p>
    <div className={styles.actions}><button type="button" autoFocus onClick={() => setDestination(null)}>Stay and confirm</button><button type="button" onClick={() => {
      const target = destination; abandonUnresolvedSubmissions(); setDestination(null); if (target) router.push(target);
    }}>Leave this page</button></div>
  </dialog>;
}
