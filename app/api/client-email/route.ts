import { createClient } from "@supabase/supabase-js";
import { canSay, emailClient, isClientUpdate, type Visit } from "@/lib/client-emails";

/**
 * Emails a client about an appointment that was just saved in the BlendIQ app, which can't send
 * email itself.
 *
 * The app also runs in browsers on another origin. Any origin may call this, because the caller is
 * known by the access token they send and never by a cookie.
 */
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST",
  "Cache-Control": "no-store",
};
const respond = (body: object, status = 200) => Response.json(body, { status, headers });

export function OPTIONS() {
  return new Response(null, { status: 204, headers });
}

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return respond({ error: "Sign in first." }, 401);
  const body = await request.json().catch(() => null);
  const { appointmentId, update } = body ?? {};
  if (!Number.isSafeInteger(appointmentId) || appointmentId < 1 || !isClientUpdate(update)) {
    return respond({ error: "Choose an appointment and what to say about it." }, 400);
  }

  try {
    // Everything is read as the caller, so the database decides what they may see.
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user: sender } } = await supabase.auth.getUser(token);
    if (!sender) return respond({ error: "Sign in first." }, 401);

    const { data: visit, error } = await supabase
      .from("Appointments")
      .select("appointment_id, identity_id, client_name, client_email, services, appointment_date, appointment_start_time, status")
      .eq("appointment_id", appointmentId)
      .eq("user_id", sender.id)
      .maybeSingle<Visit & { identity_id: string | null }>();
    if (error) throw error;
    if (!visit) return respond({ error: "This appointment can’t be found." }, 404);
    if (!canSay(update, visit)) return respond({ error: "This appointment has changed." }, 409);

    const [contact, profile] = await Promise.all([
      visit.identity_id
        ? supabase.from("IdentityContacts").select("email").eq("identity_id", visit.identity_id).limit(1).maybeSingle()
        : { data: null, error: null },
      supabase.from("BookingProfiles").select("display_name, email").eq("user_id", sender.id).limit(1).maybeSingle(),
    ]);
    if (contact.error) throw contact.error;
    if (profile.error) throw profile.error;

    const result = await emailClient(
      update,
      // The same address claim_client_email counts.
      { ...visit, client_email: contact.data?.email?.trim() || visit.client_email?.trim() || null },
      {
        sender,
        name: profile.data?.display_name?.trim() || String(sender.user_metadata?.full_name ?? ""),
        email: profile.data?.email?.trim() || null,
      },
    );
    return respond({ result });
  } catch (error) {
    console.error("Unable to email a client from BlendIQ.", error);
    return respond({ result: "failed" });
  }
}
