"use client";

import { useEffect, useEffectEvent, useRef, type ComponentProps, type MouseEvent } from "react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { RETRY, SaveAnimation, type SaveStage } from "@/components/ui/save-button-animation";
import { cn } from "@/lib/utils";

export type { SaveStage };

/**
 * A button that saves something and shows how it went, like the one in BlendIQ. Two drops of color
 * stir while it saves. If it works they blend into a check and the button fills with green. If it
 * doesn't, they split into an exclamation mark, the color drains out, and it offers to try again.
 *
 * Use it with `useSave`, which also says how it went in a toast.
 */
export function SaveButton({ stage, savedLabel = "Saved", onSettled, onClick, className, children, ...props }:
  Omit<ComponentProps<typeof Button>, "asChild"> & {
    stage: SaveStage;
    /** A word for what's done, such as "Added". */
    savedLabel?: string;
    /** Called once "Saved" has been seen, to go back to the label. */
    onSettled: () => void;
  }) {
  const button = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const animation = useRef<SaveAnimation>(null);
  const { resolvedTheme } = useTheme();
  const settle = useEffectEvent(onSettled);

  useEffect(() => {
    if (!button.current || !canvas.current || !label.current) return;
    const drawing = new SaveAnimation(button.current, canvas.current, label.current, () => settle());
    animation.current = drawing;
    const resized = new ResizeObserver(() => drawing.redraw());
    resized.observe(button.current);
    return () => {
      resized.disconnect();
      drawing.dispose();
      animation.current = null;
    };
  }, []);
  useEffect(() => animation.current?.show(stage, savedLabel), [stage, savedLabel]);
  useEffect(() => animation.current?.redraw(), [resolvedTheme]);

  const isBusy = stage === "saving" || stage === "saved";
  return (
    <Button
      {...props}
      ref={button}
      data-stage={stage}
      // Disabling it would take the keyboard's focus away in the middle of a save.
      aria-disabled={isBusy || undefined}
      aria-label={stage === "saving" ? "Saving" : stage === "saved" ? savedLabel : stage === "failed" ? `Not saved. ${RETRY}` : props["aria-label"]}
      onClick={(event: MouseEvent<HTMLButtonElement>) => (isBusy ? event.preventDefault() : onClick?.(event))}
      className={cn(
        "relative overflow-hidden data-[stage=failed]:border-(--status-error-ink) data-[stage=failed]:delay-300 data-[stage=saved]:border-transparent",
        isBusy && "cursor-default active:translate-y-0", className,
      )}
    >
      <span className="grid justify-items-center">
        <span ref={label} className="col-start-1 row-start-1 inline-flex items-center gap-[inherit]">{children}</span>
        {/* Room for either result, so the button never changes size. */}
        {[savedLabel, RETRY].map((word) => (
          <span key={word} aria-hidden className="invisible col-start-1 row-start-1 pl-[1.6em]">{word}</span>
        ))}
      </span>
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
    </Button>
  );
}
