import "server-only";
import createClient from "@/app/supabase/server";

export const TRY_AGAIN = "Couldn’t save this change. Refresh the page and try again.";

/**
 * Runs one of the database's team functions as the signed-in person. Each function checks their
 * role itself and words its refusals (P0001) for them to read.
 */
export async function callTeam(name: string, args: Record<string, unknown> = {}): Promise<{ data?: unknown; error?: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name, args);
  if (!error) return { data };
  if (error.code === "P0001") return { error: error.message };
  console.error(`The team function ${name} failed.`, error);
  return { error: TRY_AGAIN };
}

/**
 * The same for a page, which shows a refusal in place of what it would have. Anything else that goes
 * wrong is thrown, so that it never looks like an empty list.
 */
export async function readTeam<T>(name: string, args: Record<string, unknown>): Promise<{ data: T; refusal?: undefined } | { data?: undefined; refusal: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name, args);
  if (!error) return { data };
  if (error.code === "P0001") return { refusal: error.message };
  throw new Error(`The team function ${name} failed.`, { cause: error });
}
