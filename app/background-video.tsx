"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "./site-image";

type Connection = EventTarget & { saveData?: boolean };

/** Decorative, silent footage. No source is mounted until desktop playback is eligible. */
export function BackgroundVideo({ clip, label, children }: {
  clip: string; label: string; children: ReactNode;
}) {
  const container = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const position = useRef(0);
  const [allowed, setAllowed] = useState(false);
  const [inView, setInView] = useState(false);
  const [visible, setVisible] = useState(false);
  const [activated, setActivated] = useState(false);
  const [finished, setFinished] = useState(false);
  const [failed, setFailed] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 901px)");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: Connection }).connection;
    let intersecting = false;
    const update = () => {
      const eligible = desktop.matches && !motion.matches && !connection?.saveData;
      const foreground = document.visibilityState === "visible";
      setAllowed(eligible);
      setVisible(foreground);
      if (eligible && foreground && intersecting) setActivated(true);
    };
    update();
    desktop.addEventListener("change", update);
    motion.addEventListener("change", update);
    connection?.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    // Without observation support keep the static fallback; never load unseen footage.
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(
      ([entry]) => {
        intersecting = entry.isIntersecting && entry.intersectionRatio >= 0.25;
        setInView(intersecting);
        update();
      },
      { threshold: [0, 0.25] },
    );
    if (container.current) observer?.observe(container.current);
    return () => {
      desktop.removeEventListener("change", update);
      motion.removeEventListener("change", update);
      connection?.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
      observer?.disconnect();
    };
  }, []);

  const showVideo = allowed && activated && !failed;
  useEffect(() => {
    const element = video.current;
    if (!element || !showVideo) return;
    let cancelled = false;
    if (inView && visible && !userPaused && !finished) {
      element.play().catch((error: DOMException) => {
        // A pause during a pending play is expected, not a playback failure.
        if (!cancelled && error.name !== "AbortError") setFailed(true);
      });
    } else {
      element.pause();
    }
    return () => {
      cancelled = true;
      position.current = element.currentTime;
      element.pause();
    };
  }, [showVideo, inView, visible, userPaused, finished]);

  return <div className="background-motion" ref={container} data-clip={clip} data-finished={finished}>
    {children}
    {allowed && !failed && !finished && <Image src={`/media/${clip}-first.webp`} fill sizes="100vw" alt=""/>}
    {showVideo && <video ref={video} src={`/media/${clip}.mp4`} poster={`/media/${clip}-first.webp`}
      muted playsInline preload="none" aria-hidden="true" tabIndex={-1}
      onLoadedMetadata={(event) => { event.currentTarget.currentTime = position.current; }}
      onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
      onEnded={() => { setFinished(true); setPlaying(false); }} onError={() => setFailed(true)}/>}
    {allowed && finished && <Image src={`/media/${clip}-last.webp`} fill sizes="100vw" alt="" className="video-final-frame"/>}
    {showVideo && !finished && <button type="button" className="video-toggle"
      aria-label={`${playing ? "Pause" : "Resume"} ${label} video`}
      onClick={() => setUserPaused(playing)}>{playing ? "Pause video" : "Resume video"}</button>}
  </div>;
}
