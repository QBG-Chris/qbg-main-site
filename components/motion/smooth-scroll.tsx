"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

let scroller: Lenis | undefined;

/** Moves the page at once, for changes that animate themselves. Ends any glide that's still going. */
export function jumpTo(top: number) {
  if (scroller) scroller.scrollTo(top, { immediate: true, force: true });
  else window.scrollTo({ top, behavior: "instant" });
}

/**
 * Inertial smooth scrolling for mouse wheels and trackpads (touch scrolling stays native).
 * Lenis turns itself off for visitors who prefer reduced motion, and in-page anchor
 * links glide to their target while honoring each section's scroll-margin-top.
 */
export default function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.1,
      anchors: true,
      allowNestedScroll: true,
      stopInertiaOnNavigate: true,
      // Radix menus lock page scroll while open; let that lock win.
      virtualScroll: () => !document.body.hasAttribute("data-scroll-locked"),
    });

    scroller = lenis;

    return () => {
      scroller = undefined;
      lenis.destroy();
    };
  }, []);

  return null;
}
