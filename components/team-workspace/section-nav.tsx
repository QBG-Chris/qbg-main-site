"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** The pages of one salon's workspace that this person can open. */
export function SectionNav({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname();
  // The team is at the workspace's own address, which every other page's address starts with.
  const current = links.filter(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
  const active = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    // On a phone the row scrolls sideways, and the page itself shouldn't move.
    const link = active.current;
    const row = link?.closest("nav");
    if (link && row) row.scrollLeft = link.offsetLeft - (row.clientWidth - link.offsetWidth) / 2;
  }, [pathname]);
  return (
    <nav aria-label="Salon" className="relative mt-5 overflow-x-auto">
      <ul className="flex w-max gap-1.5 pb-1 @2xl:w-auto @2xl:flex-wrap">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href} ref={link === current ? active : undefined}
              aria-current={link === current ? (pathname === link.href ? "page" : "true") : undefined}
              className={cn(
                "flex min-h-11 items-center rounded-lg border px-3.5 text-sm font-medium transition-colors focus-visible:-outline-offset-2",
                link === current
                  ? "border-primary/30 bg-primary/10 text-foreground"
                  : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
