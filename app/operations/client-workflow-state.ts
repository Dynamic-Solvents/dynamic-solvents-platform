"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSubmission } from "../../lib/operations/use-submission";
import type { ClientWorkflowData } from "../../lib/operations/client-workflow";
import { isClientMutationReceipt } from "../../lib/operations/client-workflow";

export function useClientWorkflow(jobId?: string) {
  const [data, setData] = useState<ClientWorkflowData | null>(null);
  const [loadedScope, setLoadedScope] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const attempt = ++sequence.current;
    setLoading(true);
    try {
      const response = await fetch("/api/operations/client" + (jobId ? "?jobId=" + encodeURIComponent(jobId) : ""), { cache: "no-store" });
      const result = await response.json().catch(() => null) as (ClientWorkflowData & { error?: string }) | null;
      if (!response.ok || !result?.jobs || !result?.clients) throw new Error(result?.error ?? "Client data could not be loaded.");
      if (attempt === sequence.current) { setData(result); setLoadedScope(jobId ?? ""); setError(""); return true; }
      return false;
    } catch (cause) {
      if (attempt === sequence.current) setError(cause instanceof Error ? cause.message : "Client data could not be loaded. Retry shortly.");
      return false;
    } finally { if (attempt === sequence.current) setLoading(false); }
  }, [jobId]);
  useEffect(() => {
    let active = true;
    const requestSequence = sequence;
    void Promise.resolve().then(() => { if (active) void load(); });
    return () => { active = false; requestSequence.current++; };
  }, [load]);
  return { data: loadedScope === (jobId ?? "") ? data : null, loading, error, load };
}

type Attempt = { url: string; key: string; body: string; successMessage: string; retryable: boolean; receipt: "publication" | "invitation" | "organization" | "revocation" };
export function useClientMutation(onSaved: () => Promise<unknown>,scope:string) {
  const publication=useSubmission({scope:scope+":publication",endpoint:"/api/operations/client",method:"POST"});
  const organization=useSubmission({scope:scope+":organization",endpoint:"/api/operations/client/organizations",method:"POST"});
  const invitation=useSubmission({scope:scope+":invitation",endpoint:"/api/operations/client/invitations",method:"POST"});
  const submissionFor=(url:string)=>url==="/api/operations/client"?publication:url==="/api/operations/client/organizations"?organization:url==="/api/operations/client/invitations"?invitation:null;
  const clear=()=>{attempted.current=null;setUncertain(false);setMessage("");};
  const attempted = useRef<Attempt | null>(null);
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);
  const [retryable, setRetryable] = useState(true);
  async function send(attempt: Attempt) {
    if (busy.current) return false;
    busy.current = true;
    setPending(true); setMessage(""); setSaved(false);
    try {
      const submission=submissionFor(attempt.url);if(!submission)throw new Error("Unsupported client command.");
      const response = await fetch(attempt.url, { method: "POST", headers: { "content-type": "application/json", "Idempotency-Key": attempt.key }, body: attempt.body });
      const result = await response.json().catch(() => null) as { error?: string; code?: string } | null;
      if (!response.ok) {
        if (response.status >= 500 || response.status === 408 || response.status === 429 || result?.code === "IDEMPOTENCY_CONFLICT") {
          setUncertain(true);
          setMessage(attempt.retryable ? "We could not confirm the outcome. Retry this same action to confirm it."
            : "We could not confirm the outcome. Refresh the client list and review it before starting another action.");
        } else {
          attempted.current = null; submission.reset(); setUncertain(false);
          setMessage(result?.error ?? "The action could not be saved. Check the current client and job state.");
        }
        return false;
      }
      if (!isClientMutationReceipt(attempt.receipt, result)) throw new TypeError("The outcome could not be confirmed.");
      attempted.current = null; submission.reset(); setUncertain(false); setSaved(true); setMessage(attempt.successMessage);
      try { await onSaved(); }
      catch { setMessage(attempt.successMessage + " Refresh this view to load the current list."); }
      return true;
    } catch {
      setUncertain(true);
      setMessage(attempt.retryable ? "The connection failed. Retry this same action; its details have been kept."
        : "The connection failed. Refresh and review the client list before starting another action.");
      return false;
    } finally { busy.current = false; setPending(false); }
  }
  async function run(url: string, payload: unknown, successMessage: string, canRetry = true, receipt: Attempt["receipt"] = "publication") {
    if (busy.current || attempted.current) return false;
    const submission=submissionFor(url);if(!submission)throw new Error("Unsupported client command.");
    let prepared;try{prepared=submission.prepare(payload);}catch(error){setUncertain(true);setMessage(error instanceof Error?error.message:"Review the original submission.");return false;}
    const attempt = { url, ...prepared, successMessage, retryable: canRetry, receipt };
    attempted.current = attempt;
    setRetryable(canRetry);
    return send(attempt);
  }
  function discardPublication(){publication.discard();clear();}
  function discardOrganization(){organization.discard();clear();}
  function discardInvitation(){invitation.discard();clear();}
  return { run, pending, uncertain, locked: pending || uncertain, message, saved, retryable,
    retry: () => attempted.current?.retryable ? send(attempted.current) : Promise.resolve(false),
    submissions:[{...publication,discard:discardPublication},{...organization,discard:discardOrganization},{...invitation,discard:discardInvitation}],
    recovered:async()=>{clear();setSaved(true);setMessage("Original client command confirmed.");await onSaved();},
    reviewed: () => { if(attempted.current)submissionFor(attempted.current.url)?.discard();clear(); },
  };
}
