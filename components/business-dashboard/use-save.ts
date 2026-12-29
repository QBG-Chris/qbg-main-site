"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { unstable_rethrow } from "next/navigation";
import type { SaveStage } from "@/components/ui/save-button";
import { wasSaved, type FormResult } from "@/lib/form-result";
import { announce, dismissToast, showToast } from "@/lib/toasts";

/** An unanswered request may still have been saved, so ask people to look before repeating it. */
export function connectionError(error: unknown): FormResult {
  // Redirects and "not found" also arrive as errors. Next.js handles those.
  unstable_rethrow(error);
  return { warning: "We couldn’t confirm this was saved. Refresh the page to check before trying again." };
}

const isRedirect = (error: unknown) =>
  typeof error === "object" && error !== null && "digest" in error && String(error.digest).startsWith("NEXT_REDIRECT");

/**
 * Runs an action for a `SaveButton`, and says how it went in a toast. The toast shows even when the
 * change takes the button off the page, such as removing the row it's in.
 */
export function useSave<Input>(work: (input: Input) => Promise<FormResult>, { redirected }: {
  /** What to say when the action worked and leads to another page. */
  redirected?: string;
} = {}) {
  const toast = useRef<number>(undefined);
  const [result, dispatch, isPending] = useActionState(async (_: FormResult, input: Input) => {
    const next = await work(input).catch((error) => {
      if (redirected && isRedirect(error)) showToast(redirected, "success");
      return connectionError(error);
    });
    toast.current = announce(next);
    return next;
  }, {});
  const [input, setInput] = useState<Input>();
  // The result whose "Saved" has been seen.
  const [seen, setSeen] = useState<FormResult>();
  const stage: SaveStage = isPending ? "saving" : result.error ? "failed" : wasSaved(result) && seen !== result ? "saved" : "ready";

  return {
    stage,
    result,
    isPending,
    /** What was asked for last, for controls with more than one button. */
    input,
    /** `optimistic` can show the change right away, with `useOptimistic`. */
    save(next: Input, optimistic?: () => void) {
      if (stage === "saving" || stage === "saved") return;
      // How it went last time isn't true any more.
      if (toast.current) dismissToast(toast.current);
      setInput(() => next);
      startTransition(() => {
        optimistic?.();
        dispatch(next);
      });
    },
    onSettled: () => setSeen(result),
  };
}
