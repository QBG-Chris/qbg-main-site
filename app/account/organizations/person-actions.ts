"use server";

import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { isDashboardId } from "@/lib/booth-rentals";
import { LOCATIONS_PATH } from "@/lib/business-locations";
import type { FormResult } from "@/lib/form-result";
import { parseEmails } from "@/lib/invite-emails";
import { emailInvitation } from "@/lib/organization-invitations";
import { getOrganizationPeople, organizationPath, requireOrganizationManager } from "@/lib/organizations";
import { requireSalonManager } from "@/lib/salon/access";
import { hasRunningContract } from "@/lib/salon/contracts";
import { invitePending } from "@/lib/salon/invitations";
import { createLogin, openRental, readPerson, readSalon, renterProblem, setPortalAccess } from "@/lib/salon/onboarding";
import { passwordError } from "@/lib/salon/password";
import { getTeamDirectory } from "@/lib/team-directory";
import { callTeam } from "@/lib/team-functions";
import { termArguments, termsFrom } from "@/lib/team-terms";
import { formText } from "@/lib/utils";
import { invitePeople, removeMember } from "./actions";

/** Booth rentals and portal logins are only for Quantum Beauty Group's own salon. */
async function requireRentingSalon(organizationId: string) {
  const context = await requireSalonManager(organizationPath(organizationId));
  if (context.organizationId !== organizationId) notFound();
  return context;
}

function refresh(organizationId: string) {
  revalidatePath(organizationPath(organizationId), "layout");
  revalidatePath(LOCATIONS_PATH, "layout");
}

/**
 * Adds someone to Quantum Beauty Group: to BlendIQ, as a booth renter, or both. A BlendIQ invitation
 * by email is the one that any salon sends. This does the rest, which is a login made for them and a
 * booth to rent.
 */
export async function addPerson(organizationId: string, _: FormResult, form: FormData): Promise<FormResult> {
  const { user: sender, membership } = await requireRentingSalon(organizationId);
  const rents = formText(form, "employment_type") === "booth_renter";
  const setsPassword = formText(form, "method") === "password";
  if (!rents && !setsPassword) return invitePeople(organizationId, {}, form);

  const emails = parseEmails(formText(form, "emails"));
  if (emails.length !== 1) {
    return { error: !emails.length ? "Enter an email address."
      : rents ? "Add booth renters one at a time, as each has a contract of their own." : "Set a password for one person at a time." };
  }
  const { person, error: mistake } = readPerson(form, emails[0]);
  if (!person) return { error: mistake };
  const { first, email } = person;
  const weak = setsPassword && passwordError(form);
  if (weak) return { error: weak };
  const joins = !rents || formText(form, "on_blendiq") !== "no";
  const terms = joins ? termsFrom(form) : null;
  if (joins && !terms) return { error: "Choose an employment type, a role and who pays for their BlendIQ." };
  const locationId = rents ? await readSalon(organizationId, form) : null;
  if (rents && !locationId) return { error: "Choose a salon in this organization." };
  const problem = rents ? await renterProblem(organizationId, email) : null;
  if (problem) return { error: problem };
  // BlendIQ says this itself, but it isn't asked about someone who only rents.
  if (!joins && (await getOrganizationPeople(organizationId)).members.some((member) => member.email?.trim().toLowerCase() === email)) {
    return { error: "They’re already on your team. Open them below to make them a booth renter." };
  }

  // BlendIQ first, as it's the one that can say no.
  let invitation: string | null = null;
  if (terms) {
    const { data, error } = await callTeam("invite_team_member", { p_organization_id: organizationId, p_email: email, ...termArguments(terms) });
    if (error) return { error };
    invitation = String(data);
  }
  const login = await createLogin(organizationId, person, setsPassword ? String(form.get("password")) : null);
  const rental = login.error === undefined && locationId
    ? await openRental(organizationId, person, { locationId, userId: login.userId, isActive: setsPassword }) : null;
  const failed = login.error ?? rental?.error;
  if (failed) {
    // Nobody should be waiting for an answer from someone who can't sign in.
    if (invitation) await callTeam("withdraw_team_invitation", { p_invitation_id: invitation });
    refresh(organizationId);
    return { error: failed };
  }

  // They're added either way, so only an email is left to send again.
  let result: FormResult;
  if (!setsPassword) {
    // Its link sets up their login and then opens their BlendIQ invitation, so one email is enough.
    const sent = await invitePending(organizationId, rental!.id!);
    result = "error" in sent ? { warning: sent.error, saved: true } : sent;
  } else if (terms) {
    const sent = await emailInvitation(
      { invitation_id: invitation!, email, ...terms }, { organizationName: membership.organizationName, sender, isMember: false },
    );
    result = sent === "sent"
      ? { success: `${first} can sign in now. We’ve emailed them the BlendIQ invitation to accept.` }
      : { warning: `${first} can sign in now, but we couldn’t email the BlendIQ invitation. It’s waiting for them on their account page.`, saved: true };
  } else {
    result = { success: `${first} can sign in now.` };
  }
  refresh(organizationId);
  return result;
}

