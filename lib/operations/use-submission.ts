"use client";

import { useContext, useEffect, useRef } from "react";
import { CommandIdentityContext } from "./command-context";
import { recoveryStorageKey,restoreCommand,type StoredCommand } from "./submission-recovery";
import { releaseSubmission, retainSubmission } from "./submission-navigation";

/** Preserve the logical command across a lost response; a new intent is explicit. */
export function useSubmission(options?:{scope:string;endpoint:string;method:"POST"|"PATCH"}) {
  const identity=useContext(CommandIdentityContext);
  const storageKey=identity&&options?recoveryStorageKey(identity.userId,identity.organizationId,options.scope):null;
  function stored(){return storageKey&&identity&&options?restoreCommand(sessionStorage.getItem(storageKey),{...identity,...options}):null;}
  const current = useRef<{ key: string; body: string } | null>(null);
  const lastScope=useRef(storageKey);
  function syncScope(){if(lastScope.current!==storageKey){releaseSubmission(current);current.current=null;lastScope.current=storageKey;}}
  useEffect(() => {
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      if (current.current) { event.preventDefault(); event.returnValue = ""; }
    };
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => { window.removeEventListener("beforeunload", warnBeforeLeaving); releaseSubmission(current); };
  }, []);
  return {
    recover() {syncScope();const value=stored();if(value){current.current={key:value.key,body:value.body};retainSubmission(current);}return value;},
    discard() {syncScope();if(storageKey)sessionStorage.removeItem(storageKey);current.current=null;releaseSubmission(current);},
    hasAttempt: () => current.current !== null,
    prepare(payload: unknown) {
      syncScope();
      const restored=stored();if(restored)current.current={key:restored.key,body:restored.body};
      const body = JSON.stringify(payload);
      if (current.current && current.current.body !== body) {
        throw new Error("The previous submission may have been saved. Retry its original details, or start a new submission.");
      }
      current.current ??= { key: crypto.randomUUID(), body };
      if(storageKey&&identity&&options){const record:StoredCommand={version:1,...identity,...options,...current.current,createdAt:restored?.createdAt??Date.now()};sessionStorage.setItem(storageKey,JSON.stringify(record));}
      retainSubmission(current);
      return current.current;
    },
    reset() { if(storageKey)sessionStorage.removeItem(storageKey);current.current = null; releaseSubmission(current); },
  };
}
