import "server-only";
import { after } from "next/server";
import Stripe from "stripe";
import { emailHtml, type EmailArt } from "@/lib/email-design";
import { safeName, sendEmail } from "@/lib/mail";
import { roleLabel } from "@/lib/organization-roles";
import { countPeople, isPaidPlan, PLANS } from "@/lib/plan";
import { salonService } from "@/lib/salon/access";
import { SITE_URL } from "@/lib/seo";
import { membershipLabel, placeLabel, type StoredTerms } from "@/lib/team-terms";

/**
 * Emails about plans and teams. The shared database writes down who should hear about what, in the
 * same step as the change itself (BlendIQ's `billing_fixes` migration), so it doesn't matter whether
 * that came from the app, this site or Stripe, and nobody hears about anything twice. This words and
 * sends what's waiting. Whatever changes a plan or a team calls `sendEmailsSoon` afterward, and the
 * daily check sends what was missed.
 */
type Waiting = {
  id: string;
  kind: string;
  to: string | null;
  organization_id: string | null;
  salon: string | null;
  /** Who it's about, such as the person who joined. */
  person: string | null;
  details: StoredTerms & {
    until?: string; ends_at?: string; tier?: string; people?: number; role?: string;
    is_owner?: boolean; is_member?: boolean; had_seat?: boolean; keeps_clients?: boolean; needs_card?: boolean;
  };
};

type Message = {
  art: EmailArt;
  subject: string;
  heading: string;
  body: string;
  rows?: [string, string][];
  button: string;
  path: string;
  note: string;
  /** Also for whoever gets the salon's receipts, when that isn't its owner. */
  toPayer?: boolean;
};

const date = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "America/Chicago" });
const day = (value: string | undefined) => (value ? date.format(new Date(value)) : "");
const planName = (tier: string | undefined) => `BlendIQ ${isPaidPlan(tier) ? PLANS[tier].name : "Pro"}`;

