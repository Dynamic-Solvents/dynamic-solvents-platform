import type { ReactNode } from "react";
import "./portal.css";
export const metadata = { title: "Client portal | Dynamic Solvents", robots: { index: false, follow: false },
  referrer: "no-referrer" as const };
export const dynamic = "force-dynamic";
export default function PortalLayout({ children }: { children: ReactNode }) { return children; }
