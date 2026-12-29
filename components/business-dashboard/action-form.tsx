"use client";

import { useEffect, useId, useRef, type FormEvent, type ReactNode } from "react";
import { useSave } from "@/components/business-dashboard/use-save";
import { SaveButton } from "@/components/ui/save-button";
import { wasSaved, type FormResult } from "@/lib/form-result";

/** What a finished button says, by the first word of its label. */
const DONE: Record<string, string> = {
  Add: "Added", Create: "Created", Delete: "Deleted", Pay: "Paid", Record: "Recorded", Remove: "Removed", Save: "Saved", Send: "Sent",
  Sign: "Signed", Update: "Updated", Withdraw: "Withdrawn",
};
export const doneLabel = (label: string) => DONE[label.split(" ", 1)[0]] ?? "Done";

export function ActionForm({
  action,
  children,
  submitLabel,
  savedLabel = doneLabel(submitLabel),
  variant = "default",
  resetOnSuccess = false,
  redirected,
  onOptimistic,
}: {
  action: (state: FormResult, form: FormData) => Promise<FormResult>;
  children?: ReactNode;
  submitLabel: string;
  savedLabel?: string;
  variant?: "default" | "outline" | "destructive";
  resetOnSuccess?: boolean;
  /** What to say when it worked and the action leads to another page. */
  redirected?: string;
  /**
   * Show the expected result with a `useOptimistic` setter. React replaces it with the saved
   * data, or undoes it if the action fails. Leave it out when money moves or a contract is
   * signed or ended, so the page never claims something that hasn't happened.
   */
  onOptimistic?: (form: FormData) => void;
}) {
  const { stage, result, isPending, save, onSettled } = useSave((form: FormData) => action({}, form), { redirected });
  const form = useRef<HTMLFormElement>(null);
  const problemId = useId();
  // A toast goes away, and this has to be read while putting it right.
  const problem = isPending ? undefined : result.error ?? result.warning;

  useEffect(() => {
    if (wasSaved(result) && resetOnSuccess) form.current?.reset();
  }, [result, resetOnSuccess]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    save(data, () => onOptimistic?.(data));
  }

  return (
    <form ref={form} onSubmit={submit} className="space-y-4">
      {/* The button stays out of this, as a disabled one would lose the keyboard's focus. */}
      {children && <fieldset disabled={isPending} className="min-w-0 space-y-4 transition-opacity disabled:opacity-65">{children}</fieldset>}
      {problem && (
        <p id={problemId} className={`text-sm font-medium motion-safe:animate-in motion-safe:fade-in-0 ${result.error ? "text-destructive" : "text-(--status-warning-ink)"}`}>
          {problem}
        </p>
      )}
      <SaveButton
        type="submit" variant={variant} stage={stage} savedLabel={savedLabel} onSettled={onSettled}
        aria-describedby={problem ? problemId : undefined}
      >
        {submitLabel}
      </SaveButton>
    </form>
  );
}
