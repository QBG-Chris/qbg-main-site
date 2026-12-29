import Link from "next/link";
import { Download, ReceiptText } from "lucide-react";
import { changePlanCancellation, stayOnPlan, switchPlan } from "@/app/account/billing/actions";
import { PayInvoice } from "@/components/billing/pay-invoice";
import { PaymentMethodForm } from "@/components/billing/payment-method-form";
import { ProfileForm } from "@/components/billing/profile-form";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection, EmptyState, RecordStatus } from "@/components/business-dashboard/dashboard-ui";
import { Editor } from "@/components/business-dashboard/record-fields";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { formatRent as formatMoney } from "@/lib/booth-rentals";
import {
  countPeople, describeTeam, formatCents, givenCovers, PLANS, priceOf, salonCovers, teamCents, yearlySaving, type PlanOption,
} from "@/lib/plan";
import { formatRole } from "@/lib/utils";
import { CANCEL_REASONS, teamOf, type BillingOverview, type BillingScope, type PlanChanges } from "@/lib/self-service-billing";

const day = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "America/Chicago" });

const titleCase = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const invoiceStatuses: Record<string, string> = {
  paid: "Paid", open: "Unpaid", void: "Voided", uncollectible: "Written off",
};

/** Moving between plans, or between months and years. Nothing is charged before its amount has been shown. */
function ChangePlan({ scope, plan, until, people }: {
  scope: BillingScope; plan: PlanChanges; until: number | null;
  /** How many people a team's plan covers. Null for someone's own. */
  people: number | null;
}) {
  const { current, now, later, scheduled, awaitsPayment } = plan;
  if (awaitsPayment) {
    return (
      <p role="alert" className="text-sm font-medium text-destructive">
        {people === null ? "Your move to another plan" : "A change to the team’s plan"} is waiting for its payment. Pay the open
        invoice below to finish.
      </p>
    );
  }
  if (scheduled) {
    return (
      <div className="space-y-3">
        <p className="text-sm">
          {people === null
            ? `You’ll move to BlendIQ ${PLANS[scheduled.plan].name}, paid ${scheduled.every}ly, on ${day(scheduled.on)}.`
            : `The salon pays ${scheduled.every}ly from ${day(scheduled.on)}.`}
        </p>
        <ActionForm
          key="stay" action={stayOnPlan.bind(null, scope)} variant="outline"
          submitLabel={people === null ? "Stay on my plan" : `Keep paying ${current?.every ?? "year"}ly`}
        />
      </div>
    );
  }
  if (!current) return null;

  const { name } = PLANS[current.plan];
  const totalOf = (to: PlanOption) => (people === null ? priceOf(to) : formatCents(teamCents(people, to.every)));
  function savingOf({ plan: to }: PlanOption) {
    if (people === null) return yearlySaving(to);
    const cents = teamCents(people, "month") * 12 - teamCents(people, "year");
    return cents > 0 ? formatCents(cents) : null;
  }
  const end = until ? day(until) : "the period you’ve paid for ends";
  /** What a move is called, such as "Upgrade to Pro, paid yearly" or "Pay yearly". */
  const labelOf = (to: PlanOption, verb: string) =>
    to.plan === current.plan
      ? `Pay ${to.every}ly`
      : `${verb} to ${PLANS[to.plan].name}${to.every === current.every ? "" : `, paid ${to.every}ly`}`;
  return (
    <div className="space-y-3">
      {now.map(({ cents, at, ...to }) => {
        const saving = to.every === current.every ? null : savingOf(to);
        return (
          <Editor key={`${to.plan}-${to.every}`} label={labelOf(to, "Upgrade")}>
            <ActionForm action={switchPlan.bind(null, scope, to, at)} submitLabel={`Pay ${formatMoney(cents)} and change`}>
              {to.plan !== current.plan && (
                <ul className="space-y-1.5 text-sm">
                  {PLANS[to.plan].features.map((feature) => <li key={feature}>{feature}</li>)}
                </ul>
              )}
              <p className="text-sm text-muted-foreground">
                You pay {formatMoney(cents)} today. That’s {PLANS[to.plan].name}{people !== null && ` for ${countPeople(people)}`} for {to.every === current.every ? "the rest of this period" : `a ${to.every}`},
                with what’s left of your {name} payment already taken off. Then it’s {totalOf(to)} a {to.every}
                {saving && `, which saves ${saving} a year over paying monthly`}.
              </p>
            </ActionForm>
          </Editor>
        );
      })}
      {later.map((to) => (
        <Editor key={`${to.plan}-${to.every}`} label={labelOf(to, "Change")}>
          <ActionForm action={switchPlan.bind(null, scope, to, null)} submitLabel={labelOf(to, "Change")} savedLabel="Scheduled" variant="outline">
            <p className="text-sm text-muted-foreground">
              Nothing changes until {end}. Then it’s {totalOf(to)} a {to.every}{people !== null && " for the team you have now"}.
              {to.plan !== current.plan && " Teams and automatic texts stop then, and everything you’ve saved stays."}
            </p>
          </ActionForm>
        </Editor>
      ))}
    </div>
  );
}

