/**
 * How an action went, in words for the person who asked for it. There's one of the three messages.
 * The page shows it in a toast, so say what changed: "Business hours saved."
 */
export type FormResult = {
  success?: string;
  /** It worked, but something needs attention, or nobody can tell whether it worked. */
  warning?: string;
  /** It didn't work, and trying again might. */
  error?: string;
  /** With a `warning`: the change itself was saved. */
  saved?: boolean;
};

/** Whether the change was made, so there's nothing to try again. */
export const wasSaved = ({ success, warning, saved }: FormResult) => Boolean(success || (warning && saved));
