import { passwordGuidance } from "@/lib/salon/password";

/** Says what to do about an error from Supabase Auth, which explains the rarer ones itself. */
export function authErrorText(error: unknown, fallback: string) {
  if (!(error instanceof Error)) return fallback;
  switch ((error as { code?: string }).code) {
    case "invalid_credentials":
      return "That email and password don’t match. Check both, or reset your password.";
    case "weak_password":
      return passwordGuidance;
    case "same_password":
      return "Choose a password that’s different from your current one.";
    case "over_email_send_rate_limit":
      return "Wait a minute before asking for another email.";
    case "over_request_rate_limit":
      return "Too many tries. Wait a few minutes, then try again.";
  }
  return error.name === "AuthRetryableFetchError" ? fallback : error.message;
}

/**
 * What an emailed link brought back to the welcome page. Supabase sends password resets here too
 * when the reset page isn't in its redirect URLs. Those requested in BlendIQ say what they are, but
 * a code from this site doesn't, so the reset page still has to be allowed there.
 */
export function readEmailLink({ search, hash }: Pick<Location, "search" | "hash">) {
  const query = new URLSearchParams(search);
  const fragment = new URLSearchParams(hash.slice(1));
  if (query.has("error") || fragment.has("error")) return "failed";
  if (fragment.get("type") === "recovery" && fragment.has("access_token")) return "recovery";
  return fragment.has("access_token") || query.has("code") ? "confirmed" : null;
}
