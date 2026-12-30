"use client";

import { useId, useState, type ReactNode } from "react";
import { Lock } from "lucide-react";
import { roleLabel } from "@/lib/organization-roles";
import { FREE_ACCOUNTS, formatCents, INCLUDED_SEATS, monthlyPrice, seatPriceOf, teamCents, type BillingPeriod } from "@/lib/plan";
import {
  BILLING_CHOICES, BILLING_LABELS, EMPLOYMENT, EMPLOYMENT_TYPES, freeAccountsFull, sharesBook, TAKES_CLIENTS, TAKES_CLIENTS_CHOICES,
  TERM_ROLE_SUMMARIES, withRules,
  type TeamTerms, type TermRole,
} from "@/lib/team-terms";

/** What the salon has now, for the cost of a change. The counts are missing when they couldn't be loaded. */
export type SalonCost = {
  /** Bookable people it covers, with its owner. */
  people?: number;
  freeAccounts?: number;
  every: BillingPeriod;
  /** Whether Teams was given to the owner, so that nothing is charged. */
  isGiven: boolean;
};

export function Choices<T extends string>({ name, legend, options, value, label, detail, onChange, locked = false }: {
  name: string;
  legend: string;
  options: readonly T[];
  value: T;
  label: (option: T) => string;
  /** What the chosen one means. */
  detail: ReactNode;
  onChange: (option: T) => void;
  /** Whether the chosen one is the only one that's possible. */
  locked?: boolean;
}) {
  const id = useId();
  return (
    <fieldset aria-describedby={`${id}-detail`} className="min-w-0 space-y-2">
      <legend className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
        {legend}{locked && <Lock className="size-3.5 text-muted-foreground" aria-label="Locked" />}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-3.5 text-sm font-medium has-checked:border-primary has-checked:bg-primary/5 has-disabled:cursor-not-allowed has-disabled:text-muted-foreground has-disabled:opacity-60 has-focus-visible:ring-2 has-focus-visible:ring-ring"
          >
            <input
              type="radio" name={name} value={option} checked={option === value} onChange={() => onChange(option)}
              disabled={locked && option !== value} className="size-4 shrink-0 accent-primary"
            />
            {label(option)}
          </label>
        ))}
      </div>
      <p id={`${id}-detail`} className="text-sm text-muted-foreground">{detail}</p>
    </fieldset>
  );
}

