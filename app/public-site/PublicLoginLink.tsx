import type { AnchorHTMLAttributes } from "react";
import Link from "next/link";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "onClick">;

/** Keep standard browser history when a visitor opens the sign-in page. */
export function PublicLoginLink(props: Props) {
  return <Link {...props} href="/login" />;
}
