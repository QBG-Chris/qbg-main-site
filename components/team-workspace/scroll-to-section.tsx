"use client";

import { useEffect } from "react";

/**
 * Brings the section named in the address into view, unfolded. These pages arrive after
 * their loading screen, by which time the browser has already looked for it.
 */
export function ScrollToSection() {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    const section = id ? document.getElementById(id) : null;
    if (section instanceof HTMLDetailsElement) section.open = true;
    section?.scrollIntoView();
  }, []);
  return null;
}
