import "server-only";
import type { User } from "@supabase/supabase-js";
import { emailHtml } from "@/lib/email-design";
import { safeName, sendEmail } from "@/lib/mail";
import type { InvitationEmailResult } from "@/lib/organization-invitations";
import { SITE_URL } from "@/lib/seo";
import { salonService } from "@/lib/salon/access";

/**
 * Emails someone a stylist just invited to their book. They answer it in the BlendIQ app, signed in
 * with this address, so nothing in the email is a credential.
 */
export async function emailBookShare(
  { shareId, email }: { shareId: string; email: string },
  { sender, name }: { sender: User; name: string },
): Promise<InvitationEmailResult> {
  try {
    // The email names its sender by address, so it has to be one they have confirmed.
    if (!sender.email || !sender.email_confirmed_at) return "failed";
    const { data: claim, error } = await salonService()
      .rpc("claim_share_email", { p_share_id: shareId, p_sender: sender.id });
    if (error) throw error;
    if (claim === "recipient" || claim === "sender") return claim;
    if (claim !== "send") throw new Error(claim === "site" ? "The site’s daily limit was reached." : "The invitation is no longer open.");

    const stylist = safeName(name) || "A stylist";
    const heading = "You’re invited to a book";
    const body = `${stylist} (${sender.email}) would like to share their appointment book with you on BlendIQ. Sign in to the BlendIQ app with this email address, or create an account with it. The invitation is on your Home page and says what you’d be able to do. It works on every plan, including Free.`;
    const href = `${SITE_URL}/blend-iq`;
    const note = "The invitation is open for 14 days. If you don’t know this person, you can ignore this email.";
    await sendEmail({
      to: email,
      subject: `${stylist} shared a book with you on BlendIQ`,
      text: `${body}\n${href}\n\n${note}`,
      html: emailHtml({ art: "book_share", preview: "Answer the invitation in the BlendIQ app.", heading, body, button: "Get BlendIQ", href, note }),
    });
    return "sent";
  } catch (error) {
    console.error("Unable to email a book invitation.", error);
    return "failed";
  }
}
