"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { ArrowClockwise } from "@phosphor-icons/react";
import styles from "./client-finish.module.css";

export function ClientRetry() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <button className={styles.retry} type="button" disabled={pending} onClick={() => startTransition(() => router.refresh())}><ArrowClockwise size={18} aria-hidden="true" />{pending ? "Refreshing…" : "Retry loading"}</button>;
}
