import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Slides its content open and closed, at the pace of the site's disclosures. While it's closed
 * nothing in it can be seen or reached, but it keeps what was typed and forms still send it.
 *
 * Space around the content goes inside, so it closes too.
 */
export function Collapse({ open, className, children }: { open: boolean; className?: string; children: ReactNode }) {
  return (
    <div
      inert={!open}
      className={cn(
        "grid transition-[grid-template-rows,opacity,visibility] ease-out",
        open ? "grid-rows-[1fr] duration-200" : "invisible grid-rows-[0fr] opacity-0 duration-150",
      )}
    >
      {/* The margin leaves room for focus rings. */}
      <div className="min-h-0 min-w-0 overflow-clip [overflow-clip-margin:4px]">
        <div className={className}>{children}</div>
      </div>
    </div>
  );
}
