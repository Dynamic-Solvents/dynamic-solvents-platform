"use client";
import { useEffect } from "react";

export function MotionEffects() {
  useEffect(() => {
    let active = true;
    let context: { revert: () => void } | undefined;
    let revertMedia: (() => void) | undefined;

    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([{ default: gsap }, { ScrollTrigger }]) => {
      if (!active) return;
      gsap.registerPlugin(ScrollTrigger);
      context = gsap.context(() => {
        const media = gsap.matchMedia();
        revertMedia = () => media.revert();
        media.add({
          motion: "(prefers-reduced-motion: no-preference)",
          desktop: "(min-width: 901px)",
        }, (mediaContext) => {
          if (!mediaContext.conditions?.motion) return;

          gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((element) => gsap.fromTo(element, { y: 48, opacity: 0 }, { y: 0, opacity: 1, duration: .9, ease: "power3.out", scrollTrigger: { trigger: element, start: "top 88%", once: true } }));
          if (mediaContext.conditions.desktop) gsap.utils.toArray<HTMLElement>("[data-parallax]").forEach((element) => gsap.to(element, { yPercent: 8, ease: "none", scrollTrigger: { trigger: element.parentElement, start: "top bottom", end: "bottom top", scrub: .8 } }));
        });
      });
    }).catch(() => {
      if (active && process.env.NODE_ENV !== "production") console.warn("[Dynamic Solvents] Motion effects unavailable in development.");
    });

    return () => {
      active = false;
      revertMedia?.();
      context?.revert();
    };
  }, []);
  return null;
}
