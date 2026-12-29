"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sendEmailsSoon } from "@/lib/account-emails";
import { requireUser } from "@/lib/auth";
import type { FormResult } from "@/lib/form-result";
import { MOST_INVITES, parseEmails } from "@/lib/invite-emails";
import { emailInvitation, type InvitationEmailResult } from "@/lib/organization-invitations";
import type { AssignableRole } from "@/lib/organization-roles";
import {
  getMyInvitations, getOrganizationPeople, getTeamPlan, offerTo, organizationPath, requireOrganizationManager, requireOrganizationMember,
  type MyPlace,
} from "@/lib/organizations";
import { acceptWithCard, startHandoverCard } from "@/lib/salon-handover";
import { settleAfterChange, settleSalonPlan } from "@/lib/salon-plans";
import { callTeam } from "@/lib/team-functions";
import { BILLING_CHOICES, TEAM_MEMBERSHIP, termArguments, termsFrom, termsOf, withRules, type TeamTerms } from "@/lib/team-terms";
import { formText } from "@/lib/utils";

/** Reloads the members either way, since a refusal often means someone else changed them first. */
async function changeOrganization(organizationId: string, name: string, args: Record<string, string>) {
  const { user: sender, membership: { organizationName } } = await requireOrganizationManager(organizationId);
  const result = await callTeam(name, args);
  // Every page of the workspace, as the menu, the bill and the calendar follow from who's on the team.
  revalidatePath(organizationPath(organizationId), "layout");
  return { ...result, sender, organizationName };
}

/** The invitation is saved either way, so whoever sent it can still pass it on. */
const notEmailed: Record<Exclude<InvitationEmailResult, "sent">, string> = {
  recipient: "that address has already had 3 invitation emails in the last day",
  sender: "you’ve reached the limit of 20 invitation emails a day",
  failed: "the email couldn’t be sent",
};
const letThemKnow = "Let them know to sign in here or in BlendIQ to accept it.";

const chooseAll = "Choose an employment type, a role and who pays for their Pro.";

/** Emails a few at a time, as the mail server only takes so many at once. */
async function inTurn<T, R>(items: T[], work: (item: T) => Promise<R>) {
  const done: R[] = [];
  for (let from = 0; from < items.length; from += 5) done.push(...await Promise.all(items.slice(from, from + 5).map(work)));
  return done;
}

/** Invites one person, or everyone in a list, on the same terms. */
export async function invitePeople(organizationId: string, _: FormResult, form: FormData): Promise<FormResult> {
  const emails = parseEmails(formText(form, "emails"));
  const terms = termsFrom(form);
  // One that was sent before there were terms can be sent again as it was.
  const role = formText(form, "role") as AssignableRole;
  const renewsRole = formText(form, "only_role") === "yes";
  if (!emails.length) return { error: "Enter an email address." };
  if (emails.length > MOST_INVITES) return { error: `Invite up to ${MOST_INVITES} people at a time.` };
  if (!terms && !renewsRole) return { error: chooseAll };

  const { user: sender, membership: { organizationName } } = await requireOrganizationManager(organizationId);
  const saved: { email: string; id: string }[] = [];
  const problems: string[] = [];
  for (const email of emails) {
    const invitee = { p_organization_id: organizationId, p_email: email };
    const { data, error } = terms
      ? await callTeam("invite_team_member", { ...invitee, ...termArguments(terms) })
      : await callTeam("invite_to_team", { ...invitee, p_role: role });
    if (error) problems.push(emails.length === 1 ? error : `${email}: ${error}`);
    else saved.push({ email, id: String(data) });
  }
  revalidatePath(organizationPath(organizationId), "layout");
  if (!saved.length) return { error: problems.join(" ") };

  const results = await inTurn(saved, async ({ email, id }) => ({
    email,
    result: await emailInvitation({ invitation_id: id, email, role: terms?.role ?? role, ...terms }, { organizationName, sender, isMember: false }),
  }));
  const notSent = results.filter(({ result }) => result !== "sent");
  if (!notSent.length && !problems.length) {
    return { success: saved.length === 1 ? `Invitation sent to ${saved[0].email}.` : `${saved.length} invitations sent.` };
  }
  if (saved.length === 1 && emails.length === 1) {
    return { warning: `The invitation is saved, but ${notEmailed[notSent[0].result as Exclude<InvitationEmailResult, "sent">]}. ${letThemKnow}`, saved: true };
  }
  const sent = results.length - notSent.length;
  return {
    saved: true,
    warning: [
      sent === 0 ? "" : sent === 1 ? "1 invitation sent." : `${sent} invitations sent.`,
      notSent.length && `Saved but not emailed: ${notSent.map(({ email }) => email).join(", ")}. ${letThemKnow}`,
      problems.length && `Not invited: ${problems.join(" ")}`,
    ].filter(Boolean).join(" "),
  };
}

