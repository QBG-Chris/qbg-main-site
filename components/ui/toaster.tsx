"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CircleAlert, CircleCheck, TriangleAlert, X } from "lucide-react";
import { dismissToast, toastStore, type Toast, type ToastTone } from "@/lib/toasts";
import { cn } from "@/lib/utils";

/** Longer for what someone has to act on. Pointing at a toast or moving into it keeps it there. */
const SECONDS: Record<ToastTone, number> = { success: 4, warning: 8, error: 8 };

const tones = {
  success: { Icon: CircleCheck, name: "Done", look: "border-(--status-success-line) bg-(--status-success-soft) text-(--status-success-ink)" },
  warning: { Icon: TriangleAlert, name: "Check this", look: "border-(--status-warning-line) bg-(--status-warning-soft) text-(--status-warning-ink)" },
  error: { Icon: CircleAlert, name: "That didn’t work", look: "border-(--status-error-line) bg-(--status-error-soft) text-(--status-error-ink)" },
};

function ToastCard({ toast: { id, tone, message } }: { toast: Toast }) {
  const { Icon, name, look } = tones[tone];
  const [leaving, setLeaving] = useState(false);
  const [held, setHeld] = useState(false);
  const left = useRef(SECONDS[tone] * 1000);

  useEffect(() => {
    if (held || leaving) return;
    const started = Date.now();
    const timer = window.setTimeout(() => setLeaving(true), left.current);
    return () => {
      window.clearTimeout(timer);
      // There's always time to read it after letting go.
      left.current = Math.max(1500, left.current - (Date.now() - started));
    };
  }, [held, leaving]);

  return (
    <li
      onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
      onAnimationEnd={() => leaving && dismissToast(id)}
      className={cn(
        "pointer-events-auto flex items-start gap-2.5 rounded-xl border p-3.5 pr-2 text-sm font-medium shadow-lg duration-200",
        leaving ? "animate-out fade-out-0 slide-out-to-bottom-3 fill-mode-forwards" : "animate-in fade-in-0 slide-in-from-bottom-4", look,
      )}
    >
      <Icon className="mt-px size-5 shrink-0" aria-hidden />
      <p className="min-w-0 flex-1 py-px wrap-anywhere"><span className="sr-only">{name}: </span>{message}</p>
      <button
        type="button" aria-label="Dismiss" onClick={() => setLeaving(true)}
        className="-my-1.5 grid size-9 shrink-0 place-items-center rounded-lg opacity-70 hover:opacity-100 focus-visible:-outline-offset-2 focus-visible:opacity-100"
      >
        <X className="size-4" aria-hidden />
      </button>
    </li>
  );
}

const none: readonly Toast[] = [];

/** How each action went, in a corner of the page. It's in the root layout, so a toast outlives the page that showed it. */
export function Toaster() {
  const toasts = useSyncExternalStore(toastStore.subscribe, toastStore.read, () => none);
  return (
    // Always here, since screen readers only announce what's added to something they know.
    <section aria-label="Notifications" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-0 z-70 flex justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:justify-end sm:p-6 print:hidden">
      <ol className="flex w-full max-w-sm flex-col gap-2.5">
        {toasts.map((toast) => <ToastCard key={toast.id} toast={toast} />)}
      </ol>
    </section>
  );
}