/** Gives someone who's on the BlendIQ team as a booth renter their contracts and rent here. They can sign in already. */
export async function setUpRental(organizationId: string, userId: string, _: FormResult, form: FormData): Promise<FormResult> {
  await requireRentingSalon(organizationId);
  const member = (await getOrganizationPeople(organizationId)).members.find(({ user_id }) => user_id === userId);
  if (!member?.email) return { error: "They’re not on the team any more. Refresh the page." };
  if (member.employment_type !== "booth_renter") return { error: "Make them a booth renter under Change role and plan first." };
  const { person, error: mistake } = readPerson(form, member.email.trim().toLowerCase());
  if (!person) return { error: mistake };
  const locationId = await readSalon(organizationId, form);
  if (!locationId) return { error: "Choose a salon in this organization." };
  const { error } = await openRental(organizationId, person, { locationId, userId, isActive: true });
  refresh(organizationId);
  return error ? { error } : { success: "Their booth is set up. Add a contract next." };
}

/** Sends a new setup link, or lets someone who was removed back in to the salon portal. */
export async function changePortalLogin(organizationId: string, accountId: string, action: "resend" | "restore"): Promise<FormResult> {
  await requireRentingSalon(organizationId);
  if (!isDashboardId(accountId)) return { error: "Choose someone on the team." };
  const result = action === "resend" ? await invitePending(organizationId, accountId)
    : await setPortalAccess(organizationId, accountId, true) ? { success: "They can use the salon portal again." }
    : { error: "Couldn’t bring them back. Refresh the page and try again." };
  refresh(organizationId);
  return result;
}

/** Takes someone off the team everywhere at once: BlendIQ, the salon portal and the count of active renters. */
export async function removePerson(organizationId: string, userId: string): Promise<FormResult> {
  await requireOrganizationManager(organizationId);
  const person = (await getTeamDirectory(organizationId)).people.find(({ user_id }) => user_id === userId);
  if (!person) return { error: "They’re not on the team any more. Refresh the page." };
  const { member, offer, account } = person;
  // The database refuses this for people on BlendIQ too, wherever it's asked.
  if (account?.renter_id && await hasRunningContract(account.renter_id)) {
    return { error: "Their booth rental contract is still running. End it on this page first." };
  }
  if (member) {
    const removed = await removeMember(organizationId, member.member_id);
    if (removed.error) return removed;
  } else if (offer) {
    const { error } = await callTeam("withdraw_team_invitation", { p_invitation_id: offer.invitation_id });
    if (error) return { error };
  }
  const isDone = !account || account.status === "archived" || await setPortalAccess(organizationId, account.id, false);
  refresh(organizationId);
  return isDone ? { success: "They’re off the team." }
    : { error: "They’re off BlendIQ, but their salon portal login is still on. Remove them again to turn it off." };
}
