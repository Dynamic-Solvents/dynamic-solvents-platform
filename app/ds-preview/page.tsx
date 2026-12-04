import type { Metadata } from "next";
import { TidelinePreview } from "./preview";

export const metadata: Metadata = {
  title: "Tideline design system preview",
  robots: { index: false, follow: false },
};

export default function DesignSystemPreviewPage() {
  return <TidelinePreview />;
}