/** What to say, or null for a kind this version of the site doesn't know. */
export function describeEmail({ kind, salon: name, person: who, organization_id: organization, details }: Waiting): Message | null {
  const salon = safeName(name ?? "") || "Your salon";
  const person = safeName(who ?? "") || "Someone";
  const workspace = `/account/organizations/${organization}`;
  const place = details.role ? placeLabel({ ...details, role: details.role }) : "";
  const pays: [string, string][] = details.billing && details.role
    ? [["Plan", membershipLabel({ ...details, role: details.role })]] : [];
  const everythingStays = "Everything you’ve saved stays where it is.";
  switch (kind) {
    case "payment_failed": {
      const plan = planName(details.tier);
      return {
        art: "salon_plan", subject: "Your BlendIQ payment didn’t go through", heading: "Let’s fix your payment",
        body: `We couldn’t charge you for ${plan}. Nothing has changed yet: it stays on until ${day(details.until)}, so you have time to fix it.`,
        rows: [["Plan", plan], ["Stays on until", day(details.until)]],
        button: "Fix your payment", path: "/account/billing",
        note: `Update your card, then pay the open invoice. If it isn’t paid by then, you’re on Free until it is. ${everythingStays}`,
      };
    }
    case "gift_ending": {
      const plan = planName(details.tier);
      const isTeams = details.tier === "teams";
      return {
        art: "salon_plan", subject: `Your free ${plan} ends on ${day(details.ends_at)}`, heading: "Your free plan is ending",
        body: `You’ve had ${plan} at no cost. It ends on ${day(details.ends_at)}, and then ${isTeams ? "your salon’s pages close, and everyone it covers is" : "you’re"} on BlendIQ Free.`,
        rows: [["Plan", `${plan}, at no cost`], ["Ends", day(details.ends_at)]],
        ...(isTeams ? { button: "See your salons", path: "/account" } : { button: "Compare plans", path: "/blend-iq/compare-plans" }),
        note: isTeams
          ? `To keep it going, open your salon and turn on Teams under Billing. You won’t be charged unless you do. ${everythingStays}`
          : `You won’t be charged unless you choose a plan. ${everythingStays}`,
      };
    }
    case "salon_payment_failed":
      return {
        art: "salon_plan", toPayer: true, subject: `${salon}’s BlendIQ payment didn’t go through`, heading: "The salon’s payment needs you",
        body: `We couldn’t charge ${salon} for BlendIQ Teams. It stays on until ${day(details.until)}, so there’s time to fix it.`,
        rows: [["Salon", salon], ["Teams stays on until", day(details.until)]],
        button: "Fix the payment", path: `${workspace}/billing`,
        note: "Update the salon’s card, then pay the open invoice. Its owner and managers can do that.",
      };
    case "seat_unpaid": {
      const people = countPeople(details.people ?? 1);
      return {
        art: "salon_plan", toPayer: true, subject: `${salon} couldn’t be charged for someone new`, heading: "Someone new isn’t paid for yet",
        body: `The charge for ${people} who joined ${salon} didn’t go through. They have Pro until ${day(details.until)}. After that theirs stops, and everyone else keeps it.`,
        rows: [["Not paid for", people], ["They have Pro until", day(details.until)]],
        button: "Fix the payment", path: `${workspace}/billing`,
        note: "Update the salon’s card, or try it again under Billing. Its owner and managers can do that.",
      };
    }
    case "salon_stopped":
      if (details.ends_at) {
        return {
          art: "salon_plan", subject: `${salon} is stopping its BlendIQ payments`, heading: "Your Pro is ending",
          body: `${salon} has BlendIQ Teams until ${day(details.ends_at)}, and your Pro is part of it. After that you’re on Free, unless you choose a plan of your own.`,
          rows: [["Paid by", salon], ["Ends", day(details.ends_at)]],
          button: "Choose a plan", path: "/blend-iq/compare-plans", note: `You’re still on the team. ${everythingStays}`,
        };
      }
      return details.is_owner ? {
        art: "salon_plan", subject: `${salon}’s BlendIQ plan has ended`, heading: "The salon’s plan has ended",
        body: `Its last payments didn’t go through, so ${salon} doesn’t have BlendIQ Teams any more. You can start again whenever you’re ready.`,
        button: "Turn on Teams", path: `${workspace}/billing`, note: "Everything your team has saved stays where it is.",
      } : {
        art: "salon_plan", subject: "Your BlendIQ Pro has ended", heading: "Your Pro has ended",
        body: `${salon} doesn’t pay for your BlendIQ Pro any more, so you’re on Free unless you have a plan of your own.`,
        button: "Compare plans", path: "/blend-iq/compare-plans", note: `You’re still on the team. ${everythingStays}`,
      };
    case "salon_resumed":
      return {
        art: "salon_plan", subject: `${salon} keeps paying for your BlendIQ`, heading: "Your Pro carries on",
        body: `${salon} has decided to go on paying for your BlendIQ Pro after all. There’s nothing you need to do.`,
        button: "See your plan", path: "/account/billing",
        note: "If you’ve started a plan of your own in the meantime, it ends and we refund the time you haven’t used.",
      };
    case "joined":
      return {
        art: "team_invite", subject: `${person} joined ${salon}`, heading: `${person} joined the team`,
        body: `${person} accepted the invitation to ${salon}.`, rows: [["Role", place], ...pays],
        button: "See your team", path: workspace,
        note: "You get this because you own the salon or sent the invitation.",
      };
    case "agreed":
      return {
        art: "team_role", subject: `${person} accepted the new role`, heading: `${person} said yes`,
        body: `${person} accepted what you offered at ${salon}. It’s in place now.`, rows: [["Role", place], ...pays],
        button: "See your team", path: workspace, note: "You get this because you own the salon or made the offer.",
      };
    case "declined":
      return {
        art: "team_role", subject: `${person} said no to ${salon}`, heading: `${person} said no`,
        body: details.is_member
          ? `${person} declined the new role at ${salon}. Nothing changes: they stay on the team as they were.`
          : `${person} declined the invitation to ${salon}.`,
        rows: place ? [["Offered", place]] : [],
        button: "See your team", path: workspace, note: "You get this because you own the salon or sent the invitation.",
      };
    case "left":
      return {
        art: "team_role", subject: `${person} left ${salon}`, heading: `${person} left the team`,
        body: `${person} isn’t on ${salon}’s team any more.${details.had_seat ? " Their seat is free again. If it was an extra one, the salon’s bill goes down." : ""}`,
        button: "See your team", path: workspace, note: "You get this because you own the salon.",
      };
    case "removed":
      return {
        art: "team_role", subject: `You’re no longer on ${salon}’s team`, heading: "You’re off the team",
        body: `${salon} took you off its team on BlendIQ. You keep your account and your own book.${
          details.keeps_clients ? " The salon keeps the clients you saw there, with those visits." : ""}${
          details.had_seat ? " Your seat there, and the Pro that came with it, has ended." : ""}`,
        button: "See your plan", path: "/account/billing",
        note: details.had_seat ? "You can choose a plan of your own at any time." : "If you pay for a plan yourself, it stays yours.",
      };
    case "handover_offered":
      return {
        art: "team_role", subject: `${person} wants to hand you ${salon}`, heading: "Take over the salon?",
        body: `${person} would like you to own ${salon} on BlendIQ. You’d choose its managers, and only you could stop its billing or close it.${
          details.needs_card ? " You add a card of your own first, and the salon is charged to that from then on." : ""}`,
        rows: [["Salon", salon], ["Your role", roleLabel("owner")]],
        button: "Answer", path: "/account", note: "It’s open for 14 days. Nothing changes until you accept.",
      };
    case "handover_accepted":
      return {
        art: "team_role", subject: `${person} owns ${salon} now`, heading: "The salon has a new owner",
        body: `${person} accepted, and owns ${salon} now. You’re a manager. If the salon was being charged, it goes to their card from now on, and yours has been removed.`,
        rows: [["Owner", person], ["Your role", roleLabel("admin")]],
        button: "Open the salon", path: workspace, note: "Only the owner can hand it back to you.",
      };
    case "handover_declined":
      return {
        art: "team_role", subject: `${person} said no to owning ${salon}`, heading: `${person} said no`,
        body: `${person} doesn’t want to take over ${salon}. You’re still its owner.`,
        button: "See your team", path: workspace, note: "You can ask them again, or another manager.",
      };
    default:
      return null;
  }
}

