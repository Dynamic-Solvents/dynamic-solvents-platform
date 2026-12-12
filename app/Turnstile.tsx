"use client";
import { useEffect, useRef, useState } from "react";

type Widget = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
declare global { interface Window { turnstile?: Widget } }

let loading: Promise<Widget> | undefined;
function loadWidget() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  return loading ??= new Promise<Widget>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = () => window.turnstile ? resolve(window.turnstile) : reject();
    script.onerror = () => reject();
    document.head.appendChild(script);
  }).catch(() => {
    loading = undefined;
    throw new Error("Verification unavailable");
  });
}

// Explicit rendering supports client navigation and fresh tokens after each attempt.
export function Turnstile({ action }: { action: "contact" | "quote" | "careers" }) {
  const container = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let id: string | undefined;
    async function mount() {
      const response = await fetch("/api/turnstile", { cache: "no-store" });
      const { sitekey } = await response.json() as { sitekey?: string };
      if (!response.ok || !sitekey) throw new Error();
      if (!active) return;
      const widget = await loadWidget();
      if (!active || !container.current) return;
      id = widget.render(container.current, {
        sitekey, action, size: "flexible",
        callback: () => { if (active) setFailed(false); },
        "error-callback": () => { if (active) setFailed(true); },
      });
    }
    mount().catch(() => { if (active) setFailed(true); });
    return () => {
      active = false;
      if (id !== undefined) window.turnstile?.remove(id);
    };
  }, [action]);
  return <div className="full">
    <div ref={container} />
    {failed && <p role="status">Verification is unavailable. Refresh the page or contact us directly.</p>}
  </div>;
}
