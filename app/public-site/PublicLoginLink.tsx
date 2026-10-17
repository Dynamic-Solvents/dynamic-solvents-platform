"use client";

import type { AnchorHTMLAttributes, MouseEvent } from "react";
import { useRouter } from "next/navigation";

type Props = AnchorHTMLAttributes<HTMLAnchorElement>;

/** Carry the public page that initiated sign-in without mixing it with a protected workspace return path. */
export function PublicLoginLink({ onClick, ...props }: Props) {
  const router = useRouter();

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || props.target || props.download) return;
    event.preventDefault();
    const from = `${window.location.pathname}${window.location.search}`;
    router.push(`/login?from=${encodeURIComponent(from)}`);
  }

  return <a {...props} href="/login" onClick={handleClick} />;
}
