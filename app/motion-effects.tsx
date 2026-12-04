"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

type GsapApi = typeof import("gsap").gsap;
type Timeline = ReturnType<GsapApi["timeline"]>;
type ScrollApi = typeof import("gsap/ScrollTrigger").ScrollTrigger;
type Cleanup = () => void;
type Connection = EventTarget & { saveData?: boolean };

// Document memory only: refresh resets eligibility; client navigation retains it.
const startedGraphics = new Set<string>();
let registeredScrollTrigger = false;
let mountedPublicRoute = false;

function connection() {
  return (navigator as Navigator & { connection?: Connection }).connection;
}
function eligible(element: Element) {
  return !element.closest("[data-no-motion], form, [role=alert], [role=status], .ps-legal-body, .ps-team-grid, .ps-career-list");
}
function boundedStagger(count: number, each: number, cap: number) {
  return count > 1 ? Math.min(each, cap / (count - 1)) : 0;
}
function visible(element: Element) {
  const bounds = element.getBoundingClientRect();
  return bounds.bottom > 0 && bounds.top < window.innerHeight;
}

function makeGraphic(figure: HTMLElement, gsap: GsapApi, pathname: string, root: HTMLElement): { dispose: Cleanup; finish: Cleanup } {
  const frame = figure.querySelector<HTMLElement>("[data-graphic-frame]");
  const paths = Array.from(figure.querySelectorAll<SVGPathElement>("[data-graphic-path]"));
  const key = pathname + "#" + figure.dataset.figureId;
  if (!frame || !paths.length || startedGraphics.has(key) || typeof IntersectionObserver === "undefined") {
    figure.dataset.graphicState = "settled";
    return { dispose: () => undefined, finish: () => undefined };
  }
  const lengths = paths.map((path) => path.getTotalLength());
  const kind = figure.dataset.planGraphic;
  const packet = figure.querySelector<SVGGElement>("[data-cargo-packet]");
  const packetFinal = packet?.getAttribute("transform");
  const duration = Number(figure.dataset.duration) || 1.5;
  const timeline = gsap.timeline({ paused: true });
  let started = false;
  let complete = false;
  let observer: IntersectionObserver | undefined;
  figure.dataset.graphicState = "ready";
  const settle = () => {
    paths.forEach((path) => {
      path.style.removeProperty("stroke-dasharray");
      path.style.removeProperty("stroke-dashoffset");
      path.style.removeProperty("transform");
      path.style.removeProperty("transform-origin");
    });
    if (packet && packetFinal) packet.setAttribute("transform", packetFinal);
    figure.dataset.graphicState = "settled";
  };
  const finish = () => {
    if (!started || complete) return;
    complete = true;
    timeline.progress(1).pause();
    settle();
  };
  timeline.eventCallback("onComplete", () => { complete = true; settle(); });
  paths.forEach((path, index) => gsap.set(path, { strokeDasharray: lengths[index], strokeDashoffset: lengths[index] }));
  if (packet && paths.length === 2 && (kind === "home" || kind === "coverage")) {
    const pointOn = (index: number, progress: number) => {
      const point = paths[index].getPointAtLength(lengths[index] * progress);
      packet.setAttribute("transform", `translate(${point.x},${point.y - 17})`);
    };
    pointOn(0, 0);
    const progressA = { value: 0 };
    const progressB = { value: 0 };
    const home = kind === "home";
    timeline
      .to(paths[0], { strokeDashoffset: 0, duration: home ? 0.5 : 0.6, ease: "power1.out" }, 0)
      .to(paths[1], { strokeDashoffset: 0, duration: home ? 0.5 : 0.6, ease: "power1.out" }, home ? 0.24 : 0.3)
      .to(progressA, { value: 1, duration: home ? 1.4 : 1.05, ease: "power1.inOut", onUpdate: () => pointOn(0, progressA.value) }, home ? 0.45 : 0.3)
      .to(progressB, { value: 1, duration: home ? 1.4 : 0.95, ease: "power1.inOut", onUpdate: () => pointOn(1, progressB.value) }, home ? 2.4 : 1.6);
    timeline.to({}, { duration: home ? 1 : 0.25 }, home ? 3.8 : 2.55);
  } else {
    paths.forEach((path, index) => {
      timeline.to(path, { strokeDashoffset: 0, duration: duration * 0.58, ease: "power2.out" }, Math.min(index * 0.12, 0.36));
      if (path.dataset.planeX || path.dataset.planeY) {
        const start = Number(path.dataset.planeStart) * duration;
        const end = Number(path.dataset.planeEnd) * duration;
        gsap.set(path, { x: Number(path.dataset.planeX) || 0, y: Number(path.dataset.planeY) || 0 });
        timeline.to(path, { x: 0, y: 0, duration: end - start, ease: "power2.out" }, start);
      }
    });
    timeline.to({}, { duration: 0.01 }, duration - 0.01);
  }
  const observe = () => {
    observer?.disconnect();
    if (complete) return;
    const headerHeight = root.querySelector("[data-public-navigation]")?.getBoundingClientRect().height ?? 0;
    observer = new IntersectionObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      if (!started && entry.isIntersecting && entry.intersectionRatio >= 0.35) {
        started = true;
        startedGraphics.add(key);
        figure.dataset.graphicState = "playing";
        timeline.play(0);
      } else if (started && !entry.isIntersecting) finish();
    }, { threshold: [0, 0.35], rootMargin: `-${headerHeight}px 0px 0px 0px` });
    observer.observe(frame);
  };
  const onResize = () => { finish(); observe(); };
  observe();
  window.addEventListener("resize", onResize, { passive: true });
  return { finish, dispose: () => {
    finish(); observer?.disconnect();
    window.removeEventListener("resize", onResize);
    timeline.kill(); settle();
  } };
}