/** Ending a plan, or keeping it after all. A team's plan ends for everyone it covers. */
function CancelPlan({ scope, name, until, ending, locked }: {
  scope: BillingScope; name: string; until: number | null; ending: boolean;
  /** The salon pays now, so there's no plan of their own to keep. */
  locked: boolean;
}) {
  const isTeam = teamOf(scope) !== null;
  if (ending) {
    return locked ? null : (
      <ActionForm key="keep" action={changePlanCancellation.bind(null, scope, false)} submitLabel={isTeam ? "Keep paying for the team" : "Keep my plan"} />
    );
  }
  const end = until ? day(until) : "the period you’ve paid for ends";
  return (
    <Editor label={isTeam ? "Stop paying for the team" : "Cancel plan"}>
      <ActionForm
        key="cancel" action={changePlanCancellation.bind(null, scope, true)}
        submitLabel={isTeam ? "Stop at the end of this period" : "Cancel at the end of this period"} variant="destructive"
      >
        <p className="text-sm text-muted-foreground">
          {isTeam
            ? `Everyone you pay for keeps Pro until ${end}. Then each person has the plan they pay for themselves, or Free, and the team’s pages close for anyone without Pro. Everything they’ve saved stays.`
            : `You keep ${name} until ${end}. Then you’re on Free, and everything you’ve saved stays.`}
        </p>
        <label className="block space-y-1.5 text-sm font-medium">
          <span className="block">Why are you {isTeam ? "stopping" : "canceling"}? (optional)</span>
          <select name="reason" defaultValue="" className="h-11 w-full rounded-lg border border-input bg-background px-3 text-base sm:text-sm">
            <option value="">Choose a reason</option>
            {Object.entries(CANCEL_REASONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </ActionForm>
    </Editor>
  );
}

function Plan({ scope, subscription, plan, paidBy }: Pick<BillingOverview, "scope" | "plan" | "paidBy"> & {
  subscription: NonNullable<BillingOverview["subscription"]>;
}) {
  const { status, cents, team, schedule, until, ending, canCancel, ownerCancels, graceEndsAt, cash, owesCash } = subscription;
  const ended = status === "canceled" || status === "incomplete_expired";
  // The page is made for each visit, so the time it's made is now.
  const grace = graceEndsAt && status === "past_due" && new Date(graceEndsAt) > new Date() ? graceEndsAt : null;
  const what = team ? "the Pro you pay for" : scope === "blendiq" ? "your plan" : null;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {cents !== null && (
          <p><strong className="text-2xl tabular-nums">{formatMoney(cents)}</strong> {schedule}</p>
        )}
        <Badge variant={ended ? "outline" : "default"}>{cash ? "Cash payments" : formatRole(status)}</Badge>
      </div>
      {team && !ended && (
        <p className="text-sm">
          {team.people > 0 ? `${describeTeam(team.people, team.every, team.percent)}.` : "Nobody’s Pro is paid by the salon right now."}{" "}
          {team.every === "year"
            ? "When someone joins, you pay for the rest of their year right away. When someone leaves, what’s left of theirs comes off your next bill."
            : "When someone joins or leaves, your next bill makes up the difference."}
        </p>
      )}
      {!cash && (status === "past_due" || status === "unpaid") && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {owesCash
            ? "You still have unpaid rent from when you paid in cash. Pay it below, or in cash at your salon."
            : `Your last payment didn’t go through. Check your payment method, then pay the open invoice below.${
                !what ? "" : grace ? ` ${titleCase(what)} stays on until ${day(Date.parse(grace) / 1000)}, so there’s time.` : ` Until then, ${what} is off.`}`}
        </p>
      )}
      {!ended && until && (
        <p className="text-sm text-muted-foreground">
          {ending ? `Ends on ${day(until)}. ${team?.every === "month" ? "If the team has grown since your last bill, a final one covers that." : "You won’t be charged after that."}` : `${cash ? "Next rent is due" : "Renews"} on ${day(until)}.`}
        </p>
      )}
      {scope === "rent" && !ended && (
        <p className="text-sm text-muted-foreground">Rent follows your signed contract. Contact your salon to change or end it.</p>
      )}
      {plan && !paidBy && team?.people !== 0 && <ChangePlan scope={scope} plan={plan} until={until} people={team?.people ?? null} />}
      {canCancel && (
        <CancelPlan
          scope={scope} name={plan?.current ? `BlendIQ ${PLANS[plan.current.plan].name}` : "your plan"} until={until} ending={ending}
          locked={Boolean(paidBy && !paidBy.endsAt)}
        />
      )}
      {ownerCancels && <p className="text-sm text-muted-foreground">Only the owner can stop paying for the team.</p>}
    </div>
  );
}

