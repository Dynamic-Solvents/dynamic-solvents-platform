import type { Metadata } from "next";
import { InviteSessionBridge } from "./InviteSessionBridge";
import "@fontsource/archivo/700.css";
import "@fontsource/archivo/800.css";
import "@fontsource/inter-tight/400.css";
import "@fontsource/inter-tight/500.css";
import "@fontsource/inter-tight/600.css";
import "@fontsource/inter-tight/700.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "./globals.css";
import "./workspace/workspace-typography.css";
import "./public-site.css";

const description = "Cargo planning and freight services across South Africa and sub-Saharan Africa, subject to route, cargo and operational review.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://dynamic-solvents-logistics.gerrardlewu.chatgpt.site"),
  title: { default: "Dynamic Solvents | Freight across sub-Saharan Africa", template: "%s | Dynamic Solvents" },
  description,
  icons: { icon: "/dynamic-solvents-logo.png", shortcut: "/dynamic-solvents-logo.png" },
  openGraph: { title: "Dynamic Solvents | Freight across sub-Saharan Africa", description, images: [{ url: "/media/social-sharing.png", width: 1200, height: 630 }], type: "website" },
  twitter: { card: "summary_large_image", title: "Dynamic Solvents | Freight across sub-Saharan Africa", description, images: ["/media/social-sharing.png"] },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><InviteSessionBridge />{children}</body></html>;
}
