import { createClient } from "@supabase/supabase-js";
import { emailBookShare } from "@/lib/share-emails";

/**
 * Emails an invitation to someone's book that was just saved in the BlendIQ app, which can't send
 * email itself. Like the team invitations, any origin may call this, because the caller is known by
 * the access token they send and never by a cookie.
 */
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST",
  "Cache-Control": "no-store",
};
const respond = (body: object, status = 200) => Response.json(body, { status, headers });
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function OPTIONS() {
  return new Response(null, { status: 204, headers });
}

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return respond({ error: "Sign in first." }, 401);
  const body = await request.json().catch(() => null);
  const shareId = body?.shareId;
  if (typeof shareId !== "string" || !uuid.test(shareId)) return respond({ error: "Choose an invitation." }, 400);

  try {
    // Everything is read as the caller, so the database decides what they may see.
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user: sender } } = await supabase.auth.getUser(token);
    if (!sender) return respond({ error: "Sign in first." }, 401);

    const { data, error } = await supabase.rpc("book_shares");
    if (error) throw error;
    const mine = (data?.mine ?? []) as { share_id: string; email: string; status: string }[];
    const share = mine.find(({ share_id, status }) => share_id === shareId && status === "invited");
    if (!share) return respond({ error: "This invitation is no longer open." }, 404);

    const result = await emailBookShare(
      { shareId, email: share.email },
      { sender, name: String(sender.user_metadata?.full_name ?? "") },
    );
    return respond({ result });
  } catch (error) {
    console.error("Unable to email a book invitation from BlendIQ.", error);
    return respond({ result: "failed" });
  }
}
