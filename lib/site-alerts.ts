import "server-only";
import { emailHtml } from "@/lib/email-design";
import { sendEmail } from "@/lib/mail";

/**
 * Emails whoever runs this site about something that needs a person, at the address that contact
 * messages go to. It never throws, so what went wrong isn't made worse by it.
 */
export async function alertTeam(heading: string, body: string) {
  console.error(heading, body);
  try {
    const to = process.env.CONTACT_TO_EMAIL;
    if (!to) throw new Error("No address to alert.");
    await sendEmail({
      to,
      subject: heading,
      text: body,
      html: emailHtml({
        from: "Quantum Beauty Group", preview: body, heading, body,
        note: "The website sent this because it couldn’t sort it out by itself.",
      }),
    });
  } catch (error) {
    console.error("Unable to alert the team.", error);
  }
}
