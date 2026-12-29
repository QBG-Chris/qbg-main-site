import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection, RecordStatus } from "@/components/business-dashboard/dashboard-ui";
import { Editor, Field, selectClass } from "@/components/business-dashboard/record-fields";
import { dollars, quantity } from "@/components/team-workspace/workspace-ui";
import { Input } from "@/components/ui/input";
import { formatRentalDate, salonToday } from "@/lib/booth-rentals";
import { formatCents } from "@/lib/plan";
import { RENT_METHODS, type Commission, type PersonSales, type RentAccount } from "@/lib/salon-data";
import { recordRent, saveCommission, saveRent, undoRent } from "../../salon-actions";

const row = "space-y-3 py-4 first:pt-0 last:pb-0";
const rowHeader = "flex flex-wrap items-start justify-between gap-3";

export function SalesSection({ sales }: { sales: PersonSales[] }) {
  const total = sales.reduce((sum, { services, retail }) => sum + services + retail, 0);
  return (
    <DashboardSection id="sales" title="Sales" description="Completed visits from shared books, before tips, sales tax and refunds.">
      <p className="mb-4 text-2xl font-bold tabular-nums">{dollars(total)}</p>
      {sales.length ? (
        <ul className="divide-y divide-border text-sm">
          {sales.map((person) => (
            <li key={person.user_id} className={rowHeader + " py-3 first:pt-0 last:pb-0"}>
              <div className="min-w-0 wrap-anywhere">
                <h3 className="font-semibold">{person.name}</h3>
                <p className="text-muted-foreground">
                  {[
                    person.has_left && "Left the team", person.visits === 1 ? "1 visit" : `${person.visits} visits`,
                    `${dollars(person.services)} services`, `${dollars(person.retail)} retail`,
                  ].filter(Boolean).join(" · ")}
                </p>
              </div>
              <p className="font-semibold tabular-nums">{dollars(person.services + person.retail)}</p>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted-foreground">Nobody shares their book with the salon yet.</p>}
    </DashboardSection>
  );
}

type Access = { organizationId: string; manages: boolean; isOwner: boolean };

export function CommissionSection({ people, organizationId, manages, isOwner }: Access & { people: Commission[] }) {
  return (
    <DashboardSection
      id="commission" title={manages ? "Commission" : "Your commission"}
      description="Worked out from completed visits and retail. BlendIQ doesn’t pay anyone, and this isn’t payroll."
    >
      {people.length ? (
        <ul className="divide-y divide-border text-sm">
          {people.map((person) => (
            <li key={person.user_id} className={row}>
              <div className={rowHeader}>
                <div className="min-w-0 wrap-anywhere">
                  <h3 className="font-semibold">{person.name}</h3>
                  <p className="text-muted-foreground">
                    {[
                      !person.member_id && "Left the team",
                      person.rate ? `${quantity(person.rate.service_percent)}% of services, ${quantity(person.rate.retail_percent)}% of retail` : "No rate yet",
                      `${dollars(person.services)} services`, `${dollars(person.retail)} retail`,
                    ].filter(Boolean).join(" · ")}
                  </p>
                  {person.unrated > 0 && (
                    <p className="font-medium text-destructive">{dollars(person.unrated)} was on days without a rate, so it isn’t counted.</p>
                  )}
                </div>
                <p className="font-semibold tabular-nums">{dollars(person.service_share + person.retail_share)}</p>
              </div>
              {isOwner && person.member_id && (
                <Editor label={`${person.rate ? "Change" : "Set"} ${person.name}’s rate`}>
                  <ActionForm action={saveCommission.bind(null, organizationId, person.member_id)} submitLabel="Save rate">
                    <div className="grid gap-4 sm:grid-cols-3">
                      <Field label="Share of services (%)"><Input name="service" inputMode="decimal" defaultValue={person.rate?.service_percent} required /></Field>
                      <Field label="Share of retail (%)"><Input name="retail" inputMode="decimal" defaultValue={person.rate?.retail_percent} required /></Field>
                      <Field label="From"><Input name="starts_on" type="date" defaultValue={salonToday()} required /></Field>
                    </div>
                    <p className="text-sm text-muted-foreground">Days before this keep the rate they had. They see their own rate and commission.</p>
                  </ActionForm>
                </Editor>
              )}
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted-foreground">Nobody is on commission yet. Invite someone, or change their role and plan under Team.</p>}
    </DashboardSection>
  );
}

export function RentSection({ accounts, organizationId, manages, isOwner }: Access & { accounts: RentAccount[] }) {
  const today = salonToday();
  return (
    <DashboardSection
      id="rent" title={manages ? "Booth rent" : "Your booth rent"}
      description={manages
        ? "Keeps track of rent that’s paid outside BlendIQ. Nobody is charged from here, and each renter only sees their own."
        : "The salon records what you pay. BlendIQ doesn’t charge you for it. If something is wrong, ask the owner."}
    >
      {accounts.length ? (
        <ul className="divide-y divide-border text-sm">
          {accounts.map(({ user_id: userId, member_id: memberId, name, terms, charges }) => {
            const owed = charges.filter(({ paid_on, due_on }) => !paid_on && due_on <= today).reduce((sum, { amount_cents }) => sum + amount_cents, 0);
            return (
              <li key={userId} className={row}>
                <div className={rowHeader}>
                  <div className="min-w-0 wrap-anywhere">
                    <h3 className="font-semibold">{name}</h3>
                    <p className="text-muted-foreground">
                      {[
                        !memberId && "Left the team",
                        !terms ? (manages ? "No rent set" : "The owner hasn’t set your rent here")
                          : terms.amount_cents === 0 ? "Rent has ended"
                          : `${formatCents(terms.amount_cents)} a ${terms.every} from ${formatRentalDate(terms.starts_on)}`,
                      ].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <p className="font-semibold tabular-nums">{owed ? `${formatCents(owed)} due` : "Nothing due"}</p>
                </div>
                {charges.length > 0 && (
                  <ul className="space-y-3">
                    {charges.map((charge) => (
                      <li key={charge.due_on} className="space-y-3 rounded-lg bg-muted/50 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p>
                            <span className="font-medium tabular-nums">{formatCents(charge.amount_cents)}</span> due {formatRentalDate(charge.due_on)}
                            {charge.paid_on && <span className="block text-muted-foreground">Paid {formatRentalDate(charge.paid_on)}{charge.method && ` · ${charge.method}`}</span>}
                          </p>
                          <RecordStatus status={charge.paid_on ? "Paid" : charge.due_on < today ? "Overdue" : "Unpaid"} />
                        </div>
                        {manages && (charge.paid_on ? (
                          <ActionForm key="undo" action={undoRent.bind(null, organizationId, userId, charge.due_on)} submitLabel="Mark as not paid" variant="outline" />
                        ) : (
                          <Editor key="pay" label="Mark as paid">
                            <ActionForm action={recordRent.bind(null, organizationId, userId, charge.due_on)} submitLabel="Mark as paid">
                              <div className="grid gap-4 sm:grid-cols-2">
                                <Field label="Paid on"><Input name="paid_on" type="date" max={today} defaultValue={today} required /></Field>
                                <Field label="How">
                                  <select name="method" className={selectClass}>{RENT_METHODS.map((method) => <option key={method}>{method}</option>)}</select>
                                </Field>
                              </div>
                            </ActionForm>
                          </Editor>
                        ))}
                      </li>
                    ))}
                  </ul>
                )}
                {isOwner && memberId && (
                  <Editor label={`${terms ? "Change" : "Set"} ${name}’s rent`}>
                    <ActionForm action={saveRent.bind(null, organizationId, memberId)} submitLabel="Save rent">
                      <div className="grid gap-4 sm:grid-cols-3">
                        <Field label="Rent (USD)"><Input name="amount" inputMode="decimal" defaultValue={terms ? (terms.amount_cents / 100).toFixed(2) : ""} required /></Field>
                        <Field label="Schedule">
                          <select name="every" defaultValue={terms?.every ?? "week"} className={selectClass}>
                            <option value="week">Every week</option>
                            <option value="month">Every month</option>
                          </select>
                        </Field>
                        <Field label="First due on"><Input name="starts_on" type="date" defaultValue={today} required /></Field>
                      </div>
                      <p className="text-sm text-muted-foreground">What was due before this day stays as it was. Enter 0 to stop the rent.</p>
                    </ActionForm>
                  </Editor>
                )}
              </li>
            );
          })}
        </ul>
      ) : <p className="text-sm text-muted-foreground">No booth renters yet. Invite someone as a booth renter under Team.</p>}
    </DashboardSection>
  );
}
