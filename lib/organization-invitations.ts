import "server-only";
import type { User } from "@supabase/supabase-js";
import { emailHtml } from "@/lib/email-design";
import { safeName, sendEmail } from "@/lib/mail";
import { roleLabel } from "@/lib/organization-roles";
import { invitationPath, type OrganizationInvitation } from "@/lib/organizations";
import { EMPLOYMENT, termsOf, type TeamTerms } from "@/lib/team-terms";
import { SITE_URL } from "@/lib/seo";
import { salonService } from "@/lib/salon/access";

/** Why an invitation wasn't emailed: a daily limit for that address or that sender, or anything else. */
export type InvitationEmailResult = "sent" | "recipient" | "sender" | "failed";

const planOf = ({ takes_clients: takesClients, billing }: TeamTerms) =>
  !takesClients ? "a free account" : billing === "organization" ? "a seat the salon pays for" : "BlendIQ Pro paid by you";

/**
 * Emails someone about an invitation that was just saved. The link only opens a page where they have
 * to sign in with the invited address, so it isn't a credential.
 */
export async function emailInvitation(
  { invitation_id: id, email, ...offer }: Pick<OrganizationInvitation, "invitation_id" | "email" | "role" | "employment_type" | "billing" | "takes_clients">,
  { organizationName, sender, isMember }: {
    organizationName: string;
    sender: User;
    /** Whether they're already on the team and this offers them another role. */
    isMember: boolean;
  },
): Promise<InvitationEmailResult> {
  try {
    // The email names its sender by address, so it has to be one they have confirmed.
    if (!sender.email || !sender.email_confirmed_at) return "failed";

    // Anyone can create an organization, so the database limits how much they can send from here.
    const { data: claim, error } = await salonService()
      .rpc("claim_invitation_email", { invitation: id, sender: sender.id });
    if (error) throw error;
    if (claim === "recipient" || claim === "sender") return claim;
    if (claim !== "send") throw new Error(claim === "site" ? "The site’s daily limit was reached." : "The invitation is no longer open.");

    const name = safeName(organizationName);
    const heading = isMember ? "You’ve been offered a new role" : "You’re invited to a team";
    const terms = termsOf(offer);
    const role = roleLabel(terms?.role ?? offer.role);
    // Nobody should have to sign in to learn that they'd be paying.
    const place = terms
      ? ` It’s for ${EMPLOYMENT[terms.employment_type].label.toLowerCase()} work, with ${planOf(terms)}.`
      : "";
    const body = isMember
      ? `${sender.email} offered you the ${role} role at “${name}” on BlendIQ.${place} Sign in to see what it shares before you accept. Until then, your role stays the same.`
      : `${sender.email} invited you to join “${name}” on BlendIQ. Your role would be ${role}.${place} Sign in or create an account with this email address to see what it means before you accept.`;
    const intro = isMember
      ? `${sender.email} offered you another role at “${name}” on BlendIQ. Sign in to see what it shares before you accept. Until then, your role stays the same.`
      : `${sender.email} invited you to join “${name}” on BlendIQ. Sign in or create an account with this email address to see what it means before you accept.`;
    const rows: [string, string][] = [[isMember ? "New role" : "Your role", role]];
    if (terms) {
      rows.push(["Work", EMPLOYMENT[terms.employment_type].label]);
      rows.push(["Plan", planOf(terms).replace(/^./, (first) => first.toUpperCase())]);
    }
    const href = `${SITE_URL}${invitationPath(id)}`;
    const note = "The invitation is open for 14 days. You can also answer it in the BlendIQ app. If you don’t know this person, you can ignore this email.";
    await sendEmail({
      to: email,
      subject: isMember ? "Your new role on BlendIQ" : "Your BlendIQ team invitation",
      text: `${body}\n${href}\n\n${note}`,
      html: emailHtml({
        art: isMember ? "team_role" : "team_invite",
        preview: isMember ? "See what the role shares before you accept." : "See what joining means before you accept.",
        heading, body: intro, rows, button: "See the invitation", href, note,
      }),
    });
    return "sent";
  } catch (error) {
    console.error("Unable to email an organization invitation.", error);
    return "failed";
  }
}
