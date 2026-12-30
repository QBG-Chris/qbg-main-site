"use client";

import { answerHandover, openHandoverCard, takeOverWithCard } from "@/app/account/organizations/actions";
import { CardSetup } from "@/components/billing/payment-method-form";
import { useSave } from "@/components/business-dashboard/use-save";
import { SaveButton } from "@/components/ui/save-button";
import type { MyHandover, TeamPlan } from "@/lib/organizations";
import { formatCents } from "@/lib/plan";

/** An offer, with what the salon costs when it's being charged. */
export type OfferedSalon = MyHandover & { plan: TeamPlan | null };

/** Someone who owns a salon wants to hand it over. A salon that's being charged takes a card of one's own. */
export function HandoverCard({ offer }: { offer: OfferedSalon }) {
  const { organization_id: id, name, offered_by: owner, offered_by_email: address, needs_card: needsCard, plan } = offer;
  const { stage, result, input: accepts, isPending, save, onSettled } = useSave((accept: boolean) => answerHandover(id, accept));
  const answer = (accept: boolean) => ({
    stage: accepts === accept ? stage : "ready", onSettled, onClick: () => save(accept), disabled: isPending && accepts !== accept,
  } as const);
  const salon = name || "the salon";
  return (
    <section aria-label={`Take over ${salon}`} className="space-y-3 rounded-xl border border-primary/25 bg-primary/5 p-4 text-sm">
      <div className="wrap-anywhere">
        <h2 className="text-base font-semibold">Take over {salon}?</h2>
        <p className="text-xs text-muted-foreground">From {owner}{address && ` (${address})`}</p>
      </div>
      <ul className="list-disc space-y-2 pl-5">
        <li>You become the owner, and {owner} becomes a manager. Only you can hand it back.</li>
        <li>You choose the salon’s managers, and only you can stop its billing or close it.</li>
        {needsCard && (
          <li>
            {plan?.seats
              ? `The salon pays ${formatCents(plan.cents ?? 0)} a ${plan.every ?? "month"} for Teams, with ${plan.seats} bookable ${plan.seats === 1 ? "person" : "people"}. From now on that’s charged to your card, and receipts go to you.`
              : "The salon is charged to your card from now on, and receipts go to you."}
            {plan?.needs_payment && " Its last payment didn’t go through, so there’s an open invoice to pay under Billing."}
          </li>
        )}
      </ul>
      {!isPending && result.error && <p className="font-medium text-destructive">{result.error}</p>}
      {needsCard && (
        <CardSetup
          start={() => openHandoverCard(id)} finish={(setupIntentId) => takeOverWithCard(id, setupIntentId)}
          openLabel="Add your card and accept" submitLabel="Accept and use this card" variant="default"
        />
      )}
      <div className="flex flex-wrap gap-2">
        {!needsCard && <SaveButton {...answer(true)} savedLabel="Accepted">Accept</SaveButton>}
        <SaveButton {...answer(false)} savedLabel="Declined" variant="outline">Decline</SaveButton>
      </div>
    </section>
  );
}