const planTitle = (scope: BillingScope) =>
  teamOf(scope) ? "BlendIQ for your team" : scope === "rent" ? "Rent payments" : "Your BlendIQ plan";
const details = {
  id: "billing-details", title: "Billing details", description: "Shown on your invoices. Receipts go to this email address.",
};
const invoiceRow = "flex flex-wrap items-center justify-between gap-3 px-3.5 py-4 sm:px-5";

/** Everything the Stripe customer portal offered, on this site. */
export function BillingManager({ billing }: { billing: BillingOverview }) {
  const { scope, subscription, plan, paidBy, given, paymentMethod, profile, invoices } = billing;
  const title = plan?.current && !teamOf(scope) ? `BlendIQ ${PLANS[plan.current.plan].name}` : planTitle(scope);
  const cash = Boolean(subscription?.cash);
  const { address } = profile;
  const locality = [address.city, [address.state, address.postal_code].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const contact = [profile.name, profile.email, profile.phone, address.line1, address.line2, locality].filter(Boolean);
  return (
    <div className="space-y-6">
      <DashboardSection id="plan" title={title}>
        {subscription
          ? <Plan {...{ scope, subscription, plan, paidBy }} />
          : <p className="text-sm text-muted-foreground">{given ? "You aren’t paying for a plan, so nothing will be charged." : "You don’t have an active subscription."}</p>}
        {/* A plan that ended can't be started again, only replaced. */}
        {scope === "blendiq" && !plan && !salonCovers(paidBy) && !givenCovers(given, "pro") && (
          <Button asChild className="mt-4"><Link href="/blend-iq/compare-plans">Compare plans</Link></Button>
        )}
      </DashboardSection>

      <DashboardSection id="payment-method" title="Payment method">
        <div className="space-y-4">
          {cash && <p className="text-sm">You pay your rent in cash at the salon. Your salon records each payment, and it then shows as paid below.</p>}
          {paymentMethod ? (
            <p className="text-sm">
              {cash && "Saved card: "}<span className="font-medium">{paymentMethod.label}</span>
              {paymentMethod.expires && <span className="text-muted-foreground"> · Expires {paymentMethod.expires}</span>}
            </p>
          ) : !cash && <p className="text-sm text-muted-foreground">No payment method saved.</p>}
          {cash && subscription && subscription.cents !== null && (
            <p className="text-sm text-muted-foreground">
              To stop paying cash, add a card. It will be charged {formatMoney(subscription.cents)} {subscription.schedule} from
              your next rent date until your contract ends. Rent that is already due won’t be charged automatically.
            </p>
          )}
          <PaymentMethodForm scope={scope} replacing={Boolean(paymentMethod)} automatic={cash} />
        </div>
      </DashboardSection>

      <DashboardSection {...details}>
        <div className="space-y-4">
          {contact.length > 0 && (
            <address className="wrap-anywhere text-sm not-italic leading-6">
              {contact.map((line, index) => <span key={index} className="block">{line}</span>)}
            </address>
          )}
          <ProfileForm scope={scope} profile={profile} />
        </div>
      </DashboardSection>

      <DashboardSection id="invoices" title="Invoices">
        {invoices.length ? (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {invoices.map(({ id, date, cents, due, status, hasPdf }) => (
              <li key={id} className={invoiceRow}>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold tabular-nums">{formatMoney(cents)}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{day(date)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <RecordStatus status={invoiceStatuses[status] ?? formatRole(status)} />
                  {due > 0 && paymentMethod && <PayInvoice scope={scope} invoiceId={id} amount={formatMoney(due)} />}
                  {hasPdf && (
                    <Button asChild size="sm" variant="outline">
                      <a href={`/account/billing/invoices/${scope}/${id}`} download aria-label={`Download the ${day(date)} invoice`}>
                        <Download aria-hidden /> PDF
                      </a>
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState Icon={ReceiptText} title="No invoices yet">
            Each invoice appears here once it’s issued, ready to pay or download.
          </EmptyState>
        )}
      </DashboardSection>
    </div>
  );
}

export function BillingManagerSkeleton({ scope }: { scope: BillingScope }) {
  return (
    <div className="space-y-6">
      <LoadingStatus>Loading your billing…</LoadingStatus>
      <DashboardSection id="plan" title={planTitle(scope)}>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <p><strong className="text-2xl"><Skeleton className="w-24" /></strong> <Skeleton className="w-24" /></p>
            <Skeleton className="h-6.5 w-16 rounded-full" />
          </div>
          <p className="text-sm"><Skeleton className="w-56" /></p>
          {scope === "rent"
            ? <p className="text-sm text-muted-foreground">Rent follows your signed contract. Contact your salon to change or end it.</p>
            : <Skeleton className="block h-12.5 w-full rounded-xl" />}
        </div>
      </DashboardSection>
      <DashboardSection id="payment-method" title="Payment method">
        <div className="space-y-4">
          <p className="text-sm"><Skeleton className="w-64" /></p>
          <Skeleton className="block h-10 w-48 rounded-lg" />
        </div>
      </DashboardSection>
      <DashboardSection {...details}>
        <div className="space-y-4">
          <div className="text-sm leading-6">
            {["w-32", "w-48", "w-40", "w-44"].map((width) => <p key={width}><Skeleton className={width} /></p>)}
          </div>
          <Skeleton className="block h-10 w-40 rounded-lg" />
        </div>
      </DashboardSection>
      <DashboardSection id="invoices" title="Invoices">
        <ul className="divide-y divide-border rounded-xl border border-border">
          {[1, 2, 3].map((row) => (
            <li key={row} className={invoiceRow}>
              <div>
                <p className="text-base"><Skeleton className="w-20" /></p>
                <p className="mt-1 text-sm"><Skeleton className="w-28" /></p>
              </div>
              <div className="flex items-center gap-3">
                <Skeleton className="h-6.5 w-12 rounded-full" />
                <Skeleton className="h-7 w-16 rounded-lg" />
              </div>
            </li>
          ))}
        </ul>
      </DashboardSection>
    </div>
  );
}
