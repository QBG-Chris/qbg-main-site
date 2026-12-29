import "server-only";
import type { User } from "@supabase/supabase-js";
import { emailHtml } from "@/lib/email-design";
import { isEmailAddress, safeName, sendEmail } from "@/lib/mail";
import { salonService } from "@/lib/salon/access";

/**
 * What a client can hear about, named like `AppointmentSmsType` in the BlendIQ app. `says` is the
 * plain text. The designed email has `news`, with the time beside `label`.
 */
const UPDATES = {
  bookingConfirmed: {
    statuses: ["confirmed", "scheduled"],
    subject: "Your appointment is confirmed",
    art: "visit_booked",
    label: "When",
    news: (stylist: string) => `${stylist} confirmed your appointment.`,
    says: (stylist: string, when: string) => `${stylist} confirmed your appointment on ${when}.`,
  },
  bookingRescheduled: {
    statuses: ["confirmed", "scheduled"],
    subject: "Your appointment has a new time",
    art: "visit_moved",
    label: "New time",
    news: (stylist: string) => `${stylist} accepted your booking request with a different time.`,
    says: (stylist: string, when: string) =>
      `${stylist} accepted your booking request with a different time. Your appointment is on ${when}.`,
  },
  bookingDenied: {
    statuses: ["denied"],
    subject: "About your booking request",
    art: "visit_canceled",
    label: "Requested",
    news: (stylist: string) => `${stylist} can’t take your booking request.`,
    says: (stylist: string, when: string) => `${stylist} can’t take your booking request for ${when}.`,
  },
  booked: {
    statuses: ["scheduled", "confirmed"],
    subject: "Your appointment is booked",
    art: "visit_booked",
    label: "When",
    news: (stylist: string) => `${stylist} booked an appointment for you.`,
    says: (stylist: string, when: string) => `${stylist} booked an appointment for you on ${when}.`,
  },
  seriesBooked: {
    statuses: ["scheduled", "confirmed"],
    subject: "Your appointments are booked",
    art: "visit_booked",
    label: "Starting",
    news: (stylist: string) => `${stylist} booked recurring appointments for you.`,
    says: (stylist: string, when: string) => `${stylist} booked recurring appointments for you, starting ${when}.`,
  },
  rescheduled: {
    statuses: ["scheduled", "confirmed"],
    subject: "Your appointment has a new time",
    art: "visit_moved",
    label: "New time",
    news: (stylist: string) => `${stylist} moved your appointment.`,
    says: (stylist: string, when: string) => `${stylist} moved your appointment to ${when}.`,
  },
  cancelled: {
    statuses: ["cancelled"],
    subject: "Your appointment is canceled",
    art: "visit_canceled",
    label: "When",
    news: (stylist: string) => `${stylist} canceled your appointment.`,
    says: (stylist: string, when: string) => `${stylist} canceled your appointment on ${when}.`,
  },
  seriesCancelled: {
    statuses: ["cancelled"],
    subject: "Your appointments are canceled",
    art: "visit_canceled",
    label: "Starting",
    news: (stylist: string) => `${stylist} canceled your recurring appointments, from this one onward.`,
    says: (stylist: string, when: string) => `${stylist} canceled your recurring appointments from ${when} onward.`,
  },
} as const;

export type ClientUpdate = keyof typeof UPDATES;
export const isClientUpdate = (value: unknown): value is ClientUpdate =>
  typeof value === "string" && Object.hasOwn(UPDATES, value);

export type Visit = {
  appointment_id: number;
  client_name: string | null;
  client_email: string | null;
  services: string | null;
  appointment_date: string;
  appointment_start_time: string;
  status: string | null;
};

/** `client` and `sender` are daily limits, for that client's address and for the stylist. */
export type ClientEmailResult = "sent" | "client" | "sender" | "no_address" | "failed";

/** "Tuesday, January 5 at 10:00 AM", in the salon's own time. */
function when({ appointment_date: date, appointment_start_time: time }: Visit) {
  const start = new Date(`${date}T${time.slice(0, 5)}:00Z`);
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(start);
  return `${part({ weekday: "long", month: "long", day: "numeric" })} at ${part({ hour: "numeric", minute: "2-digit" })}`;
}

/** Whether what the app wants to say is true of the appointment, which also has to be ahead of us. */
export function canSay(update: ClientUpdate, visit: Visit, now = new Date()) {
  const statuses: readonly string[] = UPDATES[update].statuses;
  // Salons are behind UTC, so today there can still be yesterday's date.
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return statuses.includes(visit.status ?? "scheduled") && visit.appointment_date >= yesterday;
}

/**
 * Tells a client about their appointment for a stylist whose plan doesn't text them. Everything is
 * written here from the saved appointment, so nobody can send words of their own from QBG's address.
 */
export async function emailClient(
  update: ClientUpdate,
  visit: Visit,
  { sender, name, email }: {
    sender: User;
    /** How clients know the stylist. */
    name: string;
    /** The address on the stylist's booking page, if they show one. Answers go there. */
    email: string | null;
  },
): Promise<ClientEmailResult> {
  try {
    if (!visit.client_email) return "no_address";
    // Someone could sign up with an address that isn't theirs.
    if (!sender.email_confirmed_at || !isEmailAddress(visit.client_email)) return "failed";

    // Anyone can have a Free account, so the database limits how much they can send from here.
    const { data: claim, error } = await salonService()
      .rpc("claim_client_email", { p_appointment_id: visit.appointment_id, p_sender: sender.id });
    if (error) throw error;
    if (claim === "recipient") return "client";
    if (claim === "sender") return claim;
    if (claim !== "send") throw new Error(claim === "site" ? "The site’s daily limit was reached." : "Nobody to email.");

    const stylist = safeName(name) || "Your stylist";
    const client = safeName(visit.client_name ?? "").split(" ")[0];
    const services = safeName(visit.services ?? "");
    const replyTo = isEmailAddress(email) ? email : undefined;
    const { subject, art, label, news, says } = UPDATES[update];
    const hello = `Hi ${client || "there"},`;
    const body = [
      hello,
      says(stylist, when(visit)),
      services && `Service: ${services}.`,
    ].filter(Boolean).join(" ");
    const note = replyTo
      ? `Reply to this email to reach ${stylist}.`
      : `Please contact ${stylist} directly with any questions, because replies to this email aren’t read.`;
    await sendEmail({
      to: visit.client_email,
      subject,
      text: `${body}\n\n${note} It was sent through BlendIQ, which they use to run their book.`,
      html: emailHtml({
        from: { stylist }, art, preview: `${label}: ${when(visit)}`, heading: subject, body: `${hello} ${news(stylist)}`,
        rows: [[label, when(visit)], ...(services ? [["Service", services] as const] : [])],
        note,
      }),
      fromName: `${stylist} via BlendIQ`,
      replyTo,
    });
    return "sent";
  } catch (error) {
    console.error("Unable to email a client about their appointment.", error);
    return "failed";
  }
}
