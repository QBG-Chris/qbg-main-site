import type { FormResult } from "@/lib/form-result";

export type ToastTone = "success" | "warning" | "error";
export type Toast = { id: number; tone: ToastTone; message: string };

/** How many show at once. More than a few is a wall of text. */
const MOST = 3;

let toasts: readonly Toast[] = [];
let count = 0;
const listeners = new Set<() => void>();

function change(next: readonly Toast[]) {
  toasts = next;
  for (const listener of listeners) listener();
}

export const toastStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  read: () => toasts,
};

/** The same message again takes the place of the one that's showing. Answers with the toast's id. */
export function showToast(message: string, tone: ToastTone) {
  const others = toasts.filter((toast) => toast.message !== message || toast.tone !== tone);
  change([...others, { id: ++count, tone, message }].slice(-MOST));
  return count;
}

export const dismissToast = (id: number) => change(toasts.filter((toast) => toast.id !== id));

/** Says how an action went. */
export function announce({ error, warning, success }: FormResult) {
  if (error) return showToast(error, "error");
  if (warning) return showToast(warning, "warning");
  return success ? showToast(success, "success") : undefined;
}