/** Where the salon's receipts go, which can be someone other than its owner. */
async function payerOf(organizationId: string): Promise<string | null> {
  const { data, error } = await salonService().from("salon_plans")
    .select("stripe_customer_id").eq("organization_id", organizationId).maybeSingle();
  if (error || !data || !process.env.STRIPE_SECRET_KEY) return null;
  const customer = await new Stripe(process.env.STRIPE_SECRET_KEY).customers.retrieve(data.stripe_customer_id);
  return customer.deleted ? null : customer.email;
}

async function send(waiting: Waiting) {
  const message = describeEmail(waiting);
  if (!message || !waiting.to) return;
  const { art, subject, heading, body, rows, button, path, note } = message;
  const href = `${SITE_URL}${path}`;
  const content = {
    subject, text: `${body}\n${href}\n\n${note}`,
    html: emailHtml({ art, preview: body, heading, body, rows, button, href, note }),
  };
  await sendEmail({ to: waiting.to, ...content });
  if (!message.toPayer || !waiting.organization_id) return;
  try {
    const payer = await payerOf(waiting.organization_id);
    if (payer && payer.toLowerCase() !== waiting.to.toLowerCase()) await sendEmail({ to: payer, ...content });
  } catch (error) {
    // The owner knows. Trying all of it again would only tell them twice.
    console.error("Unable to email whoever pays for a salon.", error);
  }
}

/** Sends what's waiting. It never throws, and one that can't be sent is tried again later. */
export async function sendWaitingEmails() {
  try {
    const { data, error } = await salonService().rpc("claim_emails");
    if (error) throw error;
    const sent: string[] = [];
    for (const waiting of (data ?? []) as Waiting[]) {
      try {
        await send(waiting);
        sent.push(waiting.id);
      } catch (error) {
        console.error("Unable to send an email about a plan or a team.", waiting.kind, error);
      }
    }
    if (!sent.length) return;
    const finished = await salonService().rpc("finish_emails", { p_ids: sent });
    if (finished.error) throw finished.error;
  } catch (error) {
    console.error("Unable to send waiting emails.", error);
  }
}

/** The same, once whoever made the change has their answer. */
export const sendEmailsSoon = () => after(sendWaitingEmails);
