"use client";

import { useEffect, useRef } from "react";
import { releaseSubmission, retainSubmission } from "./submission-navigation";

/** Preserve the logical command across a lost response; a new intent is explicit. */
export function useSubmission() {
  const current = useRef<{ key: string; body: string } | null>(null);
  useEffect(() => {
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      if (current.current) { event.preventDefault(); event.returnValue = ""; }
    };
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => { window.removeEventListener("beforeunload", warnBeforeLeaving); releaseSubmission(current); };
  }, []);
  return {
    hasAttempt: () => current.current !== null,
    prepare(payload: unknown) {
      const body = JSON.stringify(payload);
      if (current.current && current.current.body !== body) {
        throw new Error("The previous submission may have been saved. Retry its original details, or start a new submission.");
      }
      current.current ??= { key: crypto.randomUUID(), body };
      retainSubmission(current);
      return current.current;
    },
    reset() { current.current = null; releaseSubmission(current); },
  };
}
