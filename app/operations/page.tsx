import type { Metadata } from "next";
import { OperationsPortal } from "./OperationsPortal";

export const metadata: Metadata = {
  title: "Operations Portal Preview",
  description: "A non-production preview of the Dynamic Solvents shipment-control workspace.",
  robots: { index: false, follow: false },
};

export default function OperationsPage() {
  const identityConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );

  return <OperationsPortal identityConfigured={identityConfigured} />;
}