function readingMotion(root: HTMLElement, gsap: GsapApi, ScrollTrigger: ScrollApi, arrivalAllowed: boolean) {
  const cleanups: Cleanup[] = [];
  const finishes: Cleanup[] = [];
  const hero = root.querySelector<HTMLElement>("[data-motion-hero]");
  const entries: Array<{ element: HTMLElement; targets: HTMLElement[]; duration: number; y: number; stagger: number; delay?: number }> = [];
  for (const heading of root.querySelectorAll<HTMLElement>("[data-heading-reveal]")) {
    if (!eligible(heading)) continue;
    const words = Array.from(heading.querySelectorAll<HTMLElement>(".ps-heading-word"));
    const arrival = hero?.contains(heading);
    if (!words.length || (visible(heading) && !arrivalAllowed)) continue;
    entries.push({ element: heading, targets: words, duration: arrival ? 0.72 : 0.65,
      y: arrival ? 14 : 12, stagger: boundedStagger(words.length, arrival ? 0.045 : 0.035, arrival ? 0.32 : 0.21), delay: arrival ? 0.08 : 0 });
  }
  const groups = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal="group"], [data-public-footer-reveal]'))
    .filter((element) => eligible(element) && !element.parentElement?.closest('[data-reveal="group"], [data-public-footer-reveal]'));
  for (const element of groups) {
    if (visible(element) && !arrivalAllowed) continue;
    const siblings = groups.filter((group) => group.parentElement === element.parentElement);
    entries.push({ element, targets: [element], duration: 0.58, y: 12, stagger: 0,
      delay: siblings.indexOf(element) * boundedStagger(siblings.length, 0.07, 0.21) });
  }
  if (hero && eligible(hero) && arrivalAllowed) {
    for (const [selector, duration, y, delay] of [
      ["[data-hero-eyebrow]", 0.28, 6, 0], [".ps-hero-intro", 0.6, 10, 0.2], [".ps-hero-actions", 0.45, 6, 0.26],
    ] as const) {
      const element = hero.querySelector<HTMLElement>(selector);
      if (element) entries.push({ element, targets: [element], duration, y, stagger: 0, delay });
    }
  }
  for (const entry of entries) {
    let tween: Timeline | undefined;
    let done = false;
    gsap.set(entry.targets, { y: entry.y, opacity: 0 });
    const finish = () => {
      done = true; tween?.progress(1).kill();
      gsap.set(entry.targets, { clearProps: "transform,opacity" });
    };
    const play = () => {
      if (done) return;
      done = true;
      tween = gsap.timeline({ onComplete: () => gsap.set(entry.targets, { clearProps: "transform,opacity" }) });
      tween.to(entry.targets, { y: 0, opacity: 1, duration: entry.duration, stagger: entry.stagger,
        delay: entry.delay ?? 0, ease: entry.targets.length > 1 ? "power3.out" : "power2.out" });
    };
    finishes.push(finish);
    if (hero?.contains(entry.element) && arrivalAllowed) play();
    else {
      const trigger = ScrollTrigger.create({ trigger: entry.element, start: () => {
        const header = root.querySelector("[data-public-navigation]")?.getBoundingClientRect().height ?? 0;
        return "top " + (header + (window.innerHeight - header) * 0.88) + "px";
      }, once: true, onEnter: play, onLeave: finish });
      cleanups.push(() => trigger.kill());
    }
    cleanups.push(finish);
  }
  if (window.innerWidth >= 600) {
    for (const photo of root.querySelectorAll<HTMLElement>("[data-photo]")) {
      const image = photo.querySelector<HTMLImageElement>("img");
      if (!image || !eligible(photo) || (visible(photo) && !arrivalAllowed)) continue;
      let disposed = false;
      let tween: ReturnType<GsapApi["to"]> | undefined;
      const finish = () => { disposed = true; tween?.kill(); image.style.removeProperty("transform"); };
      const play = () => {
        const decoded = image.decode?.().catch(() => undefined) ?? Promise.resolve();
        void decoded.then(() => {
          if (disposed || !photo.isConnected || !visible(photo)) return;
          tween = gsap.fromTo(image, { scale: 1.015 }, { scale: 1, duration: 0.8, ease: "power2.out", clearProps: "transform" });
        });
      };
      if (hero?.contains(photo) && arrivalAllowed) play();
      else {
        const trigger = ScrollTrigger.create({ trigger: photo, start: "top 88%", once: true, onEnter: play, onLeave: finish });
        cleanups.push(() => trigger.kill());
      }
      cleanups.push(finish); finishes.push(finish);
    }
  }
  const focus = (event: Event) => {
    if (!(event.target instanceof Element)) return;
    entries.filter((entry) => entry.element.contains(event.target as Element)).forEach((entry) => {
      gsap.killTweensOf(entry.targets);
      gsap.set(entry.targets, { clearProps: "transform,opacity" });
    });
  };
  const anchors = () => finishes.forEach((finish) => finish());
  root.addEventListener("focusin", focus);
  window.addEventListener("hashchange", anchors);
  cleanups.push(() => { root.removeEventListener("focusin", focus); window.removeEventListener("hashchange", anchors); });
  return { finish: anchors, dispose: () => cleanups.forEach((cleanup) => cleanup()) };
}

