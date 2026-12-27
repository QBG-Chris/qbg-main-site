import { createClient } from "@supabase/supabase-js";
import { emailInvitation } from "@/lib/organization-invitations";
import { offerTo, type OrganizationPeople } from "@/lib/organizations";

/**
 * Emails an invitation that was just saved in the BlendIQ app, which can't send email itself.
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
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function OPTIONS() {
  return new Response(null, { status: 204, headers });
}

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return respond({ error: "Sign in first." }, 401);
  const body = await request.json().catch(() => null);
  const { organizationId, invitationId } = body ?? {};
  if (typeof organizationId !== "string" || !uuid.test(organizationId) ||
      typeof invitationId !== "string" || !uuid.test(invitationId)) {
    return respond({ error: "Choose an invitation." }, 400);
  }

  try {
    // Everything is read as the caller, so the database decides what they may see.
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: { user: sender } } = await supabase.auth.getUser(token);
    if (!sender) return respond({ error: "Sign in first." }, 401);

    const [people, organization] = await Promise.all([
      supabase.rpc("team_people", { p_organization_id: organizationId }),
      supabase.from("Organizations").select("organization_name").eq("oganization_id", organizationId).maybeSingle(),
    ]);
    // Only the owner and managers are given any invitations.
    const { members = [], invitations = [] } = (people.data ?? {}) as Partial<OrganizationPeople>;
    const invitation = invitations.find(({ invitation_id }) => invitation_id === invitationId);
    if (!invitation) return respond({ error: "This invitation is no longer open." }, 404);

    const result = await emailInvitation(invitation, {
      organizationName: organization.data?.organization_name || "Organization",
      sender,
      isMember: members.some((member) => offerTo(member, [invitation])),
    });
    return respond({ result });
  } catch (error) {
    console.error("Unable to email an invitation from BlendIQ.", error);
    return respond({ result: "failed" });
  }
}
