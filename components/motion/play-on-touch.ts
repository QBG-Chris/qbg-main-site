import { useEffect } from "react";

/**
 * Without a pointer to hover with, plays each `live-card` inside an element as it passes the
 * middle of the screen (see `live:` in globals.css). Cards that are always playing are left alone.
 */
export function usePlayOnTouch(id: string) {
  useEffect(() => {
    if (!matchMedia("(hover: none)").matches) return;
    const observer = new IntersectionObserver(
      (entries) => entries.forEach(({ target, isIntersecting }) => target.toggleAttribute("data-live", isIntersecting)),
      { rootMargin: "-45% 0px -45% 0px" },
    );
    document.getElementById(id)?.querySelectorAll(".live-card:not([data-live])").forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [id]);
}
