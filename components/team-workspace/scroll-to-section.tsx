"use client";

import { useEffect } from "react";

/**
 * Brings the section named in the address into view. These pages arrive after their
 * loading screen, by which time the browser has already looked for it.
 */
export function ScrollToSection() {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);
  return null;
}
