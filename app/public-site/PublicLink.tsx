"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { forwardRef, useEffect, useRef, useState, type ComponentPropsWithoutRef, type RefObject } from "react";
import { usePublicPendingOwner } from "./PublicNavigationPending";

type LinkProps = ComponentPropsWithoutRef<typeof Link>;
type Owner = NonNullable<ReturnType<typeof usePublicPendingOwner>>;
type PendingToken = ReturnType<Owner["arm"]>;

const PUBLIC_PATHS = new Set(["/", "/about", "/services", "/industries", "/coverage", "/safety-compliance", "/meet-the-team", "/resources", "/faqs", "/company-profile", "/contact", "/request-a-quote", "/careers"]);
const PUBLIC_CHILD = /^\/(?:services\/(?:containerised|break-bulk|reefer|bonded|import-export|dangerous-goods)|resources\/(?:cargo-planning-guide|quote-checklist)|legal\/(?:privacy|terms|popia|cookies|accessibility|paia)|careers\/[0-9a-f-]{36})\/?$/i;

function eligible(anchor: HTMLAnchorElement) {
  if (anchor.hasAttribute("download") || (anchor.target && anchor.target !== "_self")) return false;
  try {
    const url = new URL(anchor.href, location.href);
    if (url.origin !== location.origin || !/^https?:$/.test(url.protocol) || url.hash || url.pathname === location.pathname) return false;
    const publicPath = (path: string) => PUBLIC_PATHS.has(path.replace(/\/$/, "") || "/") || PUBLIC_CHILD.test(path);
    return publicPath(location.pathname) && publicPath(url.pathname);
  } catch { return false; }
}

function PendingBridge({ token, pendingRef }: { token: PendingToken | null; pendingRef: RefObject<boolean> }) {
  const { pending } = useLinkStatus();
  const owner = usePublicPendingOwner();
  useEffect(() => {
    pendingRef.current = pending;
    if (!owner || !token) return;
    owner.report(token, pending);
    return () => { owner.report(token, false); };
  }, [owner, token, pending, pendingRef]);
  return null;
}

/** The original anchor/Link contract, plus a child of Link's supported pending context. */
export const PublicLink = forwardRef<HTMLAnchorElement, LinkProps>(function PublicLink({ children, onClick, ...props }, ref) {
  const owner = usePublicPendingOwner();
  const pathname = usePathname();
  const pendingRef = useRef(false);
  const ambiguousRef = useRef(false);
  const [token, setToken] = useState<PendingToken | null>(null);
  useEffect(() => { pendingRef.current = false; ambiguousRef.current = false; }, [pathname]);
  return <Link {...props} ref={ref} onClick={(event) => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!owner) return;
    if (eligible(event.currentTarget)) {
      // vinext0.0.50 has one Boolean per Link: an older overlapping request's finally
      // clears it. Preserve native navigation for that ambiguous lifecycle instead
      // of manufacturing loading from a counter or timer.
      if (pendingRef.current || ambiguousRef.current) {
        ambiguousRef.current = true;
        setToken(null);
        owner.cancel();
      } else setToken(owner.arm(event.currentTarget.href));
    }
    else {
      setToken(null);
      // An excluded same-window action releases presentation without changing native navigation.
      if (!event.currentTarget.target || event.currentTarget.target === "_self") owner.cancel();
    }
  }}>{children}<PendingBridge token={token} pendingRef={pendingRef} /></Link>;
});

export default PublicLink;
