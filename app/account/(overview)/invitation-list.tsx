"use client";

import { answerInvitation } from "@/app/account/organizations/actions";
import { useSave } from "@/components/business-dashboard/use-save";
import { Badge } from "@/components/ui/badge";
import { SaveButton } from "@/components/ui/save-button";
import { ROLE_TERMS, roleLabel } from "@/lib/organization-roles";
import type { MyInvitation } from "@/lib/organizations";
import { agreement, billingAgreement, membershipLabel, placeLabel, termsOf } from "@/lib/team-terms";

/** `leaves` is for a page about only this one, which goes to the salon once it’s answered. */
export function InvitationCard({ invitation, leaves = false }: { invitation: MyInvitation; leaves?: boolean }) {
  const { invitation_id: id, name, role, current_role: current, invited_by: sender, invited_by_email: address } = invitation;
  const terms = termsOf(invitation);
  const { stage, result, input: accepts, isPending, save, onSettled } = useSave(
    (accept: boolean) => answerInvitation(id, { role, terms }, accept, leaves), { redirected: "We’ve let the salon know." },
  );
  const answer = (accept: boolean) => ({
    stage: accepts === accept ? stage : "ready", onSettled, onClick: () => save(accept), disabled: isPending && accepts !== accept,
  } as const);
  return (
    <article className="space-y-3 rounded-xl border border-primary/25 bg-primary/5 p-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 wrap-anywhere">
          <p className="text-base font-semibold text-foreground">{current ? (terms ? "New terms at" : "New role at") : "Invitation to join"} {name || "an organization"}</p>
          <p className="text-xs text-muted-foreground">From {sender}{address && ` (${address})`}</p>
        </div>
        <Badge variant="outline">{placeLabel(invitation)}</Badge>
      </div>
      {terms ? (
        <>
          <p className="font-medium">BlendIQ {membershipLabel(terms, true)}</p>
          <ul className="list-disc space-y-2 pl-5">
            {[
              billingAgreement(terms, {
                hasPlan: invitation.has_plan ?? false, salonIsPaying: invitation.salon_is_paying ?? false,
              }),
              ...agreement(terms),
            ].map((point) => <li key={point}>{point}</li>)}
          </ul>
        </>
      ) : <p>{ROLE_TERMS[role]}</p>}
      {current && <p>If you decline, {terms ? "nothing changes for you" : `your role stays ${roleLabel(current)}`}.</p>}
      {!isPending && result.error && <p className="font-medium text-destructive">{result.error}</p>}
      <div className="flex flex-wrap gap-2">
        <SaveButton {...answer(true)} savedLabel="Accepted">Accept</SaveButton>
        <SaveButton {...answer(false)} savedLabel="Declined" variant="outline">Decline</SaveButton>
      </div>
    </article>
  );
}

/** Invitations waiting for this person, and what accepting each one shares. An answered one goes away. */
export function InvitationList({ invitations }: { invitations: MyInvitation[] }) {
  return invitations.length > 0 && (
    <ul className="space-y-3 text-sm" aria-label="Invitations">
      {invitations.map((invitation) => <li key={invitation.invitation_id}><InvitationCard invitation={invitation} /></li>)}
    </ul>
  );
}