export function MotionEffects({ rootId = "public-site" }: { rootId?: string }) {
  const pathname = usePathname();
  useEffect(() => {
    const root = document.getElementById(rootId);
    if (!root) return;
    const mountedAt = performance.now();
    const firstDocumentEntry = !mountedPublicRoute;
    mountedPublicRoute = true;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const dataPreference = connection();
    let active = true;
    let interacted = Boolean(location.hash || root.querySelector("#public-main")?.contains(document.activeElement));
    let context: ReturnType<GsapApi["context"]> | undefined;
    const cleanups: Cleanup[] = [];
    const finishes: Cleanup[] = [];
    const interaction = () => { interacted = true; };
    window.addEventListener("pointerdown", interaction, { passive: true });
    window.addEventListener("keydown", interaction);
    window.addEventListener("wheel", interaction, { passive: true });
    const stop = () => {
      finishes.forEach((finish) => finish());
      cleanups.splice(0).forEach((cleanup) => cleanup());
      context?.revert(); context = undefined;
    };
    const onPreference = () => { if (preference.matches || dataPreference?.saveData) stop(); };
    const onVisibility = () => { if (document.hidden) finishes.forEach((finish) => finish()); };
    preference.addEventListener("change", onPreference);
    dataPreference?.addEventListener("change", onPreference);
    document.addEventListener("visibilitychange", onVisibility);
    let loading = false;
    const startMotion = () => {
      if (loading || !active || preference.matches || dataPreference?.saveData) return;
      loading = true;
      window.removeEventListener("scroll", startMotion);
      window.removeEventListener("wheel", startMotion);
      window.removeEventListener("touchmove", startMotion);
      void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([gsapModule, scrollModule]) => {
        if (!active || !root.isConnected || document.getElementById(rootId) !== root || preference.matches || dataPreference?.saveData) return;
        const gsap = gsapModule.gsap ?? gsapModule.default;
        const ScrollTrigger = scrollModule.ScrollTrigger;
        if (!registeredScrollTrigger) { gsap.registerPlugin(ScrollTrigger); registeredScrollTrigger = true; }
        // Keep the first document's visible content painted while motion loads.
        // Initial hero fades delayed the measured Largest Contentful Paint.
        const arrivalAllowed = !firstDocumentEntry && !interacted && !document.hidden && performance.now() - mountedAt <= 200;
        context = gsap.context(() => {
          const reading = readingMotion(root, gsap, ScrollTrigger, arrivalAllowed);
          cleanups.push(reading.dispose); finishes.push(reading.finish);
          for (const figure of root.querySelectorAll<HTMLElement>("[data-plan-graphic]")) {
            const graphic = makeGraphic(figure, gsap, pathname, root);
            cleanups.push(graphic.dispose); finishes.push(graphic.finish);
          }
        }, root);
      }).catch(() => { stop(); });
    };
    // Scrolling is when below-the-fold motion becomes useful. Until then, the
    // server-rendered page and graphics are complete and remain visible.
    if (!firstDocumentEntry || window.scrollY > 0 || location.hash) startMotion();
    else {
      window.addEventListener("scroll", startMotion, { passive: true });
      window.addEventListener("wheel", startMotion, { passive: true });
      window.addEventListener("touchmove", startMotion, { passive: true });
    }
    return () => {
      active = false; stop();
      window.removeEventListener("scroll", startMotion);
      window.removeEventListener("wheel", startMotion);
      window.removeEventListener("touchmove", startMotion);
      window.removeEventListener("pointerdown", interaction);
      window.removeEventListener("keydown", interaction);
      window.removeEventListener("wheel", interaction);
      preference.removeEventListener("change", onPreference);
      dataPreference?.removeEventListener("change", onPreference);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [pathname, rootId]);
  return null;
}
