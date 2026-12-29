"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import type { FormResult } from "@/lib/form-result";
import { emailInvitation, type InvitationEmailResult } from "@/lib/organization-invitations";
import type { AssignableRole } from "@/lib/organization-roles";
import {
  getMyInvitations, getOrganizationPeople, offerTo, organizationPath, requireOrganizationManager, requireOrganizationMember,
} from "@/lib/organizations";
import { settleAfterChange } from "@/lib/salon-plans";
import { callTeam } from "@/lib/team-functions";
import { BILLING_CHOICES, termArguments, termsFrom, termsOf, withRules, type TeamTerms } from "@/lib/team-terms";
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

const chooseAll = "Choose an employment type, a role, a membership and who pays for it.";

export async function invitePerson(organizationId: string, _: FormResult, form: FormData): Promise<FormResult> {
  const email = formText(form, "email").toLowerCase();
  const terms = termsFrom(form);
  // One that was sent before there were terms can be sent again as it was.
  const role = formText(form, "role") as AssignableRole;
  const renewsRole = formText(form, "only_role") === "yes";
  if (!terms && !renewsRole) return { error: chooseAll };
  const invitee = { p_organization_id: organizationId, p_email: email };
  const { data, error, ...from } = terms
    ? await changeOrganization(organizationId, "invite_team_member", { ...invitee, ...termArguments(terms) })
    : await changeOrganization(organizationId, "invite_to_team", { ...invitee, p_role: role });
  if (error) return { error };
  const result = await emailInvitation(
    { invitation_id: String(data), email, role: terms?.role ?? role, ...terms }, { ...from, isMember: false },
  );
  if (result === "sent") return { success: `Invitation sent to ${email}.` };
  return { warning: `The invitation is saved, but ${notEmailed[result]}. ${letThemKnow}`, saved: true };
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

/** Only the plan and who pays for it, from the billing page. The rest stays as it is now. */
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
  return terms ? saveTerms(organizationId, memberId, withRules(terms)) : { error: "Choose a plan and who pays for it." };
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

export async function handOver(organizationId: string, memberId: string): Promise<FormResult> {
  const { error } = await changeOrganization(organizationId, "hand_over_team", { p_member_id: memberId });
  if (error) return { error };
  // The new owner gets Pro, so the salon may pay for more than before.
  await settleAfterChange(organizationId);
  return { success: "They’re now the owner." };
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
  const { error } = await callTeam("create_team", { p_organization_id: id, p_name: formText(form, "name") });
  if (error) return { error };
  revalidatePath("/account", "layout");
  redirect(`${organizationPath(id)}/settings?new`);
}

/**
 * `shown` is what the person read before they answered. If any of it has changed since, the database
 * asks them to look again.
 */
export async function answerInvitation(
  invitationId: string, shown: { role: string; terms: TeamTerms | null }, accept: boolean,
): Promise<FormResult> {
  await requireUser("/account");
  const invitation = (await getMyInvitations().catch(() => [])).find((mine) => mine.invitation_id === invitationId);
  const { error } = shown.terms
    ? await callTeam("answer_team_terms", {
        p_invitation_id: invitationId, p_accept: accept, p_terms: { ...shown.terms, role: shown.role },
      })
    : await callTeam("answer_team_invitation", { p_invitation_id: invitationId, p_role: shown.role, p_accept: accept });
  revalidatePath("/account", "layout");
  if (error) return { error };
  // The salon may be paying for them, now or on other terms than before.
  if (accept && invitation) await settleAfterChange(invitation.organization_id);
  return { success: accept ? "Invitation accepted." : "Invitation declined." };
}
