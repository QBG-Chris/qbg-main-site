"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Whether most of an element has been scrolled to. Once it has, it stays that way. */
export function useSeen<T extends Element>() {
  const ref = useRef<T>(null);
  const [isSeen, setIsSeen] = useState(false);

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setIsSeen(true);
        observer.disconnect();
      },
      { threshold: 0.75 },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return [ref, isSeen] as const;
}

/** Plays the picture inside it once, when most of it has been scrolled to (see `live:` in globals.css). */
export default function PlayWhenSeen({ className, children }: { className?: string; children: ReactNode }) {
  const [picture, isSeen] = useSeen<HTMLDivElement>();
  return (
    <div ref={picture} aria-hidden="true" data-live={isSeen || undefined} className={cn("live-card", className)}>
      {children}
    </div>
  );
}
