"use client";

import Link from "next/link";
import { useState } from "react";
import { StatePage } from "./StatePage";

/** Short reference the visitor can quote; Next's digest when there is one, so it matches the server log. */
function reference(digest?: string) {
  const source = digest ?? Math.random().toString(16).slice(2);
  const hex = source.replace(/[^0-9a-f]/gi, "").toUpperCase().padEnd(8, "0").slice(0, 8);
  return `${hex.slice(0, 4)}-${hex.slice(4)}`;
}

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [ref] = useState(() => reference(error.digest));
  return <StatePage code="500" eyebrow="Something went wrong" title={<>We hit a<br /><em>delay on our side.</em></>}
    photo="/hero-port-truck.png" caption="Our team is notified automatically">
    <p className="sp-lede">This page didn’t load. It isn’t anything you did. Try again in a moment. If you were sending an enquiry,
      nothing was sent, so you may need to submit it again.</p>
    <div className="sp-acts">
      <button type="button" className="sp-btn" onClick={() => reset()}>Try again</button>
      <Link className="sp-btn" data-variant="secondary" href="/">Back to home</Link>
    </div>
    {/* Without a digest the reference is random, so the server and browser copies differ; keep the server one. */}
    <p className="sp-ref" suppressHydrationWarning>Reference · {ref}</p>
    <p className="sp-urgent">Urgent shipment? <a href="https://wa.me/27642288544">WhatsApp 064 228 8544</a> or call <a href="tel:+27218739008">021 873 9008</a>.</p>
  </StatePage>;
}
