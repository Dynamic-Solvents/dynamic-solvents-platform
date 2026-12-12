import type { Metadata } from "next";
import Link from "next/link";
import { Block } from "../ds";
import "./workspace-closed.css";

export const metadata: Metadata = {
  title: "Workspace closed for now",
  robots: { index: false, follow: false },
};

export default function WorkspaceClosedPage() {
  return (
    <main className="ds-surface workspace-closed" aria-labelledby="workspace-closed-title">
      <Block className="workspace-closed-panel">
        <h1 id="workspace-closed-title">Workspace closed for now</h1>
        <p>Staff and client sign-in is temporarily unavailable. The public website is still open.</p>
        <Link className="ds-button" data-variant="secondary" href="/">Back to the website</Link>
      </Block>
    </main>
  );
}