export async function withdrawInvitation(organizationId: string, invitationId: string): Promise<FormResult> {
  const { error } = await changeOrganization(organizationId, "withdraw_team_invitation", { p_invitation_id: invitationId });
  return error ? { error } : { success: "Invitation withdrawn." };
}

async function saveTerms(organizationId: string, memberId: string, terms: TeamTerms): Promise<FormResult> {
  const { data, error, ...from } = await changeOrganization(organizationId, "set_team_terms", {
    p_organization_id: organizationId, p_member_id: memberId, ...termArguments(terms),
  });
  if (error) return { error };
  if (data !== "asked") {
    await settleAfterChange(organizationId);
    return { success: "Role and plan updated." };
  }

  // It shares more of their calendar or has them pay, so it became an invitation for them to answer.
  const offer = await getOrganizationPeople(organizationId).then(({ members, invitations }) => {
    const member = members.find(({ member_id }) => member_id === memberId);
    return member && offerTo(member, invitations);
  }).catch(() => undefined);
  const result = offer ? await emailInvitation(offer, { ...from, isMember: true }) : "failed";
  const waiting = "They have to accept this first, because it shares more of their calendar or has them pay for their plan";
  if (result === "sent") return { success: `${waiting}. We’ve emailed them.` };
  return { warning: `${waiting}, but ${notEmailed[result]}. ${letThemKnow}`, saved: true };
}

export async function changeTerms(
  organizationId: string, memberId: string, _: FormResult, form: FormData,
): Promise<FormResult> {
  const terms = termsFrom(form);
  return terms ? saveTerms(organizationId, memberId, terms) : { error: chooseAll };
}

/** Only who pays for their Pro, from the billing page. The rest stays as it is now. */
export async function changeSeat(
  organizationId: string, memberId: string, _: FormResult, form: FormData,
): Promise<FormResult> {
  await requireOrganizationManager(organizationId);
  const member = (await getOrganizationPeople(organizationId)).members.find(({ member_id }) => member_id === memberId);
  const now = member && termsOf(member);
  if (!now) return { error: "Choose their employment type and role under Team first." };
  form.set("role", now.role);
  form.set("employment_type", now.employment_type);
  const terms = termsFrom(form);
  return terms ? saveTerms(organizationId, memberId, withRules(terms)) : { error: "Choose who pays for their Pro." };
}

/** Whether the salon or the owner pays for the owner's own Pro. */
export async function changeOwnerBilling(organizationId: string, _: FormResult, form: FormData): Promise<FormResult> {
  const billing = BILLING_CHOICES.find((choice) => choice === formText(form, "billing"));
  if (!billing) return { error: "Choose who pays for your BlendIQ." };
  const { error } = await changeOrganization(organizationId, "set_owner_billing", {
    p_organization_id: organizationId, p_billing: billing,
  });
  if (error) return { error };
  await settleAfterChange(organizationId);
  return { success: billing === "organization" ? "The salon pays for your Pro while its billing is on." : "You pay for your own Pro now." };
}

export async function removeMember(organizationId: string, memberId: string): Promise<FormResult> {
  const { error } = await changeOrganization(organizationId, "remove_team_member", { p_member_id: memberId });
  if (error) return { error };
  await settleAfterChange(organizationId);
  return { success: "They’re off the team." };
}

/** Offers the salon to a manager. It's theirs once they accept. */
export async function handOver(organizationId: string, memberId: string): Promise<FormResult> {
  const { error } = await changeOrganization(organizationId, "hand_over_team", { p_member_id: memberId });
  if (error) return { error };
  sendEmailsSoon();
  return { success: "We’ve emailed them. The salon is theirs once they accept." };
}

export async function withdrawHandover(organizationId: string): Promise<FormResult> {
  const { error } = await changeOrganization(organizationId, "withdraw_team_handover", { p_organization_id: organizationId });
  return error ? { error } : { success: "You’re keeping the salon." };
}