/** What the salon chooses for someone, and what that does to its bill before anything is sent. */
export function TermsFields({ roles, initial, cost, current, adding = 1, rents = false, onEmployment, children, onlyRents = false }: {
  roles: readonly TermRole[];
  initial: TeamTerms;
  cost: SalonCost;
  /** Set for someone who's already on the team. `hasSeat` is whether they use one of its seats now. */
  current?: { sharesBook: boolean; keepsClients: boolean; billing: string | null; hasSeat: boolean; isFree: boolean };
  /** How many people are being invited on these terms. */
  adding?: number;
  /** Whether a contract keeps them a booth renter. */
  rents?: boolean;
  onEmployment?: (type: TeamTerms["employment_type"]) => void;
  /** More to choose about how they work, right after that. */
  children?: ReactNode;
  /** Whether they're not joining BlendIQ, so there's no role to have or seat to pay for. */
  onlyRents?: boolean;
}) {
  const [terms, setTerms] = useState(() => withRules(initial));
  const choose = (change: Partial<TeamTerms>) => setTerms((now) => withRules({ ...now, ...change }));
  const locked = terms.employment_type === "commission";
  const isFree = !terms.takes_clients;
  const pays = !isFree && terms.billing === "organization";
  const { people, freeAccounts, every, isGiven } = cost;
  const added = Number(pays) * adding - Number(current?.hasSeat ?? false);
  const [before, after] = people === undefined ? [] : [teamCents(people, every), teamCents(people + added, every)];
  const otherFree = freeAccounts === undefined ? undefined : freeAccounts - Number(current?.isFree ?? false);
  const isFull = isFree && otherFree !== undefined ? freeAccountsFull(otherFree, adding) : null;
  // The database decides. This only says what to expect.
  const asks = current && (
    (sharesBook(terms) && (!current.sharesBook || !current.keepsClients)) ||
    (!pays && !isFree && current.billing !== "individual")
  );
  return (
    <div className="space-y-5">
      <Choices
        name="employment_type" legend="Employment type" options={EMPLOYMENT_TYPES} value={terms.employment_type}
        label={(type) => EMPLOYMENT[type].label} locked={rents}
        detail={rents ? "Their rental contract is still running. End it to move them to commission." : EMPLOYMENT[terms.employment_type].summary}
        onChange={(employment_type) => {
          choose({ employment_type });
          onEmployment?.(employment_type);
        }}
      />
      {children}
      {!onlyRents && <>
      <Choices
        name="role" legend="Role" options={roles} value={terms.role} label={roleLabel}
        detail={TERM_ROLE_SUMMARIES[terms.role]} onChange={(role) => choose({ role })}
      />
      {terms.role === "admin" && (
        <Choices
          name="takes_clients" legend="Do they take clients?" options={TAKES_CLIENTS} value={terms.takes_clients ? "yes" : "no"}
          label={(choice) => TAKES_CLIENTS_CHOICES[choice].label} detail={TAKES_CLIENTS_CHOICES[terms.takes_clients ? "yes" : "no"].summary}
          onChange={(choice) => choose({ takes_clients: choice === "yes" })}
        />
      )}
      {!isFree && (
        <Choices
          name="billing" legend="Who pays for their BlendIQ" options={BILLING_CHOICES} value={terms.billing} locked={locked}
          label={(choice) => BILLING_LABELS[choice]}
          detail={locked ? "The organization always pays for people on commission."
            : pays ? "They use one of the salon’s seats while they’re on the team."
            : "They pay for a Pro plan of their own, don’t use a seat, and keep it if they leave."}
          onChange={(billing) => choose({ billing })}
        />
      )}
      <div role="status" className="space-y-1 rounded-lg border border-primary/25 bg-primary/5 p-3.5 text-sm">
        <p className="font-semibold">{isFree ? "Free account" : every === "year" ? "Yearly cost" : "Monthly cost"}</p>
        {isFree && (
          isFull ? <p className="font-medium text-destructive">{isFull}</p>
          : <p>
              They don’t take clients, so they don’t use a seat.
              {otherFree !== undefined && ` The salon would have ${otherFree + adding} of its ${FREE_ACCOUNTS} free accounts.`}
            </p>
        )}
        {before === undefined || after === undefined ? (
          <p>Couldn’t load what the salon pays now. Billing has the total.</p>
        ) : isGiven ? (!isFree && <p>The salon has Teams at no cost, so nothing is charged.</p>)
        : after !== before ? (
          <p className="tabular-nums">
            {formatCents(before)} → {formatCents(after)} ({after < before ? "−" : "+"}{formatCents(Math.abs(after - before))} a {every})
          </p>
        ) : (
          <p className="tabular-nums">
            {added > 0 ? "They’re included in Teams, so it stays at" : "Nothing changes for the salon:"} {formatCents(before)} a {every}.
          </p>
        )}
        {!isGiven && !isFree && pays && (
          <p className="text-muted-foreground">
            Teams includes {INCLUDED_SEATS} bookable people, with the owner. Each one after that is {seatPriceOf(every)} a {every}.
            {adding > 1 && ` The total is for once all ${adding} have accepted.`}
          </p>
        )}
        {!pays && !isFree && (
          <p className="text-muted-foreground">
            {adding > 1 ? "Each pays" : "They pay"} {monthlyPrice("pro")} a month themselves, unless they already have Pro. The team’s pages open for them once it has started.
          </p>
        )}
        {isFree && current?.hasSeat && <p className="text-muted-foreground">They give up their seat, and the Pro that comes with it, right away.</p>}
      </div>
      {asks && (
        <p className="text-sm text-muted-foreground">
          {sharesBook(terms)
            ? "This shares their calendar and makes clients they see here the salon’s, so they’ll be asked to accept it first."
            : "They’d pay for their own Pro, so they’ll be asked to accept it first."}
        </p>
      )}
      </>}
    </div>
  );
}