/** Answers an offer to own a salon that isn't being charged, or turns any offer down. */
export async function answerHandover(organizationId: string, accept: boolean): Promise<FormResult> {
  await requireUser("/account");
  const { error } = await callTeam("answer_team_handover", { p_organization_id: organizationId, p_accept: accept });
  revalidatePath("/account", "layout");
  if (error) return { error };
  sendEmailsSoon();
  return { success: accept ? "The salon is yours now." : "You’ve turned it down." };
}

export async function openHandoverCard(organizationId: string): Promise<{ clientSecret?: string; error?: string }> {
  await requireUser("/account");
  try {
    return { clientSecret: await startHandoverCard(organizationId) };
  } catch (error) {
    console.error("Couldn’t open a new owner’s payment form.", error);
    return { error: "Couldn’t open the payment form. Refresh this page to check the offer, then try again." };
  }
}

export async function takeOverWithCard(organizationId: string, setupIntentId: string): Promise<FormResult> {
  await requireUser("/account");
  let refusal: string | undefined;
  try {
    refusal = await acceptWithCard(organizationId, setupIntentId);
  } catch (error) {
    console.error("Couldn’t finish handing a salon over.", error);
    return { error: "Couldn’t finish. Refresh this page to see who owns the salon, then try again." };
  }
  revalidatePath("/account", "layout");
  if (refusal) return { error: refusal };
  sendEmailsSoon();
  return { success: "The salon is yours now, and it’s charged to your card from here on." };
}

/** Tries the salon's card again for people it was declined for. */
export async function retryUnpaid(organizationId: string): Promise<FormResult> {
  await requireOrganizationManager(organizationId);
  try {
    await settleSalonPlan(organizationId, { retry: true });
  } catch (error) {
    console.error("Couldn’t try a salon’s card again.", error);
    return { error: "Couldn’t reach the payment service. Try again in a moment." };
  }
  sendEmailsSoon();
  revalidatePath(organizationPath(organizationId), "layout");
  return (await getTeamPlan(organizationId))?.unpaid_people
    ? { error: "The payment didn’t go through. Update the payment method below, or pay the open invoice." }
    : { success: "That’s paid. Everyone the salon pays for has Pro." };
}

/** Takes the signed-in person off a team. */
export async function leaveTeam(organizationId: string): Promise<FormResult> {
  const { place } = await requireOrganizationMember(organizationId);
  const { error } = await callTeam("remove_team_member", { p_member_id: place.member_id });
  if (error) return { error };
  await settleAfterChange(organizationId);
  revalidatePath("/account", "layout");
  redirect("/account");
}

/** `id` was made with the page, so sending the form twice can't create two salons. */
export async function createSalon(id: string, _: FormResult, form: FormData): Promise<FormResult> {
  await requireUser("/account/organizations/new");
  const { data, error } = await callTeam("create_team", { p_organization_id: id, p_name: formText(form, "name") });
  if (error) return { error };
  revalidatePath("/account", "layout");
  // Without Pro of their own, turning on the salon's billing is what opens the rest.
  const place = (data as { teams?: MyPlace[] } | null)?.teams?.find(({ organization_id: mine }) => mine === id);
  redirect(`${organizationPath(id)}/${place?.is_covered === false ? "billing" : "settings"}?new`);
}

/**
 * `shown` is what the person read before they answered. If any of it has changed since, the database
 * asks them to look again. `leaves` is for the page about this one invitation, which has nothing left
 * to show then.
 */
export async function answerInvitation(
  invitationId: string, shown: { role: string; terms: TeamTerms | null }, accept: boolean, leaves = false,
): Promise<FormResult> {
  await requireUser("/account");
  const invitation = (await getMyInvitations().catch(() => [])).find((mine) => mine.invitation_id === invitationId);
  const { error } = shown.terms
    ? await callTeam("answer_team_terms", {
        p_invitation_id: invitationId, p_accept: accept, p_terms: { ...shown.terms, membership: TEAM_MEMBERSHIP, role: shown.role },
      })
    : await callTeam("answer_team_invitation", { p_invitation_id: invitationId, p_role: shown.role, p_accept: accept });
  revalidatePath("/account", "layout");
  if (error) return { error };
  // The salon may be paying for them, now or on other terms than before.
  if (accept && invitation) await settleAfterChange(invitation.organization_id);
  // Whoever sent it hears the answer.
  else sendEmailsSoon();
  if (leaves) redirect(accept && invitation ? organizationPath(invitation.organization_id) : "/account");
  return { success: accept ? "Invitation accepted." : "Invitation declined." };
}
